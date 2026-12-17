
const express = require("express");
const { ipKeyGenerator, rateLimit } = require("express-rate-limit");
const orderController = require("../controllers/orderController");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

const createOrderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip || req.socket.remoteAddress),
  message: {
    success: false,
    message: "Too many checkout attempts. Please try again later.",
  },
});

const orderQuoteLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip || req.socket.remoteAddress),
  message: {
    success: false,
    message: "Too many quote requests. Please try again later.",
  },
});

const paymentStatusLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip || req.socket.remoteAddress),
  message: {
    success: false,
    message: "Too many payment status checks. Please try again later.",
  },
});

// Public routes: customers can start checkout and verify their payment.
router.post("/quote", orderQuoteLimiter, orderController.getOrderQuote);
router.post("/", createOrderLimiter, orderController.createOrder);
router.get(
  "/payment-status/:sessionId",
  paymentStatusLimiter,
  orderController.getPaymentStatus,
);

// Protected routes: only the manager can view and manage orders
router.get("/", authMiddleware, orderController.getAllOrders);

router.patch(
  "/:id/status",
  authMiddleware,
  orderController.updateOrderStatus
);

router.post(
  "/:id/refund/retry",
  authMiddleware,
  orderController.retryOrderRefund
);

router.post(
  "/:id/restock/retry",
  authMiddleware,
  orderController.retryOrderRestock
);

router.post(
  "/:id/notification/retry",
  authMiddleware,
  orderController.retryUnfulfillableNotification
);

router.patch(
  "/:id/notes",
  authMiddleware,
  orderController.addManagerNote
);

module.exports = router;
