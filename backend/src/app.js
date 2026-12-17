const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const app = express();
const productRoutes = require("./routes/productRoutes");
const orderRoutes = require("./routes/orderRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const authRoutes = require("./routes/authRoutes");
const orderController = require("./controllers/orderController");

app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS || 0));

app.use(
  helmet(),
);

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

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found.",
  });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const status = Number(error.statusCode || error.status);
  const statusCode =
    Number.isInteger(status) && status >= 400 && status < 600 ? status : 500;

  if (statusCode >= 500) {
    console.error("Unhandled API error:", error);
  }

  return res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? "Internal server error." : "Invalid request.",
  });
});

module.exports = app;
