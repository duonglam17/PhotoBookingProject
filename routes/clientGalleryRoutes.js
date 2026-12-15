const express = require("express");
const router = express.Router();
const clientGalleryController = require("../controllers/clientGalleryController");
const requireAuth = require("../middleware/requireAuth");

// Trang quản lý khách hàng của thợ để đẩy ảnh
router.get("/photographer/clients", requireAuth, clientGalleryController.getPhotographerClients);
router.get("/photographer/edit-requests", requireAuth, clientGalleryController.getPhotographerEditRequests);

// Trang cá nhân của chính khách hàng đang đăng nhập
router.get("/me", requireAuth, clientGalleryController.getOwnClientGallery);

// Xem trang cá nhân của 1 khách hàng cụ thể (công khai ảnh public, riêng tư nếu là chủ hoặc thợ liên quan)
router.get("/clients/:clientId", clientGalleryController.getClientGallery);

// Thợ đẩy ảnh lên trang cá nhân của khách hàng
router.post("/clients/:clientId/photos", requireAuth, clientGalleryController.pushPhotosToClient);

// Khách chốt gửi danh sách tối đa 10 ảnh yêu thích & ghi chú sửa trong album / Thợ mở khóa lại
router.post("/clients/:clientId/albums/submit", requireAuth, clientGalleryController.submitAlbumSelection);
router.post("/clients/:clientId/albums/reopen", requireAuth, clientGalleryController.reopenAlbumSelection);

// Sửa thông tin / tích chọn ảnh yêu thích / ghi chú chỉnh sửa hoặc xóa ảnh
router.patch("/photos/:photoId", requireAuth, clientGalleryController.updateClientGalleryPhoto);
router.delete("/photos/:photoId", requireAuth, clientGalleryController.deleteClientGalleryPhoto);

module.exports = router;
