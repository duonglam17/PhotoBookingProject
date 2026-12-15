const express = require("express");
const router = express.Router();
const moodboardController = require("../controllers/moodboardController");
const adminMoodboardController = require("../controllers/adminMoodboardController");
const requireAuth = require("../middleware/requireAuth");

// Lấy danh sách Moodboard nổi bật do Admin đẩy lên Trang chủ chính (Công khai cho khách tham khảo)
router.get("/featured", adminMoodboardController.getPublicFeaturedMoodboards);

// Lấy danh mục concept Pinterest gợi ý (Công khai)
router.get("/concepts", moodboardController.getConcepts);

// Tìm kiếm ảnh & hướng dẫn góc chụp Pinterest theo từ khóa / ghi chú (Công khai)
router.get("/match-keyword", moodboardController.matchKeyword);

// Lấy Moodboard & danh sách Shot-List của đơn đặt lịch (Cần đăng nhập)
router.get("/booking/:bookingId", requireAuth, moodboardController.getBookingMoodboard);

// Chọn hoặc đổi concept mẫu từ thư viện (Cần đăng nhập)
router.post("/booking/:bookingId/concept", requireAuth, moodboardController.applyConceptToBooking);

// Ghim ảnh cảm hứng Pinterest vào moodboard (Cần đăng nhập)
router.post("/booking/:bookingId/pin-photo", requireAuth, moodboardController.pinInspirationPhoto);

// Bỏ ghim ảnh khỏi moodboard (Cần đăng nhập)
router.delete("/booking/:bookingId/pin-photo/:index", requireAuth, moodboardController.deletePinnedPhoto);

// Thêm góc chụp mới vào kịch bản chụp (Cần đăng nhập)
router.post("/booking/:bookingId/shots", requireAuth, moodboardController.addShotItem);

// Đánh dấu tick hoàn thành góc chụp tại hiện trường (Cần đăng nhập)
router.patch("/shots/:shotId/toggle", requireAuth, moodboardController.toggleShotItem);

// Xóa góc chụp (Cần đăng nhập)
router.delete("/shots/:shotId", requireAuth, moodboardController.deleteShotItem);

module.exports = router;
