const orderModel = require("../models/orderModel");
const productModel = require("../models/productModel");
const orderEmailService = require("../services/orderEmailService");
const parsePagination = require("../utils/pagination");
const {
  getStripeClient,
  getStripeCurrency,
} = require("../services/stripeService");

async function sendConfirmationIfNeeded(order) {
  const claimedOrder = await orderModel.claimConfirmationEmail(order.id);

  if (!claimedOrder) {
    return;
  }

  try {
    await orderEmailService.sendOrderConfirmation(claimedOrder);
    await orderModel.markConfirmationEmailSent(order.id);
  } catch (error) {
    await orderModel.releaseConfirmationEmail(order.id);
    throw error;
  }
}

function getPaymentIntentId(session) {
  return typeof session.payment_intent === "string"
    ? session.payment_intent
    : session.payment_intent?.id || null;
}

async function attemptOrderRefund(id) {
  const claimedOrder = await orderModel.claimOrderRefund(id);

  if (!claimedOrder) {
    return orderModel.getOrderById(id);
  }

  try {
    let paymentIntentId = claimedOrder.stripePaymentIntentId;

    if (!paymentIntentId && claimedOrder.stripeSessionId) {
      const session = await getStripeClient().checkout.sessions.retrieve(
        claimedOrder.stripeSessionId,
      );
      paymentIntentId = getPaymentIntentId(session);

      if (paymentIntentId) {
        await orderModel.setStripePaymentIntentId(id, paymentIntentId);
      }
    }

    if (!paymentIntentId) {
      throw new Error("The Stripe payment intent is not available yet.");
    }

    const refund = await getStripeClient().refunds.create(
      {
        payment_intent: paymentIntentId,
        metadata: { orderId: String(id) },
      },
      { idempotencyKey: `store-order-refund-${id}` },
    );

    return await orderModel.markOrderRefunded(id, refund.id);
  } catch (error) {
    console.error(`Could not refund order ${id}:`, error);
    return orderModel.releaseOrderRefund(id, error.message);
  }
}

async function sendUnfulfillableEmailIfNeeded(order) {
  const claimedOrder = await orderModel.claimUnfulfillableEmail(order.id);

  if (!claimedOrder) {
    return;
  }

  try {
    await orderEmailService.sendUnfulfillableOrderEmail(order);
    await orderModel.markUnfulfillableEmailSent(order.id);
  } catch (error) {
    console.error(`Could not notify customer for order ${order.id}:`, error);
    await orderModel.releaseUnfulfillableEmail(order.id);
  }
}

async function handleUnfulfillableOrder(order) {
  let updatedOrder = order;

  try {
    updatedOrder = (await attemptOrderRefund(order.id)) || updatedOrder;
  } catch (error) {
    console.error(`Could not process refund for order ${order.id}:`, error);
  }

  try {
    await sendUnfulfillableEmailIfNeeded(updatedOrder);
  } catch (error) {
    console.error(`Could not notify customer for order ${order.id}:`, error);
  }

  return (await orderModel.getOrderById(order.id)) || updatedOrder;
}

async function restockCancelledOrder(order) {
  if (
    order.paymentStatus !== "paid" ||
    order.fulfillmentStatus !== "cancelled" ||
    order.inventoryDeductionStatus === "restocked"
  ) {
    return order;
  }

  if (
    !["deducted", "restocking", "restock_failed"].includes(
      order.inventoryDeductionStatus,
    )
  ) {
    return order;
  }

  const claimedOrder = await orderModel.claimOrderRestock(order.id);

  if (!claimedOrder) {
    return (await orderModel.getOrderById(order.id)) || order;
  }

  try {
    for (const item of claimedOrder.items) {
      const restoredProduct = await productModel.restoreStockForOrder(
        item.productId,
        item.quantity,
        claimedOrder.id,
      );

      if (!restoredProduct) {
        throw new Error(
          `Could not restock product ${item.productId} for order ${order.id}.`,
        );
      }
    }

    return await orderModel.markOrderRestocked(order.id);
  } catch (error) {
    await orderModel.failOrderRestock(order.id);
    throw error;
  }
}

async function rollbackInventoryDeductions(order, deductedItems) {
  for (const item of deductedItems.reverse()) {
    const restoredProduct = await productModel.restoreStockForOrder(
      item.productId,
      item.quantity,
      order.id,
    );

    if (!restoredProduct) {
      console.error(
        `Could not restore stock for product ${item.productId} in order ${order.id}.`,
      );
    }
  }
}

