const express = require("express");
const router = express.Router();
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const uploadDirectory = path.join(__dirname, "../public/images/uploads");
fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, "img-" + unique + ext);
  },
});

const MAX_UPLOAD_SIZE = 25 * 1024 * 1024; // 25 MB (hỗ trợ file ảnh lớn hơn 20 MB)
const MAX_PUBLIC_REG_SIZE = 5 * 1024 * 1024; // 5 MB cho ảnh đăng ký thợ ảnh công khai

function imageFileFilter(req, file, cb) {
  const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedExtensions = [".jpeg", ".jpg", ".png", ".gif", ".webp"];
  if (allowedTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) return cb(null, true);
  cb(new Error("Chỉ chấp nhận file ảnh JPG, PNG, GIF hoặc WEBP."));
}

const upload = multer({
  storage: storage,
  limits: { fileSize: MAX_UPLOAD_SIZE },
  fileFilter: imageFileFilter,
});

const publicRegistrationUpload = multer({
  storage: storage,
  limits: { fileSize: MAX_PUBLIC_REG_SIZE },
  fileFilter: imageFileFilter,
});

const requireAuth = require("../middleware/requireAuth");
const { createRateLimiter } = require("../middleware/rateLimiter");
const { processUploadedImage } = require("../services/imageProcessingService");
const r2StorageService = require("../services/r2StorageService");

const uploadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 40,
  message: "Bạn đang tải lên quá nhiều ảnh. Vui lòng đợi 1 phút rồi thử lại.",
});

const publicUploadLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: "Bạn đã tải lên quá số lần cho phép khi đăng ký. Vui lòng thử lại sau.",
});

// Endpoint tải ảnh công khai chỉ dành cho form đăng ký thợ ảnh (giới hạn 5 MB & rate limit chặt)
router.post(
  "/upload/public-registration",
  publicUploadLimiter,
  (req, res, next) => publicRegistrationUpload.single("image")(req, res, (error) => {
    if (error) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ error: "Ảnh đăng ký chỉ cho phép tối đa 5 MB." });
      }
      return res.status(400).json({ error: error.message });
    }
    next();
  }),
  async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: "Chưa chọn file ảnh." });
      const processed = await processUploadedImage(req.file);
      return res.status(201).json({
        message: "Upload thành công",
        ...processed,
      });
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  "/upload",
  requireAuth,
  uploadLimiter,
  (req, res, next) => upload.single("image")(req, res, (error) => {
    if (error) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ error: "File ảnh vượt quá dung lượng tối đa cho phép (25 MB)." });
      }
      return res.status(400).json({ error: error.message });
    }
    next();
  }),
  async (req, res, next) => {
    try {
      if (!req.file) return res.status(400).json({ error: "Chưa chọn file ảnh." });
      const processed = await processUploadedImage(req.file);
      return res.status(201).json({
        message: "Upload thành công",
        ...processed,
      });
    } catch (err) {
      return next(err);
    }
  },
);

router.post(
  "/upload/multiple",
  requireAuth,
  uploadLimiter,
  (req, res, next) => upload.array("images", 50)(req, res, (error) => {
    if (error) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ success: false, message: "Có file ảnh vượt quá dung lượng tối đa (25 MB/ảnh)." });
      }
      if (error.code === "LIMIT_UNEXPECTED_FILE") {
        return res.status(400).json({ success: false, message: "Tối đa chỉ được tải lên 50 ảnh mỗi lần." });
      }
      return res.status(400).json({ success: false, message: error.message });
    }
    next();
  }),
  async (req, res, next) => {
    try {
      if (!req.files || !req.files.length) {
        return res.status(400).json({ success: false, message: "Chưa chọn file ảnh nào." });
      }
      const files = await Promise.all(req.files.map((file) => processUploadedImage(file)));
      return res.status(201).json({
        success: true,
        message: `Đã tải lên ${files.length} ảnh thành công.`,
        files,
      });
    } catch (err) {
      return next(err);
    }
  },
);

// Tạo Presigned URL để trình duyệt upload ảnh dung lượng lớn trực tiếp lên Cloudflare R2
router.post("/upload/presign", requireAuth, uploadLimiter, async (req, res, next) => {
  try {
    if (!r2StorageService.isR2Configured()) {
      return res.status(503).json({
        success: false,
        message: "Cloudflare R2 chưa được cấu hình trong .env. Hệ thống đang dùng lưu trữ cục bộ.",
      });
    }

    const { filename = "photo.jpg", contentType = "image/jpeg", folder = "uploads" } = req.body || {};
    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowedTypes.includes(String(contentType).toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: "Chỉ chấp nhận file ảnh JPG, PNG, GIF hoặc WEBP.",
      });
    }

    const signed = await r2StorageService.createPresignedUploadUrl({
      filename: String(filename),
      contentType: String(contentType),
      folder: String(folder),
    });

    return res.json({
      success: true,
      data: signed,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
