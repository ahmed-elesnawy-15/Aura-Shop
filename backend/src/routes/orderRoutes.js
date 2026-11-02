
const express = require("express");
const orderController = require("../controllers/orderController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Public route: customers can create orders
router.post("/", orderController.createOrder);

// Protected routes: only the manager can view and manage orders
router.get("/", authMiddleware, orderController.getAllOrders);

router.patch(
  "/:id/status",
  authMiddleware,
  orderController.updateOrderStatus
);

router.patch(
  "/:id/notes",
  authMiddleware,
  orderController.addManagerNote
);

module.exports = router;