async function processPaidSession(session, suppressEmailError = false) {
  const claimedOrder = await orderModel.claimInventoryDeduction(session.id);
  let paidOrder;

  if (!claimedOrder) {
    const existingOrder = await orderModel.getOrderByStripeSessionId(session.id);

    if (existingOrder?.fulfillmentStatus === "unfulfillable") {
      return handleUnfulfillableOrder(existingOrder);
    }

    if (existingOrder?.paymentStatus === "paid") {
      paidOrder = existingOrder;
    } else if (existingOrder?.inventoryDeductionStatus === "processing") {
      if (suppressEmailError) {
        return existingOrder;
      }

      throw new Error(
        `Inventory deduction for order ${existingOrder.id} is already in progress.`,
      );
    } else {
      return null;
    }
  } else {
    const decrementedItems = [];
    const unavailableItems = [];

    for (const item of claimedOrder.items) {
      const deduction = await productModel.decrementStockForOrder(
        item.productId,
        item.quantity,
        claimedOrder.id,
      );

      if (!deduction) {
        unavailableItems.push({
          productId: item.productId,
          name: item.name,
          quantity: item.quantity,
        });
        continue;
      }

      decrementedItems.push(item);
    }

    if (unavailableItems.length > 0) {
      await rollbackInventoryDeductions(claimedOrder, decrementedItems);
      paidOrder = await orderModel.markOrderUnfulfillable(
        session.id,
        getPaymentIntentId(session),
        unavailableItems,
      );

      if (!paidOrder) {
        throw new Error(
          `Could not record unfulfillable order ${claimedOrder.id}.`,
        );
      }

      return handleUnfulfillableOrder(paidOrder);
    }

    try {
      paidOrder = await orderModel.markOrderPaid(
        session.id,
        getPaymentIntentId(session),
      );

      if (!paidOrder) {
        throw new Error(
          `Could not mark order ${claimedOrder.id} as paid after inventory deduction.`,
        );
      }
    } catch (error) {
      try {
        await rollbackInventoryDeductions(claimedOrder, decrementedItems);
        await orderModel.releaseInventoryDeduction(session.id);
      } catch (restoreError) {
        console.error("Could not roll back order inventory:", restoreError);
        throw restoreError;
      }

      throw error;
    }
  }

  try {
    await sendConfirmationIfNeeded(paidOrder);
  } catch (error) {
    if (!suppressEmailError) {
      throw error;
    }

    console.error("Could not send order confirmation email:", error);
  }

  return paidOrder;
}

async function getPricedItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return {
      error: {
        status: 400,
        message: "Your cart is empty.",
      },
    };
  }

  const productIds = items
    .filter((item) => item && typeof item === "object")
    .map((item) => Number(item.productId))
    .filter(Number.isSafeInteger);
  const products = await productModel.getProductsByIds(productIds);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const orderItems = [];
  const seenProductIds = new Set();

  for (const item of items) {
    if (!item || typeof item !== "object") {
      return {
        error: {
          status: 400,
          message: "Invalid product or quantity.",
        },
      };
    }

    const productId = Number(item.productId);
    const quantity = Number(item.quantity);

    if (
      !Number.isInteger(productId) ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      return {
        error: {
          status: 400,
          message: "Invalid product or quantity.",
        },
      };
    }

    const product = productsById.get(productId);

    if (!product) {
      return {
        error: {
          status: 400,
          message: `Product ${productId} was not found.`,
        },
      };
    }

    if (seenProductIds.has(productId)) {
      return {
        error: {
          status: 400,
          message: "Invalid product or quantity.",
        },
      };
    }
    seenProductIds.add(productId);

    if (
      !Number.isInteger(product.quantity) ||
      quantity > product.quantity
    ) {
      return {
        error: {
          status: 409,
          code: "OUT_OF_STOCK",
          message: "The requested product quantity is not available.",
          items: [
            {
              productId: product.id,
              name: product.name,
              requestedQuantity: quantity,
              availableQuantity: Number.isInteger(product.quantity)
                ? product.quantity
                : 0,
            },
          ],
        },
      };
    }

    const priceInCents = Number(product.price);

    if (!Number.isSafeInteger(priceInCents) || priceInCents <= 0) {
      return {
        error: {
          status: 400,
          message: `Product ${productId} has an invalid price.`,
        },
      };
    }

    if (
      item.price !== undefined &&
      (!Number.isSafeInteger(Number(item.price)) ||
        Number(item.price) !== priceInCents)
    ) {
      return {
        error: {
          status: 409,
          code: "PRICE_CHANGED",
          message:
            "A product price changed. Review the updated total before continuing.",
          items: [
            {
              productId: product.id,
              name: product.name,
              currentPrice: priceInCents,
            },
          ],
        },
      };
    }

    orderItems.push({
      productId: product.id,
      name: product.name,
      price: priceInCents,
      quantity,
    });
  }

  const totalPrice = orderItems.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );

  if (!Number.isSafeInteger(totalPrice)) {
    return {
      error: {
        status: 400,
        message: "The order total is too large.",
      },
    };
  }

  return { orderItems, totalPrice };
}

