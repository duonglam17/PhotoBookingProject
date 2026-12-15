const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const path = require("path");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const { getJwtSecret } = require("./config/jwt");
const { createVisitorLogBuffer } = require("./services/visitorLogBuffer");

const authRoutes = require("./routes/authRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const photographerRoutes = require("./routes/photographerRoutes");
const blogRoutes = require("./routes/blogRoutes");
const catalogRoutes = require("./routes/catalogRoutes");
const healthRoutes = require("./routes/healthRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const adminRoutes = require("./routes/adminRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const chatRoutes = require("./routes/chatRoutes");
const clientGalleryRoutes = require("./routes/clientGalleryRoutes");
const photoLocationRoutes = require("./routes/photoLocationRoutes");
const showcaseRoutes = require("./routes/showcaseRoutes");
const contractRoutes = require("./routes/contractRoutes");
const moodboardRoutes = require("./routes/moodboardRoutes");

const allowedCorsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean)
  : null;

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || !allowedCorsOrigins || allowedCorsOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Origin không được phép bởi CORS."));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
};

const app = express();
app.set("trust proxy", 1);
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedCorsOrigins || true,
    methods: ["GET", "POST"]
  }
});

// Lưu io vào app để controller có thể truy cập
app.set("io", io);

// Xác thực JWT khi kết nối Socket.io (cho phép kết nối công khai ở trang xem thợ, nhưng gắn socket.user nếu có token)
io.use((socket, next) => {
  const rawAuth = socket.handshake.auth?.token || socket.handshake.headers?.authorization || "";
  const token = rawAuth.startsWith("Bearer ") ? rawAuth.slice(7).trim() : String(rawAuth).trim();
  if (!token) {
    socket.user = null;
    return next();
  }
  try {
    socket.user = jwt.verify(token, getJwtSecret());
    return next();
  } catch {
    socket.user = null;
    return next();
  }
});

const db = require("./config/db");

io.on("connection", (socket) => {
  socket.on("join_photographer", (photographerId) => {
    if (photographerId) {
      socket.join(`photographer_${photographerId}`);
    }
  });

  socket.on("leave_photographer", (photographerId) => {
    if (photographerId) {
      socket.leave(`photographer_${photographerId}`);
    }
  });

  socket.on("join_user", (userId) => {
    if (!userId || !socket.user) return;
    if (Number(socket.user.userId) === Number(userId) || socket.user.role === "admin") {
      socket.join(`user_${userId}`);
    }
  });

  socket.on("leave_user", (userId) => {
    if (userId) {
      socket.leave(`user_${userId}`);
    }
  });

  socket.on("join_booking_chat", async (bookingId) => {
    if (!bookingId || !socket.user) return;
    try {
      if (socket.user.role === "admin") {
        socket.join(`booking_chat_${bookingId}`);
        return;
      }
      const [rows] = await db.execute(
        `SELECT b.user_id AS client_user_id, pp.user_id AS photographer_user_id
         FROM bookings b
         LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
         WHERE b.booking_id = ? LIMIT 1`,
        [Number(bookingId)]
      );
      if (!rows.length) return;
      const row = rows[0];
      if (
        Number(row.client_user_id) === Number(socket.user.userId) ||
        Number(row.photographer_user_id) === Number(socket.user.userId)
      ) {
        socket.join(`booking_chat_${bookingId}`);
      }
    } catch {
      // Bỏ qua nếu lỗi truy vấn kiểm tra quyền
    }
  });

  socket.on("leave_booking_chat", (bookingId) => {
    if (bookingId) {
      socket.leave(`booking_chat_${bookingId}`);
    }
  });

  socket.on("typing_chat", ({ bookingId, userName }) => {
    if (bookingId && socket.user && socket.rooms.has(`booking_chat_${bookingId}`)) {
      socket.to(`booking_chat_${bookingId}`).emit("user_typing", { bookingId, userName });
    }
  });

  socket.on("stop_typing_chat", ({ bookingId }) => {
    if (bookingId && socket.user && socket.rooms.has(`booking_chat_${bookingId}`)) {
      socket.to(`booking_chat_${bookingId}`).emit("user_stop_typing", { bookingId });
    }
  });
});

// Middlewares
app.use(cors(corsOptions));
app.use(express.json());

// Tự động ghi nhận lượt truy cập (Visitor Analytics) theo buffer gom lô
const runAutoMigration = require("./scripts/auto-migrate");
const weatherScanner = require("./services/weatherScanner");
const visitorLogBuffer = createVisitorLogBuffer(db);
visitorLogBuffer.start();

