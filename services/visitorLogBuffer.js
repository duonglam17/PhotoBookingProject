/**
 * services/visitorLogBuffer.js
 * Gom log truy cập (visitor_logs) trong RAM và ghi hàng loạt (bulk insert) định kỳ
 * để tránh nghẽn connection pool MySQL khi có nhiều request GET đồng thời.
 */

const BOT_UA_REGEX = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless|curl|wget|python-requests/i;

function createVisitorLogBuffer(db, { flushIntervalMs = 15000, maxBufferSize = 500, batchSize = 100 } = {}) {
  const buffer = [];
  let timer = null;

  function enqueue({ ipAddress, userAgent, pageUrl }) {
    if (BOT_UA_REGEX.test(userAgent || "")) {
      return false;
    }

    const isMobile = /mobile|android|iphone/i.test(userAgent || "");
    const isTablet = /tablet|ipad/i.test(userAgent || "");
    const deviceType = isTablet ? "tablet" : (isMobile ? "mobile" : "desktop");

    if (buffer.length >= maxBufferSize) {
      buffer.shift();
    }

    buffer.push([
      String(ipAddress || "127.0.0.1").slice(0, 45),
      String(userAgent || "").slice(0, 255),
      String(pageUrl || "/").slice(0, 255),
      deviceType,
    ]);

    if (buffer.length >= batchSize) {
      flush().catch(() => {});
    }

    return true;
  }

  async function flush() {
    if (buffer.length === 0) return 0;

    const batch = buffer.splice(0, buffer.length);
    const placeholders = batch.map(() => "(?, ?, ?, ?)").join(", ");
    const flatParams = batch.flat();

    try {
      await db.execute(
        `INSERT INTO visitor_logs (ip_address, user_agent, page_url, device_type) VALUES ${placeholders}`,
        flatParams
      );
      return batch.length;
    } catch (err) {
      // Không làm crash server nếu bảng visitor_logs chưa sẵn sàng
      return 0;
    }
  }

  function start() {
    if (timer) return;
    timer = setInterval(() => {
      flush().catch(() => {});
    }, flushIntervalMs);

    if (typeof timer.unref === "function") {
      timer.unref();
    }
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function getPendingCount() {
    return buffer.length;
  }

  return {
    enqueue,
    flush,
    start,
    stop,
    getPendingCount,
  };
}

module.exports = {
  createVisitorLogBuffer,
  BOT_UA_REGEX,
};
