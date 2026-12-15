const express = require("express");
const router = express.Router();
const paymentController = require("../controllers/paymentController");
const requireAuth = require("../middleware/requireAuth");

// Khởi tạo giao dịch thanh toán
router.post("/create", requireAuth, paymentController.createPayment);

// Webhook tự động nhận thông báo biến động số dư từ PayOS / Ngân hàng (Công khai, bảo vệ bằng chữ ký số HMAC-SHA256)
router.post("/payos-webhook", paymentController.handlePayosWebhook);

// Lấy thông tin thanh toán của 1 đơn đặt lịch
router.get("/booking/:bookingId", requireAuth, paymentController.getBookingPayments);
router.get("/booking/:bookingId/invoice", requireAuth, paymentController.getBookingInvoice);

// Xuất Hóa đơn điện tử / Biên lai giao dịch
router.get("/:paymentId/invoice", requireAuth, paymentController.getPaymentInvoice);

// Mô phỏng Webhook tự động khớp tiền
router.post("/:paymentId/simulate-webhook", requireAuth, paymentController.simulateWebhookSuccess);

// Mô phỏng thanh toán chỉ dùng ở môi trường phát triển khi bật ENABLE_PAYMENT_SIMULATION
router.post("/:paymentId/simulate-success", requireAuth, paymentController.simulatePaymentSuccess);

// Thợ ảnh / Admin xác nhận khoản thanh toán đang pending
router.patch("/:paymentId/confirm-manual", requireAuth, paymentController.confirmManualPayment);

// Thợ ảnh / Admin ghi nhận trực tiếp thu tiền mặt/chuyển khoản on-site
router.post("/manual-collect", requireAuth, paymentController.collectManualPayment);

// Admin xem danh sách toàn bộ giao dịch
router.get("/all", requireAuth, paymentController.getAllPayments);

module.exports = router;
