/**
 * services/imageProcessingService.js
 * Tách luồng xử lý ảnh sau khi Multer nhận file:
 * 1. Tạo ảnh thumbnail tối ưu (nếu có thư viện `sharp`), fallback mượt mà nếu chưa cài.
 * 2. Chuẩn bị metadata lưu trữ (Local Storage hoặc Cloud Storage như Cloudinary nếu có cấu hình).
 */

const path = require("path");
const fs = require("fs");

let sharpLib = null;
try {
  sharpLib = require("sharp");
} catch {
  sharpLib = null;
}

/**
 * Xử lý 1 file ảnh vừa upload từ Multer
 * @param {object} file - đối tượng req.file từ Multer
 * @returns {Promise<object>} { url, thumbnailUrl, filename, originalName, size, storageProvider }
 */
async function processUploadedImage(file) {
  if (!file) {
    throw new Error("Không có dữ liệu file ảnh để xử lý.");
  }

  const publicUrl = `/images/uploads/${file.filename}`;
  let thumbnailUrl = publicUrl;

  // Nếu có `sharp`, tạo bản thumbnail 800px tối ưu hiển thị gallery/proofing
  if (sharpLib && file.path && fs.existsSync(file.path)) {
    try {
      const ext = path.extname(file.filename);
      const base = path.basename(file.filename, ext);
      const thumbFilename = `${base}-thumb.webp`;
      const thumbPath = path.join(path.dirname(file.path), thumbFilename);

      await sharpLib(file.path)
        .rotate()
        .resize({ width: 800, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(thumbPath);

      thumbnailUrl = `/images/uploads/${thumbFilename}`;
    } catch (err) {
      console.warn("Không thể tạo thumbnail bằng sharp, dùng ảnh gốc:", err.message);
      thumbnailUrl = publicUrl;
    }
  }

  return {
    url: publicUrl,
    thumbnailUrl,
    filename: file.filename,
    originalName: file.originalname,
    size: file.size,
    storageProvider: "local",
  };
}

module.exports = {
  processUploadedImage,
  hasSharpSupport: () => Boolean(sharpLib),
};
