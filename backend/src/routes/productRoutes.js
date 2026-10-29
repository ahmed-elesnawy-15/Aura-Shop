const express = require("express");
const productController = require("../controllers/productController");

const router = express.Router();

// Get all products
router.get("/", productController.getAllProducts);

// Create a product
router.post("/", productController.createProduct);

// Get one product by ID
router.get("/:id", productController.getProductById);
// Update a product by ID
router.put("/:id", productController.updateProduct);
module.exports = router;