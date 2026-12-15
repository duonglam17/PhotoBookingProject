const db = require("../config/db");
const crypto = require("crypto");
const notificationController = require("./notificationController");
const emailService = require("../services/emailService");

function timeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const parts = String(timeStr).split(":");
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  return hours * 60 + minutes;
}

function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60).toString().padStart(2, "0");
  const m = (minutes % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

async function checkBookingConflict(photographerId, bookingDate, startTime, durationMinutes = 90, excludeBookingId = null) {
  if (!photographerId || !bookingDate || !startTime) return null;

  const newStart = timeToMinutes(startTime);
  const newEnd = newStart + (Number(durationMinutes) || 90) + 30; // 30 mins buffer between shoots

  // 1. Kiểm tra ngày/giờ bận chủ động của thợ (photographer_unavailable_slots)
  try {
    const [unavailableSlots] = await db.execute(
      `SELECT slot_id, slot_date, start_time, end_time, is_all_day, reason
       FROM photographer_unavailable_slots
       WHERE photographer_id = ? AND slot_date = ?`,
      [photographerId, bookingDate]
    );

    if (Array.isArray(unavailableSlots) && unavailableSlots.length > 0) {
      for (const u of unavailableSlots) {
        if (Number(u.is_all_day) === 1 || !u.start_time || !u.end_time) {
          return {
            conflict: true,
            unavailableSlot: true,
            slotId: u.slot_id,
            reason: u.reason || "Nhiếp ảnh gia có lịch bận cả ngày",
            busyFrom: "08:00",
            busyTo: "21:00",
          };
        }
        const uStart = timeToMinutes(u.start_time);
        const uEnd = timeToMinutes(u.end_time);
        if (newStart < uEnd && uStart < newEnd) {
          return {
            conflict: true,
            unavailableSlot: true,
            slotId: u.slot_id,
            reason: u.reason || "Nhiếp ảnh gia có lịch bận",
            busyFrom: minutesToTime(uStart),
            busyTo: minutesToTime(uEnd),
          };
        }
      }
    }
  } catch (err) {
    // Bỏ qua lỗi truy vấn nếu bảng chưa được migrate hoặc mock DB không cài đặt
  }

  let sql = `
    SELECT b.booking_id, b.booking_code, b.start_time, p.duration_minutes, p.package_name
    FROM bookings b
    JOIN packages p ON p.package_id = b.package_id
    WHERE b.photographer_id = ?
      AND b.booking_date = ?
      AND b.status IN ('pending', 'confirmed', 'in_progress')
  `;
  const params = [photographerId, bookingDate];

  if (excludeBookingId) {
    sql += " AND b.booking_id != ?";
    params.push(excludeBookingId);
  }

  const [existingBookings] = await db.execute(sql, params);

  for (const b of existingBookings) {
    const existStart = timeToMinutes(b.start_time);
    const existEnd = existStart + (Number(b.duration_minutes) || 90) + 30;

    if (newStart < existEnd && existStart < newEnd) {
      return {
        conflict: true,
        bookingId: b.booking_id,
        bookingCode: b.booking_code,
        startTime: b.start_time,
        durationMinutes: b.duration_minutes,
        packageName: b.package_name,
        busyFrom: minutesToTime(existStart),
        busyTo: minutesToTime(existEnd - 30),
      };
    }
  }

  return null;
}

exports.checkBookingConflict = checkBookingConflict;

// Hàm tạo đơn đặt lịch mới (POST /api/bookings)
exports.createBooking = async (req, res) => {
  try {
    const {
      packageId,
      bookingDate,
      startTime,
      location,
      title,
      description,
      minBudget,
      maxBudget,
      notes,
      addOns,
      photographerId,
      referenceImage,
    } = req.body;
    const userId = req.auth.userId;

    // 1. Kiểm tra thông tin bắt buộc
    if (
      !Number.isInteger(Number(userId)) ||
      !Number.isInteger(Number(packageId)) ||
      !bookingDate ||
      !startTime ||
      !location?.trim() ||
      !title?.trim() ||
      !description?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng điền đầy đủ các thông tin bắt buộc!",
      });
    }

    const parsedPhotographerId = photographerId == null || photographerId === ""
      ? null
      : Number(photographerId);
    if (parsedPhotographerId !== null && (!Number.isInteger(parsedPhotographerId) || parsedPhotographerId < 1)) {
      return res.status(400).json({ success: false, message: "Nhiếp ảnh gia được chọn không hợp lệ." });
    }

    const [users] = await db.execute(
      "SELECT user_id, role FROM users WHERE user_id = ?",
      [Number(userId)],
    );
    if (!users.length || users[0].role !== "client") {
      return res.status(400).json({ success: false, message: "Tài khoản khách hàng không hợp lệ." });
    }

    const [packages] = await db.execute(
      "SELECT package_id, duration_minutes, package_name FROM packages WHERE package_id = ? AND is_active = 1",
      [Number(packageId)],
    );
    if (!packages.length) {
      return res.status(400).json({ success: false, message: "Gói chụp không tồn tại hoặc đã ngừng hoạt động." });
    }

    if (parsedPhotographerId !== null) {
      const [photographers] = await db.execute(
        "SELECT photographer_id FROM photographer_profiles WHERE photographer_id = ? AND status = 'active'",
        [parsedPhotographerId],
      );
      if (!photographers.length) {
        return res.status(400).json({ success: false, message: "Nhiếp ảnh gia hiện chưa nhận đặt lịch." });
      }

      // Kiểm tra trùng lịch chụp (Conflict & Overlap detection)
      const durationMinutes = Number(packages[0].duration_minutes) || 90;
      const conflict = await checkBookingConflict(parsedPhotographerId, bookingDate, startTime, durationMinutes);
      if (conflict) {
        const errorMsg = conflict.unavailableSlot
          ? `Nhiếp ảnh gia có lịch bận trong thời gian này (${conflict.reason || "Lịch bận cá nhân"}). Vui lòng chọn ngày hoặc khung giờ khác!`
          : `Nhiếp ảnh gia đã có lịch chụp trong khung giờ này (trùng với lịch từ ${conflict.busyFrom} đến ${conflict.busyTo}). Vui lòng chọn khung giờ khác!`;
        return res.status(409).json({
          success: false,
          message: errorMsg,
          conflict,
        });
      }
    }

    const minimumBudget = Number(minBudget);
    const maximumBudget = Number(maxBudget);

    if (
      !Number.isFinite(minimumBudget) ||
      !Number.isFinite(maximumBudget) ||
      minimumBudget <= 0 ||
      maximumBudget < minimumBudget
    ) {
      return res.status(400).json({
        success: false,
        message: "Khoảng chi phí không hợp lệ!",
      });
    }

    const bookingDetails = JSON.stringify({
      title: title.trim(),
      description: description.trim(),
      minBudget: minimumBudget,
      maxBudget: maximumBudget,
      addOns: Array.isArray(addOns) ? addOns : [],
      note: notes?.trim() || "",
      referenceImage: typeof referenceImage === "string" ? referenceImage : "",
    });

    const bookingCode = `BK-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

    const sql = `
      INSERT INTO bookings
        (booking_code, user_id, package_id, photographer_id, booking_date, start_time, location, notes, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `;

    const [result] = await db.execute(sql, [
      bookingCode,
      Number(userId),
      Number(packageId),
      parsedPhotographerId,
      bookingDate,
      startTime,
      location.trim(),
      bookingDetails,
    ]);

    if (parsedPhotographerId !== null) {
      try {
        const [profiles] = await db.execute(
          "SELECT user_id FROM photographer_profiles WHERE photographer_id = ?",
          [parsedPhotographerId],
        );
        if (profiles.length && profiles[0].user_id) {
          const io = req.app.get("io");
          await notificationController.createAndEmitNotification({
            userId: profiles[0].user_id,
            title: "Yêu cầu đặt lịch mới",
            message: `Bạn nhận được yêu cầu đặt lịch mới (${bookingCode}) cho ngày ${bookingDate} lúc ${String(startTime).slice(0, 5)}.`,
            type: "booking_created",
            referenceId: result.insertId,
            io,
          });
        }

        // Gửi email thông báo đặt lịch mới
        try {
          const [[clientUser]] = await db.execute("SELECT full_name, email FROM users WHERE user_id = ?", [Number(userId)]);
          const [[photoUser]] = await db.execute(
            `SELECT u.full_name, u.email 
             FROM photographer_profiles p 
             JOIN users u ON u.user_id = p.user_id 
             WHERE p.photographer_id = ?`,
            [parsedPhotographerId]
          );

          emailService.sendBookingCreatedEmail({
            clientEmail: clientUser?.email,
            clientName: clientUser?.full_name,
            photographerEmail: photoUser?.email,
            photographerName: photoUser?.full_name,
            bookingCode,
            bookingDate,
            startTime: String(startTime).slice(0, 5),
            packageName: packages[0]?.package_name,
            location,
          }).catch(() => {});
        } catch (mailErr) {}
      } catch (err) {
        console.error("Lỗi gửi thông báo cho thợ ảnh:", err);
      }
    }

    res.status(201).json({
      success: true,
      message: "Đặt lịch thành công!",
      data: {
        bookingId: result.insertId,
        bookingCode: bookingCode,
      },
    });
  } catch (error) {
    console.error("Lỗi khi đặt lịch:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi hệ thống, không thể tạo đơn đặt lịch.",
      error: error.message,
    });
  }
};

exports.listMyBookings = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT
         b.booking_id AS bookingId,
         b.booking_code AS bookingCode,
         b.booking_date AS bookingDate,
         b.start_time AS startTime,
         b.location,
         b.notes,
         b.status,
         b.created_at AS createdAt,
         p.package_name AS packageName,
         p.price AS packagePrice,
         COALESCE(p.max_edited_photos, 0) AS maxEditedPhotos,
         u.full_name AS photographerName,
         COALESCE((SELECT SUM(amount) FROM payments WHERE booking_id = b.booking_id AND status = 'success'), 0) AS paidAmount,
         CASE
           WHEN COALESCE((SELECT SUM(amount) FROM payments WHERE booking_id = b.booking_id AND status = 'success'), 0) >= p.price THEN 'fully_paid'
           WHEN (SELECT COUNT(*) FROM payments WHERE booking_id = b.booking_id AND payment_type = 'deposit' AND status = 'success') > 0 THEN 'deposit_paid'
           ELSE 'unpaid'
         END AS paymentStatus,
         (SELECT payment_id FROM payments WHERE booking_id = b.booking_id AND status = 'pending' ORDER BY payment_id DESC LIMIT 1) AS pendingPaymentId,
         (SELECT amount FROM payments WHERE booking_id = b.booking_id AND status = 'pending' ORDER BY payment_id DESC LIMIT 1) AS pendingPaymentAmount,
         (SELECT payment_type FROM payments WHERE booking_id = b.booking_id AND status = 'pending' ORDER BY payment_id DESC LIMIT 1) AS pendingPaymentType,
         (SELECT payment_method FROM payments WHERE booking_id = b.booking_id AND status = 'pending' ORDER BY payment_id DESC LIMIT 1) AS pendingPaymentMethod,
         COALESCE((SELECT COUNT(*) FROM booking_proof_photos WHERE booking_id = b.booking_id), 0) AS proofCount,
         COALESCE((SELECT COUNT(*) FROM booking_proof_photos WHERE booking_id = b.booking_id AND is_selected = 1), 0) AS selectedProofCount,
         COALESCE((SELECT status FROM booking_proofing_sessions WHERE booking_id = b.booking_id LIMIT 1), 'open') AS proofingStatus,
         COALESCE((SELECT NULLIF(max_select, 0) FROM booking_proofing_sessions WHERE booking_id = b.booking_id LIMIT 1), COALESCE(p.max_edited_photos, 0)) AS proofingMaxSelect,
         (SELECT raw_photos_link FROM booking_deliverables WHERE booking_id = b.booking_id ORDER BY deliverable_id DESC LIMIT 1) AS rawPhotosLink,
         (SELECT edited_photos_link FROM booking_deliverables WHERE booking_id = b.booking_id ORDER BY deliverable_id DESC LIMIT 1) AS editedPhotosLink
       FROM bookings b
       INNER JOIN packages p ON p.package_id = b.package_id
       LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
       LEFT JOIN users u ON u.user_id = pp.user_id
       WHERE b.user_id = ?
       ORDER BY b.created_at DESC`,
      [req.auth.userId],
    );

    const data = rows.map((row) => {
      const details = parseBookingDetails(row.notes);
      return {
        ...row,
        ...details,
        notes: typeof row.notes === "string" ? row.notes : JSON.stringify(details),
        packagePrice: Number(row.packagePrice) || 0,
        maxEditedPhotos: Number(row.maxEditedPhotos) || 0,
        paidAmount: Number(row.paidAmount) || 0,
        paymentStatus: row.paymentStatus || "unpaid",
        pendingPaymentId: row.pendingPaymentId ? Number(row.pendingPaymentId) : null,
        pendingPaymentAmount: row.pendingPaymentAmount ? Number(row.pendingPaymentAmount) : null,
        pendingPaymentType: row.pendingPaymentType || null,
        pendingPaymentMethod: row.pendingPaymentMethod || null,
        proofCount: Number(row.proofCount) || 0,
        selectedProofCount: Number(row.selectedProofCount) || 0,
        proofingStatus: row.proofingStatus || "open",
        proofingMaxSelect: Number(row.proofingMaxSelect) || 0,
        rawPhotosLink: row.rawPhotosLink || null,
        editedPhotosLink: row.editedPhotosLink || null,
      };
    });

    res.json({ success: true, data });
  } catch (error) {
    console.error("Lỗi tải lịch sử đặt lịch:", error);
    res.status(500).json({ success: false, message: "Không thể tải lịch sử đặt lịch." });
  }
};

