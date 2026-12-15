const express = require("express");
const router = express.Router();
const showcaseController = require("../controllers/showcaseController");
const requireAuth = require("../middleware/requireAuth");

// Tạo hoặc lấy liên kết chia sẻ & mã QR cho album (Cần đăng nhập)
router.post("/create-or-get", requireAuth, showcaseController.createOrGetShowcase);

// Cập nhật cài đặt mã PIN, theme, cho phép tải ảnh (Cần đăng nhập)
router.patch("/:token/settings", requireAuth, showcaseController.updateShowcaseSettings);

// Tải file SVG mã QR Code chất lượng cao (Công khai)
router.get("/:token/qr", showcaseController.getShowcaseQrSvg);

// Xem album công khai / bảo vệ PIN (Công khai, không cần đăng nhập)
router.get("/:token", showcaseController.getShowcaseByToken);

module.exports = router;
