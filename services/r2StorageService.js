/**
 * services/r2StorageService.js
 * Tích hợp Cloudflare R2 Object Storage (chuẩn S3 API, 0đ phí băng thông egress).
 * Hỗ trợ:
 * - Upload file trực tiếp từ server lên R2 (PutObjectCommand)
 * - Tạo Presigned URL để trình duyệt upload ảnh dung lượng lớn trực tiếp lên R2
 * - Xóa file trên R2 (DeleteObjectCommand)
 */

const fs = require("fs");
const path = require("path");
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

let cachedClient = null;
let cachedSignature = "";

function getR2Config() {
  return {
    accountId: (process.env.R2_ACCOUNT_ID || "").trim(),
    accessKeyId: (process.env.R2_ACCESS_KEY_ID || "").trim(),
    secretAccessKey: (process.env.R2_SECRET_ACCESS_KEY || "").trim(),
    bucketName: (process.env.R2_BUCKET_NAME || "").trim(),
    publicUrl: (process.env.R2_PUBLIC_URL || "").trim().replace(/\/+$/, ""),
  };
}

function isR2Configured() {
  const cfg = getR2Config();
  return Boolean(cfg.accountId && cfg.accessKeyId && cfg.secretAccessKey && cfg.bucketName && cfg.publicUrl);
}

function getS3Client() {
  const cfg = getR2Config();
  const sig = `${cfg.accountId}:${cfg.accessKeyId}:${cfg.secretAccessKey}`;
  if (cachedClient && cachedSignature === sig) {
    return cachedClient;
  }

  cachedClient = new S3Client({
    region: "auto",
    endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
  cachedSignature = sig;
  return cachedClient;
}

function sanitizeFolder(folder = "uploads") {
  const clean = String(folder || "uploads").replace(/[^a-zA-Z0-9/_-]/g, "").replace(/^\/+|\/+$/g, "");
  return clean || "uploads";
}

function buildObjectKey(filename, folder = "uploads") {
  const safeFolder = sanitizeFolder(folder);
  const ext = path.extname(filename || ".jpg").toLowerCase() || ".jpg";
  const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  return `${safeFolder}/img-${unique}${ext}`;
}

/**
 * Đẩy 1 file từ đĩa lên Cloudflare R2
 */
async function uploadFileToR2({ filePath, key, contentType = "image/jpeg" }) {
  if (!isR2Configured()) {
    throw new Error("Cloudflare R2 chưa được cấu hình đầy đủ trong .env.");
  }

  const cfg = getR2Config();
  const client = getS3Client();
  const bodyBuffer = await fs.promises.readFile(filePath);

  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucketName,
      Key: key,
      Body: bodyBuffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );

  return {
    key,
    url: `${cfg.publicUrl}/${key}`,
  };
}

/**
 * Tạo Presigned URL (hiệu lực 5 phút) để Frontend upload ảnh lớn trực tiếp lên R2
 */
async function createPresignedUploadUrl({ filename = "photo.jpg", contentType = "image/jpeg", folder = "uploads", expiresIn = 300 } = {}) {
  if (!isR2Configured()) {
    throw new Error("Cloudflare R2 chưa được cấu hình đầy đủ trong .env.");
  }

  const cfg = getR2Config();
  const client = getS3Client();
  const key = buildObjectKey(filename, folder);

  const command = new PutObjectCommand({
    Bucket: cfg.bucketName,
    Key: key,
    ContentType: contentType,
    CacheControl: "public, max-age=31536000, immutable",
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn });
  return {
    uploadUrl,
    publicUrl: `${cfg.publicUrl}/${key}`,
    key,
    expiresIn,
  };
}

/**
 * Trích xuất object key từ URL công khai của R2 (phòng trường hợp ảnh chưa lưu storage_key)
 */
function extractKeyFromUrl(url) {
  if (!url) return null;
  const cfg = getR2Config();
  if (!cfg.publicUrl) return null;
  const prefix = `${cfg.publicUrl}/`;
  const cleanUrl = String(url).trim();
  if (cleanUrl.startsWith(prefix)) {
    return cleanUrl.slice(prefix.length).split("?")[0];
  }
  return null;
}

/**
 * Xóa file khỏi Cloudflare R2 theo key
 */
async function deleteFromR2(key) {
  if (!isR2Configured() || !key) return false;
  const cfg = getR2Config();
  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: cfg.bucketName,
      Key: key,
    })
  );
  return true;
}

module.exports = {
  getR2Config,
  isR2Configured,
  buildObjectKey,
  extractKeyFromUrl,
  uploadFileToR2,
  createPresignedUploadUrl,
  deleteFromR2,
};
