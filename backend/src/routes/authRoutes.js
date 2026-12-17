
const express = require("express");
const { ipKeyGenerator, rateLimit } = require("express-rate-limit");
const authController = require("../controllers/authController");

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => ipKeyGenerator(req.ip || req.socket.remoteAddress),
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

const globalLoginFailureLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: () => "global-login-failures",
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

router.post(
  "/login",
  loginLimiter,
  globalLoginFailureLimiter,
  authController.login,
);

module.exports = router;
