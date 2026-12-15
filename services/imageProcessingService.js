/**
 * services/imageProcessingService.js
 * Tách luồng xử lý ảnh sau khi Multer nhận file:
 * 1. Tạo ảnh thumbnail tối ưu (nếu có thư viện `sharp`), fallback mượt mà nếu chưa cài.
 * 2. Nếu đã cấu hình Cloudflare R2 trong .env -> đẩy ảnh gốc + thumbnail lên R2 và dọn file tạm local.
 * 3. Nếu chưa cấu hình R2 -> giữ lưu cục bộ `/images/uploads/...` để phát triển thuận tiện.
 */

const path = require("path");
const fs = require("fs");
const r2StorageService = require("./r2StorageService");

let sharpLib = null;
try {
  sharpLib = require("sharp");
} catch {
  sharpLib = null;
}

function safeUnlink(filePath) {
  if (!filePath) return;
  fs.promises.unlink(filePath).catch(() => {});
}

/**
 * Xử lý 1 file ảnh vừa upload từ Multer
 * @param {object} file - đối tượng req.file từ Multer
 * @param {object} [options] - tùy chọn thư mục lưu trên R2
 * @returns {Promise<object>} { url, thumbnailUrl, filename, objectKey, originalName, size, storageProvider }
 */
async function processUploadedImage(file, options = {}) {
  if (!file) {
    throw new Error("Không có dữ liệu file ảnh để xử lý.");
  }

  let publicUrl = `/images/uploads/${file.filename}`;
  let thumbnailUrl = publicUrl;
  let thumbPath = null;
  let thumbFilename = null;

  // 1. Nếu có `sharp`, tạo bản thumbnail 800px WebP tối ưu hiển thị gallery/proofing
  if (sharpLib && file.path && fs.existsSync(file.path)) {
    try {
      const ext = path.extname(file.filename);
      const base = path.basename(file.filename, ext);
      thumbFilename = `${base}-thumb.webp`;
      thumbPath = path.join(path.dirname(file.path), thumbFilename);

      await sharpLib(file.path)
        .rotate()
        .resize({ width: 800, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(thumbPath);

      thumbnailUrl = `/images/uploads/${thumbFilename}`;
    } catch (err) {
      console.warn("Không thể tạo thumbnail bằng sharp, dùng ảnh gốc:", err.message);
      thumbPath = null;
      thumbnailUrl = publicUrl;
    }
  }

  // 2. Nếu Cloudflare R2 đã cấu hình -> đẩy ảnh lên R2 và xóa file tạm local
  if (r2StorageService.isR2Configured() && file.path && fs.existsSync(file.path)) {
    const folder = options.folder || "uploads";
    const mainKey = `${folder}/${file.filename}`;
    const uploadedMain = await r2StorageService.uploadFileToR2({
      filePath: file.path,
      key: mainKey,
      contentType: file.mimetype || "image/jpeg",
    });

    publicUrl = uploadedMain.url;
    thumbnailUrl = uploadedMain.url;

    if (thumbPath && thumbFilename && fs.existsSync(thumbPath)) {
      const thumbKey = `${folder}/thumbs/${thumbFilename}`;
      const uploadedThumb = await r2StorageService.uploadFileToR2({
        filePath: thumbPath,
        key: thumbKey,
        contentType: "image/webp",
      });
      thumbnailUrl = uploadedThumb.url;
      safeUnlink(thumbPath);
    }

    safeUnlink(file.path);

    return {
      url: publicUrl,
      thumbnailUrl,
      filename: file.filename,
      objectKey: mainKey,
      originalName: file.originalname,
      size: file.size,
      storageProvider: "cloudflare-r2",
    };
  }

  return {
    url: publicUrl,
    thumbnailUrl,
    filename: file.filename,
    objectKey: null,
    originalName: file.originalname,
    size: file.size,
    storageProvider: "local",
  };
}

module.exports = {
  processUploadedImage,
  hasSharpSupport: () => Boolean(sharpLib),
};
