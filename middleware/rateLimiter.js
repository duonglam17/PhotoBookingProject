/**
 * middleware/rateLimiter.js
 * Bộ giới hạn tần suất request (In-memory Sliding/Fixed Window) không cần phụ thuộc ngoài.
 * Dùng để bảo vệ các API nhạy cảm như đăng nhập, đăng ký, quên mật khẩu và upload file.
 */

function createRateLimiter({
  windowMs = 60 * 1000,
  max = 60,
  message = "Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.",
  keyGenerator = null,
} = {}) {
  const hits = new Map();

  // Dọn dẹp định kỳ các key đã hết hạn (dùng unref() để không giữ tiến trình khi test)
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now >= entry.resetAt) {
        hits.delete(key);
      }
    }
  }, Math.max(windowMs, 30 * 1000));

  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  function middleware(req, res, next) {
    const now = Date.now();
    const ip = req.ip || req.headers?.["x-forwarded-for"] || req.socket?.remoteAddress || "127.0.0.1";
    const key = typeof keyGenerator === "function" ? keyGenerator(req) : `${ip}:${req.baseUrl || ""}${req.path || ""}`;

    let entry = hits.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);

    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > max) {
      return res.status(429).json({
        success: false,
        error: message,
        message,
      });
    }

    return next();
  }

  middleware.reset = () => hits.clear();
  return middleware;
}

module.exports = {
  createRateLimiter,
};
