const express = require("express");
const cors = require("cors");
require("dotenv").config();
const app = express();
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const authRoutes = require("./routes/authRoutes");
const orderController = require("./controllers/orderController");

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:4200",
  }),
);

app.post(
  "/api/orders/stripe-webhook",
  express.raw({ type: "application/json" }),
  orderController.handleStripeWebhook,
);

app.use(express.json({ limit: "3mb" }));

app.get("/", (req, res) => {
  res.json({
    message: "Store API is running",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Store API is healthy",
  });
});
app.use("/api/products", productRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/auth", authRoutes);
module.exports = app;