async function getPhotographerId(userId) {
  const [profiles] = await db.execute(
    "SELECT photographer_id AS id FROM photographer_profiles WHERE user_id = ?",
    [userId],
  );
  return profiles[0]?.id || null;
}

function parseBookingDetails(value) {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : { note: String(value) };
  } catch {
    return { note: String(value) };
  }
}

exports.getPhotographerBookings = async (req, res) => {
  try {
    let photographerId = null;

    if (req.query.photographerId && !Number.isNaN(Number(req.query.photographerId))) {
      photographerId = Number(req.query.photographerId);
    } else {
      photographerId = await getPhotographerId(req.auth.userId);
    }

    if (!photographerId) {
      if (req.auth.role !== "photographer") {
        return res.status(403).json({ success: false, message: "Chỉ nhiếp ảnh gia mới có lịch chụp của thợ." });
      }
      return res.status(404).json({ success: false, message: "Tài khoản chưa có hồ sơ nhiếp ảnh gia." });
    }

    const [rows] = await db.execute(
      `SELECT
         b.booking_id AS bookingId,
         b.booking_code AS bookingCode,
         b.booking_date AS bookingDate,
         b.start_time AS startTime,
         b.location,
         b.notes,
         b.status,
         b.created_at AS createdAt,
         package.package_name AS packageName,
         package.price AS packagePrice,
         package.duration_minutes AS durationMinutes,
         COALESCE(package.max_edited_photos, 0) AS maxEditedPhotos,
         b.user_id AS clientId,
         client.full_name AS clientName,
         client.phone AS clientPhone,
         client.email AS clientEmail,
         photographer.full_name AS photographerName,
         pp.photographer_id AS photographerId,
         COALESCE((SELECT SUM(amount) FROM payments WHERE booking_id = b.booking_id AND status = 'success'), 0) AS paidAmount,
         CASE
           WHEN COALESCE((SELECT SUM(amount) FROM payments WHERE booking_id = b.booking_id AND status = 'success'), 0) >= package.price THEN 'fully_paid'
           WHEN (SELECT COUNT(*) FROM payments WHERE booking_id = b.booking_id AND payment_type = 'deposit' AND status = 'success') > 0 THEN 'deposit_paid'
           ELSE 'unpaid'
         END AS paymentStatus,
         (SELECT payment_id FROM payments WHERE booking_id = b.booking_id AND status = 'pending' ORDER BY payment_id DESC LIMIT 1) AS pendingPaymentId,
         (SELECT amount FROM payments WHERE booking_id = b.booking_id AND status = 'pending' ORDER BY payment_id DESC LIMIT 1) AS pendingPaymentAmount,
         (SELECT payment_type FROM payments WHERE booking_id = b.booking_id AND status = 'pending' ORDER BY payment_id DESC LIMIT 1) AS pendingPaymentType,
         (SELECT payment_method FROM payments WHERE booking_id = b.booking_id AND status = 'pending' ORDER BY payment_id DESC LIMIT 1) AS pendingPaymentMethod,
         COALESCE((SELECT COUNT(*) FROM booking_proof_photos WHERE booking_id = b.booking_id), 0) AS proofCount,
         COALESCE((SELECT COUNT(*) FROM booking_proof_photos WHERE booking_id = b.booking_id AND is_selected = 1), 0) AS selectedProofCount,
         COALESCE((SELECT status FROM booking_proofing_sessions WHERE booking_id = b.booking_id LIMIT 1), 'open') AS proofingStatus,
         COALESCE((SELECT NULLIF(max_select, 0) FROM booking_proofing_sessions WHERE booking_id = b.booking_id LIMIT 1), COALESCE(package.max_edited_photos, 0)) AS proofingMaxSelect,
         (SELECT raw_photos_link FROM booking_deliverables WHERE booking_id = b.booking_id ORDER BY deliverable_id DESC LIMIT 1) AS rawPhotosLink,
         (SELECT edited_photos_link FROM booking_deliverables WHERE booking_id = b.booking_id ORDER BY deliverable_id DESC LIMIT 1) AS editedPhotosLink
       FROM bookings b
       INNER JOIN packages package ON package.package_id = b.package_id
       INNER JOIN users client ON client.user_id = b.user_id
       LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
       LEFT JOIN users photographer ON photographer.user_id = pp.user_id
       WHERE b.photographer_id = ?
       ORDER BY b.booking_date ASC, b.start_time ASC, b.created_at DESC`,
      [photographerId],
    );
    const data = rows.map((row) => {
      const details = parseBookingDetails(row.notes);
      return {
        ...row,
        ...details,
        notes: typeof row.notes === "string" ? row.notes : JSON.stringify(details),
        packagePrice: Number(row.packagePrice) || 0,
        maxEditedPhotos: Number(row.maxEditedPhotos) || 0,
        paidAmount: Number(row.paidAmount) || 0,
        paymentStatus: row.paymentStatus || "unpaid",
        pendingPaymentId: row.pendingPaymentId ? Number(row.pendingPaymentId) : null,
        pendingPaymentAmount: row.pendingPaymentAmount ? Number(row.pendingPaymentAmount) : null,
        pendingPaymentType: row.pendingPaymentType || null,
        pendingPaymentMethod: row.pendingPaymentMethod || null,
        proofCount: Number(row.proofCount) || 0,
        selectedProofCount: Number(row.selectedProofCount) || 0,
        proofingStatus: row.proofingStatus || "open",
        proofingMaxSelect: Number(row.proofingMaxSelect) || 0,
        rawPhotosLink: row.rawPhotosLink || null,
        editedPhotosLink: row.editedPhotosLink || null,
      };
    });
    res.json({
      success: true,
      data,
      pendingCount: data.filter((booking) => booking.status === "pending").length,
    });
  } catch (error) {
    console.error("Lỗi tải lịch nhiếp ảnh gia:", error);
    res.status(500).json({ success: false, message: "Không thể tải lịch chụp của nhiếp ảnh gia." });
  }
};

