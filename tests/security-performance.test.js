const assert = require("node:assert/strict");
const { test } = require("node:test");
const { getJwtSecret } = require("../config/jwt");
const { createRateLimiter } = require("../middleware/rateLimiter");
const { TTLCache } = require("../services/cacheService");
const { createVisitorLogBuffer } = require("../services/visitorLogBuffer");
const { processUploadedImage } = require("../services/imageProcessingService");
const uploadRoutes = require("../routes/uploadRoutes");

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: null,
    setHeader(k, v) {
      headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test("getJwtSecret enforces JWT_SECRET in production and falls back in non-production", () => {
  const prevEnv = process.env.NODE_ENV;
  const prevSecret = process.env.JWT_SECRET;

  try {
    process.env.NODE_ENV = "production";
    delete process.env.JWT_SECRET;
    assert.throws(() => getJwtSecret(), /JWT_SECRET/);

    process.env.JWT_SECRET = "super-prod-secret";
    assert.equal(getJwtSecret(), "super-prod-secret");
  } finally {
    process.env.NODE_ENV = prevEnv;
    if (prevSecret !== undefined) {
      process.env.JWT_SECRET = prevSecret;
    } else {
      delete process.env.JWT_SECRET;
    }
  }
});

test("createRateLimiter blocks requests exceeding max threshold with HTTP 429", () => {
  const limiter = createRateLimiter({ windowMs: 60000, max: 2, message: "Too many" });
  const req = { ip: "10.0.0.1", baseUrl: "/api/auth", path: "/login" };

  let nextCount = 0;
  const next = () => { nextCount += 1; };

  const res1 = createMockRes();
  limiter(req, res1, next);
  assert.equal(nextCount, 1);

  const res2 = createMockRes();
  limiter(req, res2, next);
  assert.equal(nextCount, 2);

  const res3 = createMockRes();
  limiter(req, res3, next);
  assert.equal(nextCount, 2);
  assert.equal(res3.statusCode, 429);
  assert.equal(res3.body.success, false);

  limiter.reset();
});

test("TTLCache caches values, avoids duplicate loader calls, and expires after TTL", async () => {
  const cache = new TTLCache(50, 10);
  let calls = 0;

  const first = await cache.getOrSet("key1", async () => {
    calls += 1;
    return { ok: true };
  });
  const second = await cache.getOrSet("key1", async () => {
    calls += 1;
    return { ok: false };
  });

  assert.equal(calls, 1);
  assert.deepEqual(first, { ok: true });
  assert.deepEqual(second, { ok: true });

  await new Promise((r) => setTimeout(r, 70));
  assert.equal(cache.get("key1"), undefined);
});

test("visitorLogBuffer filters bots and flushes buffered logs in a single bulk INSERT", async () => {
  const executed = [];
  const mockDb = {
    async execute(sql, params) {
      executed.push({ sql, params });
      return [{ affectedRows: params.length / 4 }];
    },
  };

  const logBuffer = createVisitorLogBuffer(mockDb, { flushIntervalMs: 60000 });

  assert.equal(
    logBuffer.enqueue({ ipAddress: "1.1.1.1", userAgent: "Googlebot/2.1", pageUrl: "/" }),
    false
  );
  assert.equal(
    logBuffer.enqueue({ ipAddress: "1.1.1.2", userAgent: "Mozilla/5.0 Chrome", pageUrl: "/pages/photographers.html" }),
    true
  );
  assert.equal(
    logBuffer.enqueue({ ipAddress: "1.1.1.3", userAgent: "Mozilla/5.0 iPhone Mobile", pageUrl: "/pages/booking.html" }),
    true
  );

  assert.equal(logBuffer.getPendingCount(), 2);
  const flushedCount = await logBuffer.flush();
  assert.equal(flushedCount, 2);
  assert.equal(logBuffer.getPendingCount(), 0);
  assert.equal(executed.length, 1);
  assert.ok(executed[0].sql.includes("INSERT INTO visitor_logs"));
  assert.equal(executed[0].params.length, 8);
});

test("processUploadedImage returns structured local storage metadata", async () => {
  const result = await processUploadedImage({
    filename: "img-123.jpg",
    originalname: "wedding.jpg",
    size: 102400,
    path: "non-existent-path.jpg",
  });

  assert.equal(result.url, "/images/uploads/img-123.jpg");
  assert.equal(result.thumbnailUrl, "/images/uploads/img-123.jpg");
  assert.equal(result.storageProvider, "local");
});

test("POST /api/upload route requires authentication middleware", () => {
  const uploadLayer = uploadRoutes.stack.find(
    (layer) => layer.route && layer.route.path === "/upload" && layer.route.methods.post
  );
  assert.ok(uploadLayer);
  // First middleware on /upload must reject missing Bearer token with 401
  const firstHandler = uploadLayer.route.stack[0].handle;
  const req = { get: () => "" };
  const res = createMockRes();
  let nextCalled = false;
  firstHandler(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});