async function getOrderQuote(req, res) {
  try {
    const quote = await getPricedItems(req.body?.items);

    if (quote.error) {
      return res.status(quote.error.status).json({
        success: false,
        code: quote.error.code,
        items: quote.error.items || [],
        message: quote.error.message,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        items: quote.orderItems.map(({ productId, price }) => ({
          productId,
          price,
        })),
        totalPrice: quote.totalPrice,
      },
    });
  } catch (error) {
    console.error("Error calculating order quote:", error);

    return res.status(500).json({
      success: false,
      message: "Could not calculate the order total.",
    });
  }
}

async function createOrder(req, res) {
  let newOrder;

  try {
    const { customerName, phone, email, address, notes, items } = req.body;

    if (
      typeof customerName !== "string" ||
      !customerName.trim() ||
      typeof phone !== "string" ||
      !phone.trim() ||
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof address !== "string" ||
      !address.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, phone, a valid email address, and address are required.",
      });
    }

    if (notes !== undefined && typeof notes !== "string") {
      return res.status(400).json({
        success: false,
        message: "Order notes must be text.",
      });
    }

    const pricing = await getPricedItems(items);

    if (pricing.error) {
      return res.status(pricing.error.status).json({
        success: false,
        code: pricing.error.code,
        items: pricing.error.items || [],
        message: pricing.error.message,
      });
    }

    const { orderItems, totalPrice } = pricing;

    newOrder = await orderModel.createOrder({
      customerName: customerName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      notes: typeof notes === "string" ? notes.trim() : "",
      items: orderItems,
      totalPrice,
    });

    const stripe = getStripeClient();
    const currency = getStripeCurrency();
    const frontendUrl = new URL(
      process.env.FRONTEND_URL || "http://localhost:4200",
    );
    const successUrl = new URL("/checkout", frontendUrl);
    successUrl.searchParams.set("payment", "success");
    successUrl.searchParams.set("session_id", "{CHECKOUT_SESSION_ID}");
    const cancelUrl = new URL("/checkout", frontendUrl);
    cancelUrl.searchParams.set("payment", "cancelled");

    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        customer_email: newOrder.email,
        client_reference_id: String(newOrder.id),
        metadata: { orderId: String(newOrder.id) },
        line_items: orderItems.map((item) => ({
          quantity: item.quantity,
          price_data: {
            currency,
            unit_amount: item.price,
            product_data: { name: item.name },
          },
        })),
        success_url: successUrl
          .toString()
          .replace("%7BCHECKOUT_SESSION_ID%7D", "{CHECKOUT_SESSION_ID}"),
        cancel_url: cancelUrl.toString(),
      },
      { idempotencyKey: `store-order-${newOrder.id}` },
    );

    const updatedOrder = await orderModel.setStripeSessionId(
      newOrder.id,
      session.id,
    );

    if (!updatedOrder) {
      await stripe.checkout.sessions.expire(session.id);
      throw new Error("Could not save the Stripe Checkout session.");
    }

    return res.status(201).json({
      success: true,
      message: "Continue to Stripe to complete your payment.",
      data: {
        orderId: newOrder.id,
        checkoutUrl: session.url,
      },
    });
  } catch (error) {
    if (newOrder) {
      try {
        await orderModel.deletePendingOrder(newOrder.id);
      } catch (cleanupError) {
        console.error("Could not remove incomplete order:", cleanupError);
      }
    }

    console.error("Error creating Stripe Checkout session:", error);

    return res.status(500).json({
      success: false,
      message: "Could not start checkout. Please try again.",
    });
  }
}

async function getPaymentStatus(req, res) {
  try {
    const { sessionId } = req.params;

    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment session.",
      });
    }

    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    let order;

    if (session.payment_status === "paid") {
      order = await processPaidSession(session, true);
    } else if (session.status === "expired") {
      order = await orderModel.markOrderPaymentFailed(sessionId);
    } else {
      order = await orderModel.getOrderByStripeSessionId(sessionId);
    }

    if (!order) {
      order = await orderModel.getOrderByStripeSessionId(sessionId);
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      refundStatus: order.refundStatus,
    });
  } catch (error) {
    console.error("Error verifying Stripe payment:", error);

    return res.status(500).json({
      success: false,
      message: "Could not verify the payment. Please try again.",
    });
  }
}

