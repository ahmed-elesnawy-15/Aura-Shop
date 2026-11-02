const orderModel = require("../models/orderModel");
const productModel = require("../models/productModel");
const { sendOrderConfirmation } = require("../services/orderEmailService");

async function createOrder(req, res) {
  try {
    const { customerName, phone, email, address, notes, items } = req.body;

    // Validate customer information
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

    // Validate the order items
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty.",
      });
    }

    // Recalculate prices using backend product data
    const allProducts = await productModel.getAllProducts();
    const orderItems = [];

    for (const item of items) {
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

      const product = allProducts.find((product) => product.id === productId);

      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Product ${productId} was not found.`,
        });
      }

      orderItems.push({
        productId: product.id,
        name: product.name,
        price: Number(product.price),
        quantity,
      });
    }

    const totalPrice = orderItems.reduce(
      (total, item) => total + item.price * item.quantity,
      0,
    );

    const newOrder = await orderModel.createOrder({
      customerName: customerName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      notes: typeof notes === "string" ? notes.trim() : "",
      items: orderItems,
      totalPrice,
    });

    let emailSent = true;

    try {
      await sendOrderConfirmation(newOrder);
    } catch (error) {
      emailSent = false;
      console.error("Could not send order confirmation email:", error);
    }

    return res.status(201).json({
      success: true,
      message: emailSent
        ? "Order placed successfully. A confirmation email has been sent."
        : "Order placed successfully, but the confirmation email could not be sent.",
      emailSent,
      data: newOrder,
    });
  } catch (error) {
    console.error("Error creating order:", error);

    return res.status(500).json({
      success: false,
      message: "Could not create the order.",
    });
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

    const updatedOrder = await orderModel.addManagerNote(
      id,
      note.trim(),
    );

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
  getAllOrders,
  updateOrderStatus,
  addManagerNote
};
