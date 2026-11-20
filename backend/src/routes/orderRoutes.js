
const express = require("express");
const orderController = require("../controllers/orderController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Public routes: customers can start checkout and verify their payment.
router.post("/", orderController.createOrder);
router.get("/payment-status/:sessionId", orderController.getPaymentStatus);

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
