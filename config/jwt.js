/**
 * config/jwt.js
 * Quản lý tập trung JWT_SECRET và cấu hình xác thực.
 * Trong môi trường production, bắt buộc phải có biến môi trường JWT_SECRET.
 */

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" && !secret) {
    throw new Error("FATAL: Thiếu biến môi trường JWT_SECRET trong môi trường production.");
  }
  return secret || "development-only-secret";
}

module.exports = {
  getJwtSecret,
};
