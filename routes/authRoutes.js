const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const requireAuth = require("../middleware/requireAuth");
const { createRateLimiter } = require("../middleware/rateLimiter");

const authRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 phút
  max: 25,
  message: "Bạn thao tác xác thực quá nhiều lần. Vui lòng thử lại sau vài phút.",
});

// Khai báo route POST /api/auth/register
router.post("/register", authRateLimiter, authController.register);
router.post("/login", authRateLimiter, authController.login);
router.post("/forgot-password", authRateLimiter, authController.requestPasswordReset);
router.post("/reset-password", authRateLimiter, authController.resetPassword);
router.get("/me", requireAuth, authController.getCurrentUser);
router.put("/profile", requireAuth, authController.updateProfile);
router.put("/change-password", requireAuth, authController.changePassword);

module.exports = router;