exports.getPhotographerBookingNotifications = async (req, res) => {
  if (req.auth.role !== "photographer") {
    return res.status(403).json({ success: false, message: "Chỉ nhiếp ảnh gia mới xem được thông báo lịch chụp." });
  }
  try {
    const photographerId = await getPhotographerId(req.auth.userId);
    if (!photographerId) {
      return res.status(404).json({ success: false, message: "Tài khoản chưa có hồ sơ nhiếp ảnh gia." });
    }
    const [[row]] = await db.execute(
      "SELECT COUNT(*) AS pendingCount FROM bookings WHERE photographer_id = ? AND status = 'pending'",
      [photographerId],
    );
    res.json({ success: true, pendingCount: Number(row.pendingCount) || 0 });
  } catch (error) {
    console.error("Lỗi tải thông báo lịch chụp:", error);
    res.status(500).json({ success: false, message: "Không thể tải thông báo lịch chụp." });
  }
};

exports.confirmPhotographerBooking = async (req, res) => {
  if (req.auth.role !== "photographer") {
    return res.status(403).json({ success: false, message: "Chỉ nhiếp ảnh gia mới xác nhận được lịch chụp." });
  }
  if (!/^\d+$/.test(req.params.bookingId)) {
    return res.status(400).json({ success: false, message: "Mã lịch chụp không hợp lệ." });
  }

  try {
    const photographerId = await getPhotographerId(req.auth.userId);
    if (!photographerId) {
      return res.status(404).json({ success: false, message: "Tài khoản chưa có hồ sơ nhiếp ảnh gia." });
    }
    const [result] = await db.execute(
      `UPDATE bookings
       SET status = 'confirmed'
       WHERE booking_id = ? AND photographer_id = ? AND status = 'pending'`,
      [req.params.bookingId, photographerId],
    );
    if (!result.affectedRows) {
      const [rows] = await db.execute(
        "SELECT status FROM bookings WHERE booking_id = ? AND photographer_id = ?",
        [req.params.bookingId, photographerId],
      );
      if (!rows.length) {
        return res.status(404).json({ success: false, message: "Không tìm thấy lịch chụp thuộc tài khoản của bạn." });
      }
      return res.status(409).json({ success: false, message: "Lịch này đã được xử lý hoặc không còn chờ xác nhận." });
    }
    // Bắn thông báo cho khách hàng
    try {
      const [[bookingRow]] = await db.execute(
        "SELECT user_id, booking_code, booking_date FROM bookings WHERE booking_id = ?",
        [req.params.bookingId],
      );
      if (bookingRow?.user_id) {
        const io = req.app.get("io");
        await notificationController.createAndEmitNotification({
          userId: bookingRow.user_id,
          title: "Lịch chụp đã được xác nhận",
          message: `Nhiếp ảnh gia đã xác nhận buổi chụp (${bookingRow.booking_code}) vào ngày ${bookingRow.booking_date}. Bạn có thể tiến hành đặt cọc để giữ lịch!`,
          type: "booking_confirmed",
          referenceId: Number(req.params.bookingId),
          io,
        });

        // Gửi email xác nhận lịch chụp cho khách
        try {
          const [[clientInfo]] = await db.execute(
            `SELECT u.email, u.full_name, b.booking_code, b.booking_date, b.start_time,
                    COALESCE(ps.deposit_percent, 30) AS depositPercent,
                    ROUND(pkg.price * COALESCE(ps.deposit_percent, 30) / 100) AS depositAmount,
                    pu.full_name AS photographerName
             FROM bookings b
             JOIN users u ON u.user_id = b.user_id
             JOIN packages pkg ON pkg.package_id = b.package_id
             LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
             LEFT JOIN users pu ON pu.user_id = pp.user_id
             LEFT JOIN photographer_payment_settings ps ON ps.photographer_id = b.photographer_id
             WHERE b.booking_id = ?`,
            [req.params.bookingId]
          );
          if (clientInfo?.email) {
            emailService.sendBookingConfirmedEmail({
              clientEmail: clientInfo.email,
              clientName: clientInfo.full_name,
              photographerName: clientInfo.photographerName,
              bookingCode: clientInfo.booking_code,
              bookingDate: clientInfo.booking_date,
              startTime: clientInfo.start_time,
              depositAmount: clientInfo.depositAmount,
              depositPercent: clientInfo.depositPercent,
            }).catch(() => {});
          }
        } catch (mailErr) {}
      }
    } catch (notifErr) {
      console.error("Lỗi gửi thông báo xác nhận lịch:", notifErr);
    }

    res.json({ success: true, message: "Đã xác nhận buổi chụp." });
  } catch (error) {
    console.error("Lỗi xác nhận lịch chụp:", error);
    res.status(500).json({ success: false, message: "Không thể xác nhận lịch chụp." });
  }
};

