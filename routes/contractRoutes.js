const express = require("express");
const router = express.Router();
const contractController = require("../controllers/contractController");
const requireAuth = require("../middleware/requireAuth");

// Tra cứu công khai tính xác thực hợp đồng khi quét mã QR (Công khai)
router.get("/:contractCode/public", contractController.getPublicContractByCode);

// Lấy hoặc tự động tạo hợp đồng cho đơn đặt lịch (Cần đăng nhập)
router.get("/booking/:bookingId", requireAuth, contractController.getOrCreateContractByBooking);

// Ký tên số (Digital Signature) lên hợp đồng (Cần đăng nhập)
router.post("/:contractId/sign", requireAuth, contractController.signContract);

// Cập nhật điều khoản hợp đồng trước khi ký (Cần đăng nhập)
router.patch("/:contractId/terms", requireAuth, contractController.updateContractTerms);

module.exports = router;
