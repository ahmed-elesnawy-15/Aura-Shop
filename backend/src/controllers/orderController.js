const orderModel = require("../models/orderModel");
const productModel = require("../models/productModel");
const { sendOrderConfirmation } = require("../services/orderEmailService");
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
    await sendOrderConfirmation(claimedOrder);
    await orderModel.markConfirmationEmailSent(order.id);
  } catch (error) {
    await orderModel.releaseConfirmationEmail(order.id);
    throw error;
  }
}

async function processPaidSession(session, suppressEmailError = false) {
  const order = await orderModel.markOrderPaid(
    session.id,
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id,
  );
  const paidOrder =
    order || (await orderModel.getOrderByStripeSessionId(session.id));

  if (!paidOrder || paidOrder.paymentStatus !== "paid") {
    return null;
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

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty.",
      });
    }

    const allProducts = await productModel.getAllProducts();
    const orderItems = [];

    for (const item of items) {
      if (!item || typeof item !== "object") {
        return res.status(400).json({
          success: false,
          message: "Invalid product or quantity.",
        });
      }

      const productId = Number(item.productId);
      const quantity = Number(item.quantity);

      if (
        !Number.isInteger(productId) ||
        !Number.isInteger(quantity) ||
        quantity <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid product or quantity.",
        });
      }

      const product = allProducts.find((candidate) => candidate.id === productId);

      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Product ${productId} was not found.`,
        });
      }

      const priceInCents = Math.round(Number(product.price) * 100);

      if (!Number.isSafeInteger(priceInCents) || priceInCents <= 0) {
        return res.status(400).json({
          success: false,
          message: `Product ${productId} has an invalid price.`,
        });
      }

      orderItems.push({
        productId: product.id,
        name: product.name,
        price: priceInCents / 100,
        quantity,
      });
    }

    const totalPrice =
      orderItems.reduce(
        (total, item) => total + Math.round(item.price * 100) * item.quantity,
        0,
      ) / 100;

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
            unit_amount: Math.round(item.price * 100),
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
    const orders = await orderModel.getAllOrders();

    return res.status(200).json({
      success: true,
      count: orders.length,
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
    const { status } = req.body;

    if (!["opened", "closed"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be opened or closed.",
      });
    }

    const updatedOrder = await orderModel.updateOrderStatus(id, status);

    if (!updatedOrder) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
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
  createOrder,
  getPaymentStatus,
  handleStripeWebhook,
  getAllOrders,
  updateOrderStatus,
  addManagerNote,
};