// Nhiếp ảnh gia từ chối đơn đặt lịch (kèm lý do)
exports.rejectPhotographerBooking = async (req, res) => {
  if (req.auth.role !== "photographer") {
    return res.status(403).json({ success: false, message: "Chỉ nhiếp ảnh gia mới có quyền từ chối lịch chụp." });
  }
  const bookingIdParam = req.params.bookingId;
  if (!bookingIdParam || !/^\d+$/.test(bookingIdParam) || Number(bookingIdParam) <= 0) {
    return res.status(400).json({ success: false, message: "Mã lịch chụp không hợp lệ." });
  }
  const bookingId = Number(bookingIdParam);

  const { reason } = req.body || {};
  const trimmedReason = typeof reason === "string" ? reason.trim() : "";
  if (trimmedReason.length < 5 || trimmedReason.length > 500) {
    return res.status(400).json({
      success: false,
      message: "Lý do từ chối là bắt buộc và phải có từ 5 đến 500 ký tự.",
    });
  }

  try {
    const photographerId = await getPhotographerId(req.auth.userId);
    if (!photographerId) {
      return res.status(404).json({ success: false, message: "Tài khoản chưa có hồ sơ nhiếp ảnh gia." });
    }

    const [rows] = await db.execute(
      "SELECT booking_id, booking_code, user_id, status, notes, booking_date FROM bookings WHERE booking_id = ? AND photographer_id = ?",
      [bookingId, photographerId],
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy lịch chụp thuộc quyền quản lý của bạn." });
    }

    const booking = rows[0];
    if (booking.status !== "pending") {
      return res.status(409).json({
        success: false,
        message: `Không thể từ chối lịch chụp ở trạng thái '${booking.status}'. Chỉ được từ chối khi đơn ở trạng thái 'pending'.`,
      });
    }

    let notesObj = {};
    if (typeof booking.notes === "object" && booking.notes !== null) {
      notesObj = { ...booking.notes };
    } else if (typeof booking.notes === "string" && booking.notes.trim() !== "") {
      try {
        const parsed = JSON.parse(booking.notes);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          notesObj = parsed;
        } else {
          notesObj = { note: booking.notes };
        }
      } catch {
        notesObj = { note: booking.notes };
      }
    }

    const rejectedAt = new Date().toISOString();
    const updatedNotesObj = {
      ...notesObj,
      rejectionReason: trimmedReason,
      rejectedAt,
      rejectedBy: "photographer",
    };
    const updatedNotesJson = JSON.stringify(updatedNotesObj);

    const [updateResult] = await db.execute(
      "UPDATE bookings SET status = 'rejected', notes = ? WHERE booking_id = ? AND photographer_id = ? AND status = 'pending'",
      [updatedNotesJson, bookingId, photographerId],
    );

    if (updateResult.affectedRows === 0) {
      return res.status(409).json({
        success: false,
        message: "Không thể từ chối do trạng thái đơn đã thay đổi.",
      });
    }

    // Bắn thông báo cho khách hàng
    if (booking.user_id) {
      try {
        const io = req.app.get("io");
        await notificationController.createAndEmitNotification({
          userId: booking.user_id,
          title: "Yêu cầu đặt lịch bị từ chối",
          message: `Nhiếp ảnh gia không thể nhận buổi chụp (${booking.booking_code}) vào ngày ${booking.booking_date}. Lý do: ${trimmedReason}`,
          type: "booking_rejected",
          referenceId: bookingId,
          io,
        });
      } catch (notifErr) {
        console.error("Lỗi gửi thông báo từ chối lịch:", notifErr);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Đã từ chối đơn đặt lịch thành công.",
      data: {
        bookingId: booking.booking_id,
        bookingCode: booking.booking_code,
        status: "rejected",
        rejectionReason: trimmedReason,
        rejectedAt,
      },
    });
  } catch (error) {
    console.error("Lỗi từ chối lịch chụp:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống khi từ chối lịch chụp." });
  }
};

