
const express = require("express");
const productController = require("../controllers/productController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes: visitors can browse products
router.get("/", productController.getAllProducts);
router.get("/:id/image", productController.getProductImage);
router.get("/:id", productController.getProductById);

// Protected route: manager can see inventory quantities
router.get(
  "/manager/all",
  authMiddleware,
  productController.getManagerProducts,
);

// Protected routes: manager-only product management
router.post("/", authMiddleware, productController.createProduct);
router.put("/:id", authMiddleware, productController.updateProduct);
router.delete("/:id", authMiddleware, productController.deleteProduct);

module.exports = router;
