const db = require("../config/db");

// Helper tạo và bắn thông báo qua Socket.io
exports.createAndEmitNotification = async ({
  userId,
  title,
  message,
  type = "system",
  referenceId = null,
  io = null,
}) => {
  try {
    if (!userId || !title || !message) return null;

    const [result] = await db.execute(
      `INSERT INTO notifications (user_id, title, message, type, reference_id)
       VALUES (?, ?, ?, ?, ?)`,
      [Number(userId), title.trim(), message.trim(), type, referenceId ? Number(referenceId) : null],
    );

    const notificationId = result.insertId;

    if (io) {
      const [[countRow]] = await db.execute(
        "SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND is_read = 0",
        [Number(userId)],
      );
      const unreadCount = Number(countRow?.unreadCount) || 1;

      const payload = {
        notificationId,
        userId: Number(userId),
        title: title.trim(),
        message: message.trim(),
        type,
        referenceId: referenceId ? Number(referenceId) : null,
        isRead: 0,
        createdAt: new Date().toISOString(),
        unreadCount,
      };

      io.to(`user_${userId}`).emit("notification", payload);
      io.to(`user_${userId}`).emit("notification_count_updated", { unreadCount });
    }

    return notificationId;
  } catch (error) {
    console.error("Lỗi khi tạo thông báo:", error);
    return null;
  }
};

// GET /api/notifications
exports.getUserNotifications = async (req, res) => {
  try {
    const userId = Number(req.auth.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({ success: false, message: "Yêu cầu đăng nhập." });
    }

    const [notifications] = await db.execute(
      `SELECT
         notification_id AS notificationId,
         user_id AS userId,
         title,
         message,
         type,
         reference_id AS referenceId,
         is_read AS isRead,
         created_at AS createdAt
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 30`,
      [userId],
    );

    const [[countRow]] = await db.execute(
      "SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND is_read = 0",
      [userId],
    );

    return res.status(200).json({
      success: true,
      data: notifications.map((n) => ({
        ...n,
        isRead: Boolean(n.isRead),
      })),
      unreadCount: Number(countRow?.unreadCount) || 0,
    });
  } catch (error) {
    console.error("Lỗi khi tải thông báo:", error);
    return res.status(500).json({ success: false, message: "Không thể tải danh sách thông báo." });
  }
};

// PATCH /api/notifications/:id/read
exports.markAsRead = async (req, res) => {
  try {
    const userId = Number(req.auth.userId);
    const notificationId = Number(req.params.id);

    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return res.status(400).json({ success: false, message: "Mã thông báo không hợp lệ." });
    }

    const [result] = await db.execute(
      "UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND user_id = ?",
      [notificationId, userId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy thông báo hoặc bạn không có quyền thao tác.",
      });
    }

    const [[countRow]] = await db.execute(
      "SELECT COUNT(*) AS unreadCount FROM notifications WHERE user_id = ? AND is_read = 0",
      [userId],
    );

    return res.status(200).json({
      success: true,
      message: "Đã đánh dấu thông báo là đã đọc.",
      unreadCount: Number(countRow?.unreadCount) || 0,
    });
  } catch (error) {
    console.error("Lỗi đánh dấu thông báo đã đọc:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống khi cập nhật thông báo." });
  }
};

// PATCH /api/notifications/read-all
exports.markAllAsRead = async (req, res) => {
  try {
    const userId = Number(req.auth.userId);
    await db.execute(
      "UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0",
      [userId],
    );

    return res.status(200).json({
      success: true,
      message: "Đã đánh dấu tất cả thông báo là đã đọc.",
      unreadCount: 0,
    });
  } catch (error) {
    console.error("Lỗi đánh dấu tất cả thông báo đã đọc:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống khi cập nhật thông báo." });
  }
};