// Lấy danh sách khung giờ khả dụng theo ngày của nhiếp ảnh gia (GET /api/photographers/:id/available-slots)
exports.getAvailableSlots = async (req, res) => {
  try {
    const photographerIdParam = req.params.photographerId || req.params.id;
    const photographerId = Number(photographerIdParam);
    if (!Number.isInteger(photographerId) || photographerId <= 0) {
      return res.status(400).json({ success: false, message: "Mã nhiếp ảnh gia không hợp lệ." });
    }

    const { date, packageId } = req.query;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: "Ngày chụp không hợp lệ (định dạng YYYY-MM-DD)." });
    }

    let durationMinutes = 90;
    if (packageId && Number.isInteger(Number(packageId))) {
      const [packages] = await db.execute(
        "SELECT duration_minutes FROM packages WHERE package_id = ?",
        [Number(packageId)],
      );
      if (packages.length && packages[0].duration_minutes > 0) {
        durationMinutes = Number(packages[0].duration_minutes);
      }
    }

    // Danh sách các mốc giờ làm việc tiêu chuẩn trong ngày
    const candidateSlots = [
      "08:00", "09:30", "11:00", "13:30", "15:00", "16:30", "18:00", "19:30"
    ];

    const todayStr = new Date().toISOString().slice(0, 10);
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const slots = [];
    for (const time of candidateSlots) {
      const slotStartMinutes = timeToMinutes(time);
      const isPast = (date === todayStr && slotStartMinutes <= currentMinutes);

      if (isPast) {
        slots.push({
          time,
          isAvailable: false,
          reason: "Đã qua giờ",
        });
        continue;
      }

      const conflict = await checkBookingConflict(photographerId, date, time, durationMinutes);
      if (conflict) {
        slots.push({
          time,
          isAvailable: false,
          reason: conflict.unavailableSlot
            ? (conflict.reason || "Lịch bận")
            : `Đã có hẹn (${conflict.busyFrom} - ${conflict.busyTo})`,
        });
      } else {
        slots.push({
          time,
          isAvailable: true,
        });
      }
    }

    return res.status(200).json({
      success: true,
      photographerId,
      date,
      durationMinutes,
      slots,
    });
  } catch (error) {
    console.error("Lỗi lấy danh sách khung giờ khả dụng:", error);
    return res.status(500).json({ success: false, message: "Không thể lấy khung giờ khả dụng." });
  }
};