runAutoMigration()
  .then(() => weatherScanner.startWeatherScanner(io))
  .catch((err) => {
    console.error("[AUTO-MIGRATE / STARTUP ERROR]:", err.message || err);
  });

app.use((req, res, next) => {
  if (
    req.method === "GET" &&
    !req.path.startsWith("/api") &&
    !req.path.match(/\.(css|js|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|map)$/i)
  ) {
    const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "127.0.0.1";
    const userAgent = req.headers["user-agent"] || "";
    const pageUrl = req.path || "/";
    visitorLogBuffer.enqueue({ ipAddress: ip, userAgent, pageUrl });
  }
  next();
});

app.use(express.static(path.join(__dirname, "public")));

// Chỏ Route API
app.use("/api/auth", authRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/bookings", chatRoutes);
app.use("/api/photographers", photographerRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/client-gallery", clientGalleryRoutes);
app.use("/api/photo-locations", photoLocationRoutes);
app.use("/api/showcase", showcaseRoutes);
app.use("/api/contracts", contractRoutes);
app.use("/api/moodboard", moodboardRoutes);

// Shortlink thân thiện cho album khách hàng: /album/:token -> /pages/client-showcase.html?token=:token
app.get("/album/:token", (req, res) => {
  res.redirect(`/pages/client-showcase.html?token=${encodeURIComponent(req.params.token)}`);
});

// Shortlink tra cứu xác thực hợp đồng điện tử: /contract/:code -> /pages/contract-view.html?code=:code
app.get("/contract/:code", (req, res) => {
  res.redirect(`/pages/contract-view.html?code=${encodeURIComponent(req.params.code)}`);
});

// Shortlink mở bảng kịch bản & moodboard buổi chụp: /moodboard/:bookingId -> /pages/moodboard-studio.html?bookingId=:bookingId
app.get("/moodboard/:bookingId", (req, res) => {
  res.redirect(`/pages/moodboard-studio.html?bookingId=${encodeURIComponent(req.params.bookingId)}`);
});
app.use("/api", catalogRoutes);
app.use("/api", blogRoutes);
app.use("/api", uploadRoutes);

// Bắt 404 cho các đường dẫn /api/* không tồn tại
app.use("/api", (req, res) => {
  return res.status(404).json({
    success: false,
    message: `API endpoint không tồn tại: ${req.method} ${req.originalUrl}`,
  });
});

// Global Error Handler tập trung
app.use((err, req, res, next) => {
  console.error("[SERVER ERROR]:", err && err.stack ? err.stack : err);
  if (res.headersSent) {
    return next(err);
  }
  const statusCode = err && err.statusCode ? err.statusCode : (err && err.status ? err.status : 500);
  return res.status(statusCode).json({
    success: false,
    message: err && err.message ? err.message : "Đã xảy ra lỗi hệ thống nội bộ.",
  });
});

const DEFAULT_PORT = parseInt(process.env.PORT, 10) || 5000;
const MAX_PORT_ATTEMPTS = 20;

function startServer(initialPort = DEFAULT_PORT, maxAttempts = MAX_PORT_ATTEMPTS) {
  let currentPort = initialPort;
  let attempts = 0;

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE") {
      attempts += 1;
      console.warn(`[CẢNH BÁO] Cổng ${currentPort} đang bận (EADDRINUSE).`);
      if (attempts < maxAttempts) {
        currentPort += 1;
        console.log(`-> Đang tự động chuyển sang thử cổng ${currentPort}...`);
        setTimeout(() => {
          server.listen(currentPort);
        }, 200);
      } else {
        console.error(
          `[LỖI] Đã thử ${maxAttempts} cổng liên tiếp từ ${initialPort} đến ${currentPort} nhưng tất cả đều đang bận.`
        );
        process.exit(1);
      }
    } else {
      console.error("[LỖI] Lỗi không xác định khi khởi động máy chủ:", error);
      process.exit(1);
    }
  });

  server.listen(currentPort, () => {
    const address = server.address();
    const actualPort = typeof address === "object" && address ? address.port : currentPort;
    process.env.PORT = String(actualPort);
    app.set("port", actualPort);
    console.log(`Server đang chạy tại http://localhost:${actualPort}`);
    if (actualPort !== initialPort) {
      console.log(`(Lưu ý: Cổng mặc định ${initialPort} đang bận nên hệ thống đã tự động chuyển sang cổng ${actualPort})`);
    }
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, server, startServer };
