const express = require("express");
const cors = require("cors");
const app = express();
const productRoutes = require("./routes/productRoutes");

app.use(
  cors({
    origin: "http://localhost:4200",
  }),
);

app.use(express.json());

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
module.exports = app;