// Khách hàng hủy đơn đặt lịch chụp (kèm lý do hủy)
exports.cancelBooking = async (req, res) => {
  try {
    // 1. Xác thực vai trò: Chỉ tài khoản khách hàng mới có quyền hủy đơn đặt lịch này
    if (req.auth?.role !== "client") {
      return res.status(403).json({
        success: false,
        message: "Chỉ tài khoản khách hàng mới có quyền hủy đơn đặt lịch này.",
      });
    }

    // 2. Validate req.params.bookingId: số nguyên dương hợp lệ
    const bookingIdParam = req.params.bookingId;
    if (!bookingIdParam || !/^\d+$/.test(bookingIdParam) || Number(bookingIdParam) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Mã đơn đặt lịch không hợp lệ.",
      });
    }
    const bookingId = Number(bookingIdParam);

    // 3. Validate reason từ req.body: chuỗi có độ dài sau khi trim từ 5 đến 500 ký tự
    const { reason } = req.body || {};
    const trimmedReason = typeof reason === "string" ? reason.trim() : "";
    if (trimmedReason.length < 5 || trimmedReason.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Lý do hủy là bắt buộc và phải có từ 5 đến 500 ký tự.",
      });
    }

    // 4. Kiểm tra quyền sở hữu và sự tồn tại
    const [rows] = await db.execute(
      "SELECT booking_id, booking_code, user_id, status, notes FROM bookings WHERE booking_id = ?",
      [bookingId],
    );

    if (!rows.length || rows[0].user_id !== Number(req.auth.userId)) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy đơn đặt lịch hoặc bạn không có quyền thao tác trên đơn này.",
      });
    }

    const booking = rows[0];

    // 5. Kiểm tra trạng thái đơn: chỉ cho phép hủy khi 'pending' hoặc 'confirmed'
    if (!["pending", "confirmed"].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Không thể hủy đơn đặt lịch ở trạng thái '${booking.status}'. Chỉ được hủy khi đơn ở trạng thái 'pending' hoặc 'confirmed'.`,
      });
    }

    // 6. Cơ chế zero-migration với trường notes: bảo lưu 100% thuộc tính hiện có
    let notesObj = {};
    if (typeof booking.notes === "object" && booking.notes !== null) {
      notesObj = { ...booking.notes };
    } else if (typeof booking.notes === "string" && booking.notes.trim() !== "") {
      try {
        const parsed = JSON.parse(booking.notes);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          notesObj = parsed;
        } else {
          notesObj = { note: booking.notes };
        }
      } catch {
        notesObj = { note: booking.notes };
      }
    }

    const cancelledAt = new Date().toISOString();
    const updatedNotesObj = {
      ...notesObj,
      cancellationReason: trimmedReason,
      cancelledAt,
      cancelledBy: "client",
    };
    const updatedNotesJson = JSON.stringify(updatedNotesObj);

    // 7. Thực hiện cập nhật Database
    const [updateResult] = await db.execute(
      "UPDATE bookings SET status = 'cancelled', notes = ? WHERE booking_id = ? AND user_id = ? AND status IN ('pending', 'confirmed')",
      [updatedNotesJson, bookingId, Number(req.auth.userId)],
    );

    if (updateResult.affectedRows === 0) {
      return res.status(400).json({
        success: false,
        message: "Không thể hủy đơn đặt lịch do trạng thái đơn đã thay đổi.",
      });
    }

    // Thông báo cho thợ ảnh nếu đơn có thợ
    try {
      const [[bPhotographer]] = await db.execute(
        `SELECT pp.user_id AS photoUserId
         FROM bookings b
         JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
         WHERE b.booking_id = ?`,
        [bookingId],
      );
      if (bPhotographer?.photoUserId) {
        const io = req.app.get("io");
        await notificationController.createAndEmitNotification({
          userId: bPhotographer.photoUserId,
          title: "Khách hàng đã hủy lịch chụp",
          message: `Lịch chụp mã ${booking.booking_code} đã bị khách hàng hủy. Lý do: ${trimmedReason}`,
          type: "booking_cancelled",
          referenceId: bookingId,
          io,
        });

        // Gửi email thông báo hủy lịch cho thợ ảnh
        try {
          const [[photoUser]] = await db.execute(
            "SELECT full_name, email FROM users WHERE user_id = ?",
            [bPhotographer.photoUserId]
          );
          if (photoUser?.email) {
            emailService.sendBookingCancelledEmail({
              recipientEmail: photoUser.email,
              recipientName: photoUser.full_name,
              bookingCode: booking.booking_code,
              reason: trimmedReason,
              cancelledBy: "client",
            }).catch(() => {});
          }
        } catch (mailErr) {}
      }
    } catch (notifErr) {
      console.error("Lỗi gửi thông báo hủy lịch:", notifErr);
    }

    // 8. Phản hồi HTTP 200
    return res.status(200).json({
      success: true,
      data: {
        bookingId: booking.booking_id,
        bookingCode: booking.booking_code,
        status: "cancelled",
        cancellationReason: trimmedReason,
        cancelledAt: cancelledAt,
      },
      message: "Đã hủy đơn đặt lịch thành công.",
    });
  } catch (error) {
    console.error("Lỗi khi hủy đơn đặt lịch:", error);
    return res.status(500).json({
      success: false,
      message: "Lỗi hệ thống, không thể hủy đơn đặt lịch lúc này.",
    });
  }
};

// Bàn giao link ảnh sản phẩm (Photographer hoàn tất buổi chụp)
exports.submitDeliverables = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const { rawPhotosLink, editedPhotosLink } = req.body;
    if (!rawPhotosLink?.trim() && !editedPhotosLink?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng cung cấp ít nhất một đường dẫn ảnh gốc hoặc ảnh chỉnh sửa.",
      });
    }

    const photographerId = await getPhotographerId(req.auth.userId);
    if (!photographerId) {
      return res.status(403).json({
        success: false,
        message: "Chỉ nhiếp ảnh gia được chỉ định mới có quyền bàn giao sản phẩm.",
      });
    }

    const [bookings] = await db.execute(
      "SELECT booking_id, status FROM bookings WHERE booking_id = ? AND photographer_id = ?",
      [bookingId, photographerId]
    );

    if (!bookings.length) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy buổi chụp thuộc quyền quản lý của bạn.",
      });
    }

    const currentBooking = bookings[0];
    if (["cancelled"].includes(currentBooking.status)) {
      return res.status(400).json({
        success: false,
        message: "Không thể bàn giao sản phẩm cho buổi chụp đã bị hủy.",
      });
    }

    // 1. Thêm bản ghi deliverables
    const [result] = await db.execute(
      `INSERT INTO booking_deliverables (booking_id, raw_photos_link, edited_photos_link)
       VALUES (?, ?, ?)`,
      [bookingId, rawPhotosLink?.trim() || null, editedPhotosLink?.trim() || null]
    );

    // 2. Chuyển trạng thái đơn sang completed
    await db.execute(
      "UPDATE bookings SET status = 'completed' WHERE booking_id = ?",
      [bookingId]
    );

    // Thông báo cho khách hàng
    try {
      const [[bRow]] = await db.execute(
        "SELECT user_id, booking_code FROM bookings WHERE booking_id = ?",
        [bookingId],
      );
      if (bRow?.user_id) {
        const io = req.app.get("io");
        await notificationController.createAndEmitNotification({
          userId: bRow.user_id,
          title: "Ảnh của bạn đã sẵn sàng!",
          message: `Nhiếp ảnh gia đã bàn giao link ảnh cho buổi chụp (${bRow.booking_code}). Hãy xem và tải ảnh nhé!`,
          type: "deliverables_ready",
          referenceId: bookingId,
          io,
        });
      }
    } catch (notifErr) {
      console.error("Lỗi gửi thông báo bàn giao ảnh:", notifErr);
    }

    return res.status(200).json({
      success: true,
      data: {
        deliverableId: result.insertId,
        bookingId,
        rawPhotosLink: rawPhotosLink?.trim() || null,
        editedPhotosLink: editedPhotosLink?.trim() || null,
        status: "completed",
      },
      message: "Bàn giao sản phẩm thành công! Buổi chụp đã chuyển sang trạng thái Hoàn thành.",
    });
  } catch (error) {
    console.error("Lỗi khi bàn giao sản phẩm:", error);
    return res.status(500).json({
      success: false,
      message: "Lỗi hệ thống khi bàn giao sản phẩm ảnh.",
    });
  }
};

// Xem link ảnh sản phẩm bàn giao (Dành cho Client và Photographer)
exports.getDeliverables = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const userId = Number(req.auth.userId);
    const role = req.auth.role;

    // Kiểm tra quyền truy cập (Client sở hữu đơn hoặc Photographer nhận đơn hoặc Admin)
    let isAllowed = false;
    if (role === "admin") {
      isAllowed = true;
    } else {
      const photographerId = await getPhotographerId(userId);
      const [bookings] = await db.execute(
        "SELECT booking_id FROM bookings WHERE booking_id = ? AND (user_id = ? OR photographer_id = ?)",
        [bookingId, userId, photographerId || -1]
      );
      if (bookings.length) isAllowed = true;
    }

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền truy cập sản phẩm bàn giao của buổi chụp này.",
      });
    }

    const [deliverables] = await db.execute(
      "SELECT deliverable_id, booking_id, raw_photos_link, edited_photos_link, delivered_at FROM booking_deliverables WHERE booking_id = ? ORDER BY deliverable_id DESC",
      [bookingId]
    );

    return res.status(200).json({
      success: true,
      data: deliverables,
    });
  } catch (error) {
    console.error("Lỗi khi lấy thông tin sản phẩm bàn giao:", error);
    return res.status(500).json({
      success: false,
      message: "Lỗi hệ thống khi tải sản phẩm bàn giao.",
    });
  }
};