async function handleStripeWebhook(req, res) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not configured.");
    return res.status(500).send("Webhook is not configured.");
  }

  let event;

  try {
    event = getStripeClient().webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      webhookSecret,
    );
  } catch (error) {
    console.error("Stripe webhook signature verification failed:", error.message);
    return res.status(400).send("Invalid Stripe webhook signature.");
  }

  try {
    const session = event.data.object;

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        if (session.payment_status === "paid") {
          await processPaidSession(session);
        }
        break;
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired":
        await orderModel.markOrderPaymentFailed(session.id);
        break;
      default:
        break;
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Error processing Stripe webhook:", error);
    return res.status(500).send("Could not process Stripe webhook.");
  }
}

async function getAllOrders(req, res) {
  try {
    const pagination = parsePagination(req.query);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Page and limit must be positive integers.",
      });
    }

    const [orders, totalItems] = await Promise.all([
      orderModel.getAllOrders(pagination),
      orderModel.countOrders(),
    ]);

    return res.status(200).json({
      success: true,
      count: totalItems,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / pagination.limit),
      },
      data: orders,
    });
  } catch (error) {
    console.error("Error retrieving orders:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve orders.",
    });
  }
}

async function updateOrderStatus(req, res) {
  try {
    const { id } = req.params;
    const { fulfillmentStatus } = req.body;
    const allowedStatuses = [
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ];

    if (!allowedStatuses.includes(fulfillmentStatus)) {
      return res.status(400).json({
        success: false,
        message:
          "Fulfillment status must be processing, shipped, delivered, or cancelled.",
      });
    }

    let updatedOrder = await orderModel.updateOrderFulfillmentStatus(
      id,
      fulfillmentStatus,
    );

    if (!updatedOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (fulfillmentStatus === "cancelled") {
      updatedOrder = await restockCancelledOrder(updatedOrder);
    }

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully.",
      data: updatedOrder,
    });
  } catch (error) {
    console.error("Error updating order status:", error);

    return res.status(500).json({
      success: false,
      message: "Could not update order status.",
    });
  }
}

async function retryOrderRefund(req, res) {
  try {
    const order = await orderModel.getOrderById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (
      order.paymentStatus !== "paid" ||
      !["cancelled", "unfulfillable"].includes(order.fulfillmentStatus)
    ) {
      return res.status(409).json({
        success: false,
        message: "A refund is not available for this order.",
      });
    }

    let updatedOrder = await attemptOrderRefund(order.id);

    if (order.fulfillmentStatus === "unfulfillable") {
      await sendUnfulfillableEmailIfNeeded(updatedOrder || order);
      updatedOrder =
        (await orderModel.getOrderById(order.id)) || updatedOrder || order;
    }

    return res.status(200).json({
      success: true,
      message: "Refund status checked.",
      data: updatedOrder || order,
    });
  } catch (error) {
    console.error("Error retrying order refund:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retry the refund.",
    });
  }
}

async function retryOrderRestock(req, res) {
  try {
    const order = await orderModel.getOrderById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (order.fulfillmentStatus !== "cancelled") {
      return res.status(409).json({
        success: false,
        message: "Only cancelled orders can be restocked.",
      });
    }

    const updatedOrder = await restockCancelledOrder(order);

    return res.status(200).json({
      success: true,
      message: "Order stock status checked.",
      data: updatedOrder,
    });
  } catch (error) {
    console.error("Error retrying order restock:", error);

    return res.status(500).json({
      success: false,
      message: "Could not restock the order.",
    });
  }
}

async function retryUnfulfillableNotification(req, res) {
  try {
    const order = await orderModel.getOrderById(req.params.id);

    if (!order || order.fulfillmentStatus !== "unfulfillable") {
      return res.status(order ? 409 : 404).json({
        success: false,
        message: order
          ? "This order does not need an unfulfillable notification."
          : "Order not found.",
      });
    }

    await sendUnfulfillableEmailIfNeeded(order);
    const updatedOrder = await orderModel.getOrderById(order.id);

    return res.status(200).json({
      success: true,
      message: "Order notification status checked.",
      data: updatedOrder,
    });
  } catch (error) {
    console.error("Error retrying unfulfillable order notification:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retry the order notification.",
    });
  }
}

async function addManagerNote(req, res) {
  try {
    const { id } = req.params;
    const { note } = req.body;

    if (typeof note !== "string" || !note.trim()) {
      return res.status(400).json({
        success: false,
        message: "A manager note is required.",
      });
    }

    const updatedOrder = await orderModel.addManagerNote(id, note.trim());

    if (!updatedOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Manager note saved successfully.",
      data: updatedOrder,
    });
  } catch (error) {
    console.error("Error saving manager note:", error);

    return res.status(500).json({
      success: false,
      message: "Could not save manager note.",
    });
  }
}

module.exports = {
  getOrderQuote,
  createOrder,
  getPaymentStatus,
  handleStripeWebhook,
  getAllOrders,
  updateOrderStatus,
  retryOrderRefund,
  retryOrderRestock,
  retryUnfulfillableNotification,
  addManagerNote,
};
