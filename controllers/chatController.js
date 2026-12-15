const db = require("../config/db");
const notificationController = require("./notificationController");

async function getPhotographerId(userId) {
  const [profiles] = await db.execute(
    "SELECT photographer_id AS id FROM photographer_profiles WHERE user_id = ?",
    [userId],
  );
  return profiles[0]?.id || null;
}

// Lấy lịch sử tin nhắn của đơn đặt lịch (GET /api/bookings/:bookingId/messages)
exports.getBookingMessages = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const userId = Number(req.auth.userId);
    const userRole = req.auth.role;

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    // 1. Kiểm tra đơn đặt lịch và quyền truy cập
    const [bookings] = await db.execute(
      `SELECT b.booking_id, b.booking_code, b.user_id, b.photographer_id, pp.user_id AS photoUserId,
              client.full_name AS clientName, photoUser.full_name AS photographerName
       FROM bookings b
       INNER JOIN users client ON client.user_id = b.user_id
       LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
       LEFT JOIN users photoUser ON photoUser.user_id = pp.user_id
       WHERE b.booking_id = ?`,
      [bookingId],
    );

    if (!bookings.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy đơn đặt lịch." });
    }

    const booking = bookings[0];
    const photographerIdOfUser = await getPhotographerId(userId);
    const isClient = booking.user_id === userId;
    const isPhoto = (booking.photoUserId === userId) || (photographerIdOfUser && photographerIdOfUser === booking.photographer_id);

    if (userRole !== "admin" && !isClient && !isPhoto) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền truy cập đoạn chat của đơn đặt lịch này.",
      });
    }

    const partnerName = isPhoto
      ? (booking.clientName || "Khách hàng")
      : (booking.photographerName || "Nhiếp ảnh gia");
    const partnerRole = isPhoto ? "Khách hàng" : "Nhiếp ảnh gia";

    // 2. Lấy danh sách tin nhắn
    let messages = [];
    try {
      const [rows] = await db.execute(
        `SELECT
           m.message_id AS messageId,
           m.booking_id AS bookingId,
           m.sender_id AS senderId,
           m.message,
           m.attachment_url AS attachmentUrl,
           m.is_read AS isRead,
           m.created_at AS createdAt,
           u.full_name AS senderName,
           u.role AS senderRole
         FROM booking_messages m
         INNER JOIN users u ON u.user_id = m.sender_id
         WHERE m.booking_id = ?
         ORDER BY m.created_at ASC`,
        [bookingId],
      );
      messages = rows;
    } catch (err) {
      if (err.code === "ER_NO_SUCH_TABLE") {
        messages = [];
      } else {
        throw err;
      }
    }

    return res.status(200).json({
      success: true,
      currentUserId: userId,
      bookingCode: booking.booking_code,
      bookingDetails: {
        clientName: booking.clientName,
        photographerName: booking.photographerName || "Chưa phân công",
        isClient,
        isPhoto,
      },
      partner: {
        name: partnerName,
        role: partnerRole,
        avatar: (partnerName[0] || "💬").toUpperCase(),
      },
      data: messages.map((m) => ({
        ...m,
        isRead: Boolean(m.isRead),
        isMine: Number(m.senderId) === Number(userId),
      })),
    });
  } catch (error) {
    console.error("Lỗi khi tải tin nhắn booking:", error);
    return res.status(500).json({ success: false, message: "Không thể tải tin nhắn cuộc trò chuyện." });
  }
};

// Gửi tin nhắn mới trong đơn đặt lịch (POST /api/bookings/:bookingId/messages)
exports.sendBookingMessage = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const userId = Number(req.auth.userId);
    const userRole = req.auth.role;
    const { message, attachmentUrl } = req.body || {};

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const trimmedMessage = typeof message === "string" ? message.trim() : "";
    const trimmedAttachment = typeof attachmentUrl === "string" ? attachmentUrl.trim() : null;

    if (!trimmedMessage && !trimmedAttachment) {
      return res.status(400).json({
        success: false,
        message: "Nội dung tin nhắn hoặc ảnh đính kèm không được để trống.",
      });
    }

    if (trimmedMessage.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Nội dung tin nhắn không được vượt quá 2000 ký tự.",
      });
    }

    // Kiểm tra quyền
    const [bookings] = await db.execute(
      `SELECT b.booking_id, b.booking_code, b.user_id, b.photographer_id, pp.user_id AS photoUserId
       FROM bookings b
       LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
       WHERE b.booking_id = ?`,
      [bookingId],
    );

    if (!bookings.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy đơn đặt lịch." });
    }

    const booking = bookings[0];
    const isClient = booking.user_id === userId;
    const isPhoto = booking.photoUserId === userId;

    if (userRole !== "admin" && !isClient && !isPhoto) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền gửi tin nhắn trong đơn đặt lịch này.",
      });
    }

    // Xác định người nhận
    const recipientUserId = isClient ? booking.photoUserId : booking.user_id;

    // Lưu tin nhắn vào CSDL
    const [insertResult] = await db.execute(
      `INSERT INTO booking_messages (booking_id, sender_id, message, attachment_url)
       VALUES (?, ?, ?, ?)`,
      [bookingId, userId, trimmedMessage, trimmedAttachment],
    );

    const [senderRows] = await db.execute(
      "SELECT full_name, role FROM users WHERE user_id = ?",
      [userId],
    );
    const sender = senderRows[0] || { full_name: "Người dùng", role: userRole };

    const messageData = {
      messageId: insertResult.insertId,
      bookingId,
      senderId: userId,
      senderName: sender.full_name,
      senderRole: sender.role,
      message: trimmedMessage,
      attachmentUrl: trimmedAttachment,
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    // Bắn sự kiện Socket.io vào phòng chat của đơn đặt lịch và phòng cá nhân người nhận
    const io = req.app.get("io");
    if (io) {
      io.to(`booking_chat_${bookingId}`).emit("new_booking_message", messageData);
      if (recipientUserId && recipientUserId !== userId) {
        io.to(`user_${recipientUserId}`).emit("new_booking_message", messageData);
      }
    }

    // Phát thông báo chuông cho người nhận nếu người nhận tồn tại và khác người gửi
    if (recipientUserId && recipientUserId !== userId) {
      try {
        await notificationController.createAndEmitNotification({
          userId: recipientUserId,
          title: `Tin nhắn mới từ ${sender.full_name}`,
          message: trimmedMessage ? trimmedMessage.slice(0, 100) : "[Đã gửi một ảnh đính kèm]",
          type: "system",
          referenceId: bookingId,
          io,
        });
      } catch (notifErr) {
        console.error("Lỗi gửi thông báo tin nhắn mới:", notifErr);
      }
    }

    return res.status(201).json({
      success: true,
      message: "Gửi tin nhắn thành công.",
      data: messageData,
    });
  } catch (error) {
    console.error("Lỗi khi gửi tin nhắn booking:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống khi gửi tin nhắn." });
  }
};

// Đánh dấu tin nhắn đã đọc (PATCH /api/bookings/:bookingId/messages/read)
exports.markMessagesAsRead = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const userId = Number(req.auth.userId);

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    await db.execute(
      "UPDATE booking_messages SET is_read = 1 WHERE booking_id = ? AND sender_id != ?",
      [bookingId, userId],
    );

    return res.status(200).json({ success: true, message: "Đã đánh dấu đã đọc tin nhắn." });
  } catch (error) {
    console.error("Lỗi đánh dấu tin nhắn đã đọc:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống." });
  }
};

// Lấy danh sách hộp thư tin nhắn trao đổi của thợ ảnh (GET /api/bookings/photographer/chat-inbox)
exports.getPhotographerChatInbox = async (req, res) => {
  try {
    const userId = Number(req.auth.userId);
    const photographerId = await getPhotographerId(userId);

    if (!photographerId && req.auth.role !== "admin") {
      return res.status(403).json({ success: false, message: "Chỉ tài khoản nhiếp ảnh gia mới có quyền truy cập hộp thư này." });
    }

    let rows = [];
    try {
      const [dbRows] = await db.execute(
        `SELECT
           b.booking_id AS bookingId,
           b.booking_code AS bookingCode,
           b.status AS bookingStatus,
           b.booking_date AS bookingDate,
           pkg.package_name AS packageName,
           client.user_id AS clientId,
           client.full_name AS clientName,
           client.phone AS clientPhone,
           latest.message AS lastMessage,
           latest.attachment_url AS lastAttachmentUrl,
           latest.created_at AS lastMessageTime,
           latest.sender_id AS lastSenderId,
           sender.full_name AS lastSenderName,
           COALESCE((SELECT COUNT(*) FROM booking_messages bm WHERE bm.booking_id = b.booking_id AND bm.is_read = 0 AND bm.sender_id != ?), 0) AS unreadCount
         FROM bookings b
         INNER JOIN packages pkg ON pkg.package_id = b.package_id
         INNER JOIN users client ON client.user_id = b.user_id
         LEFT JOIN (
           SELECT bm1.*
           FROM booking_messages bm1
           INNER JOIN (
             SELECT booking_id, MAX(message_id) AS max_msg_id
             FROM booking_messages
             GROUP BY booking_id
           ) bm2 ON bm1.booking_id = bm2.booking_id AND bm1.message_id = bm2.max_msg_id
         ) latest ON latest.booking_id = b.booking_id
         LEFT JOIN users sender ON sender.user_id = latest.sender_id
         WHERE b.photographer_id = ?
         ORDER BY (latest.created_at IS NOT NULL) DESC, latest.created_at DESC, b.booking_id DESC`,
        [userId, photographerId],
      );
      rows = dbRows;
    } catch (queryErr) {
      if (queryErr.code === "ER_NO_SUCH_TABLE") {
        const [dbRows] = await db.execute(
          `SELECT
             b.booking_id AS bookingId,
             b.booking_code AS bookingCode,
             b.status AS bookingStatus,
             b.booking_date AS bookingDate,
             pkg.package_name AS packageName,
             client.user_id AS clientId,
             client.full_name AS clientName,
             client.phone AS clientPhone,
             NULL AS lastMessage,
             NULL AS lastAttachmentUrl,
             NULL AS lastMessageTime,
             NULL AS lastSenderId,
             NULL AS lastSenderName,
             0 AS unreadCount
           FROM bookings b
           INNER JOIN packages pkg ON pkg.package_id = b.package_id
           INNER JOIN users client ON client.user_id = b.user_id
           WHERE b.photographer_id = ?
           ORDER BY b.booking_id DESC`,
          [photographerId],
        );
        rows = dbRows;
      } else {
        throw queryErr;
      }
    }

    const totalUnread = rows.reduce((sum, r) => sum + (Number(r.unreadCount) || 0), 0);

    return res.status(200).json({
      success: true,
      totalUnread,
      data: rows.map((r) => ({
        ...r,
        unreadCount: Number(r.unreadCount) || 0,
      })),
    });
  } catch (error) {
    console.error("Lỗi tải hộp thư tin nhắn thợ ảnh:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống khi tải hộp thư tin nhắn." });
  }
};

