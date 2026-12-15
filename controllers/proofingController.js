const db = require("../config/db");
const path = require("path");
const notificationController = require("./notificationController");
const emailService = require("../services/emailService");

/**
 * Kiểm tra quyền truy cập và tải thông tin buổi chụp kèm khách hàng & nhiếp ảnh gia.
 */
async function loadAuthorizedBooking(bookingId, auth) {
  const [rows] = await db.execute(
    `SELECT
       b.booking_id AS bookingId,
       b.booking_code AS bookingCode,
       b.user_id AS clientId,
       b.photographer_id AS photographerId,
       b.status,
       b.booking_date AS bookingDate,
       pkg.package_name AS packageName,
       COALESCE(pkg.max_edited_photos, 0) AS maxEditedPhotos,
       cu.full_name AS clientName,
       cu.email AS clientEmail,
       pp.user_id AS photographerUserId,
       pu.full_name AS photographerName,
       pu.email AS photographerEmail
     FROM bookings b
     INNER JOIN packages pkg ON pkg.package_id = b.package_id
     INNER JOIN users cu ON cu.user_id = b.user_id
     LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
     LEFT JOIN users pu ON pu.user_id = pp.user_id
     WHERE b.booking_id = ?`,
    [bookingId],
  );

  if (!rows.length) {
    return { errorStatus: 404, errorMessage: "Không tìm thấy đơn đặt lịch." };
  }

  const booking = rows[0];
  const userId = Number(auth?.userId);
  const role = auth?.role;

  const isAdmin = role === "admin";
  const isClient = Number(booking.clientId) === userId;
  const isPhotographer = Number(booking.photographerUserId) === userId;

  if (!isAdmin && !isClient && !isPhotographer) {
    return { errorStatus: 403, errorMessage: "Bạn không có quyền truy cập album chọn ảnh của đơn này." };
  }

  return { booking, isAdmin, isClient, isPhotographer };
}

/**
 * Đảm bảo có bản ghi phiên chọn ảnh và lấy toàn bộ danh sách ảnh + thống kê.
 */
async function fetchProofingState(booking) {
  const [sessions] = await db.execute(
    `SELECT booking_id AS bookingId, status, max_select AS maxSelect,
            submitted_at AS submittedAt, client_summary_note AS clientSummaryNote
     FROM booking_proofing_sessions
     WHERE booking_id = ?`,
    [booking.bookingId],
  );

  const sessionRow = sessions[0] || null;
  const [photos] = await db.execute(
    `SELECT proof_id AS proofId, booking_id AS bookingId,
            photo_url AS photoUrl, photo_label AS photoLabel,
            is_selected AS isSelected, client_note AS clientNote,
            selected_at AS selectedAt, created_at AS createdAt
     FROM booking_proof_photos
     WHERE booking_id = ?
     ORDER BY proof_id ASC`,
    [booking.bookingId],
  );

  const normalizedPhotos = photos.map((p) => ({
    ...p,
    proofId: Number(p.proofId ?? p.proof_id),
    bookingId: Number(p.bookingId ?? p.booking_id),
    photoUrl: p.photoUrl ?? p.photo_url,
    photoLabel: p.photoLabel ?? p.photo_label ?? "",
    isSelected: Number(p.isSelected ?? p.is_selected) === 1,
    clientNote: p.clientNote ?? p.client_note ?? "",
    selectedAt: p.selectedAt ?? p.selected_at ?? null,
    createdAt: p.createdAt ?? p.created_at ?? null,
  }));

  const maxSelect = sessionRow && Number(sessionRow.maxSelect) > 0
    ? Number(sessionRow.maxSelect)
    : Number(booking.maxEditedPhotos) || 0;
  const selectedCount = normalizedPhotos.filter((p) => p.isSelected).length;
  const totalPhotos = normalizedPhotos.length;

  return {
    booking: {
      bookingId: Number(booking.bookingId),
      bookingCode: booking.bookingCode,
      status: booking.status,
      packageName: booking.packageName,
      maxEditedPhotos: Number(booking.maxEditedPhotos) || 0,
      clientName: booking.clientName,
      photographerName: booking.photographerName,
    },
    session: {
      status: sessionRow?.status || "open",
      maxSelect,
      submittedAt: sessionRow?.submittedAt || null,
      clientSummaryNote: sessionRow?.clientSummaryNote || "",
    },
    photos: normalizedPhotos,
    stats: {
      totalPhotos,
      selectedCount,
      remainingQuota: maxSelect > 0 ? Math.max(0, maxSelect - selectedCount) : null,
    },
  };
}

function isValidPhotoUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500) return false;
  return trimmed.startsWith("/images/") || /^https?:\/\/.+/i.test(trimmed);
}

function deriveLabel(url, explicitLabel, index) {
  if (explicitLabel && String(explicitLabel).trim()) {
    return String(explicitLabel).trim().slice(0, 120);
  }
  try {
    const clean = url.split("?")[0];
    const base = path.basename(clean);
    if (base && base.length <= 120) return base;
  } catch {
    // ignore
  }
  return `IMG_${String(index + 1).padStart(3, "0")}`;
}

function emitProofingSocket(req, booking, eventName, extraPayload = {}) {
  const io = req.app?.get?.("io");
  if (!io) return;
  const payload = {
    bookingId: Number(booking.bookingId),
    bookingCode: booking.bookingCode,
    ...extraPayload,
  };
  if (booking.clientId) io.to(`user_${booking.clientId}`).emit(eventName, payload);
  if (booking.photographerUserId) io.to(`user_${booking.photographerUserId}`).emit(eventName, payload);
  if (booking.photographerId) io.to(`photographer_${booking.photographerId}`).emit(eventName, payload);
  io.to(`booking_chat_${booking.bookingId}`).emit(eventName, payload);
}

// GET /api/bookings/:bookingId/proofing
exports.getBookingProofing = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const authResult = await loadAuthorizedBooking(bookingId, req.auth);
    if (authResult.errorStatus) {
      return res.status(authResult.errorStatus).json({ success: false, message: authResult.errorMessage });
    }

    const state = await fetchProofingState(authResult.booking);
    return res.json({
      success: true,
      data: {
        ...state,
        viewerRole: authResult.isPhotographer ? "photographer" : (authResult.isAdmin ? "admin" : "client"),
      },
    });
  } catch (error) {
    console.error("Lỗi khi tải album chọn ảnh:", error);
    return res.status(500).json({ success: false, message: "Không thể tải danh sách ảnh chọn lọc." });
  }
};

// POST /api/bookings/:bookingId/proofing/photos
exports.addProofingPhotos = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const authResult = await loadAuthorizedBooking(bookingId, req.auth);
    if (authResult.errorStatus) {
      return res.status(authResult.errorStatus).json({ success: false, message: authResult.errorMessage });
    }

    if (!authResult.isPhotographer && !authResult.isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Chỉ nhiếp ảnh gia nhận đơn mới có quyền tải ảnh demo lên cho khách chọn.",
      });
    }

    const { booking } = authResult;
    if (["cancelled", "rejected"].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: "Không thể tải ảnh demo cho đơn đặt lịch đã hủy hoặc bị từ chối.",
      });
    }

    const { photos, maxSelect } = req.body || {};
    if (!Array.isArray(photos) || photos.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn hoặc cung cấp ít nhất một bức ảnh demo.",
      });
    }
    if (photos.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Mỗi lần tải lên tối đa 100 ảnh.",
      });
    }

    const normalizedItems = [];
    for (let i = 0; i < photos.length; i += 1) {
      const item = photos[i];
      const url = typeof item === "string" ? item.trim() : String(item?.url || item?.photoUrl || "").trim();
      const label = typeof item === "string" ? "" : (item?.label || item?.photoLabel || item?.originalName || "");
      if (!isValidPhotoUrl(url)) {
        return res.status(400).json({
          success: false,
          message: `Đường dẫn ảnh ở vị trí thứ ${i + 1} không hợp lệ.`,
        });
      }
      normalizedItems.push({
        url,
        label: deriveLabel(url, label, i),
      });
    }

    const parsedMaxSelect = maxSelect !== undefined && maxSelect !== null && maxSelect !== ""
      ? Number(maxSelect)
      : Number(booking.maxEditedPhotos) || 0;

    if (!Number.isInteger(parsedMaxSelect) || parsedMaxSelect < 0) {
      return res.status(400).json({
        success: false,
        message: "Số lượng ảnh chỉnh sửa tối đa phải là số nguyên không âm.",
      });
    }

    // Khởi tạo hoặc cập nhật phiên proofing
    await db.execute(
      `INSERT INTO booking_proofing_sessions (booking_id, status, max_select)
       VALUES (?, 'open', ?)
       ON DUPLICATE KEY UPDATE
         max_select = COALESCE(NULLIF(VALUES(max_select), 0), max_select)`,
      [bookingId, parsedMaxSelect],
    );

    for (const item of normalizedItems) {
      await db.execute(
        `INSERT INTO booking_proof_photos (booking_id, photo_url, photo_label)
         VALUES (?, ?, ?)`,
        [bookingId, item.url, item.label],
      );
    }

    const updatedState = await fetchProofingState(booking);

    // Phát sự kiện socket & thông báo cho khách hàng
    emitProofingSocket(req, booking, "proofing_updated", {
      action: "photos_added",
      addedCount: normalizedItems.length,
    });

    try {
      if (booking.clientId) {
        const io = req.app?.get?.("io");
        await notificationController.createAndEmitNotification({
          userId: booking.clientId,
          title: "Ảnh demo đã sẵn sàng để bạn chọn sửa",
          message: `Nhiếp ảnh gia đã tải lên ${normalizedItems.length} ảnh demo cho buổi chụp (${booking.bookingCode}). Hãy vào thả tim chọn ảnh nhé!`,
          type: "deliverables_ready",
          referenceId: bookingId,
          io,
        });
      }
      if (booking.clientEmail) {
        emailService.sendProofingReadyEmail({
          clientEmail: booking.clientEmail,
          clientName: booking.clientName,
          photographerName: booking.photographerName,
          bookingCode: booking.bookingCode,
          photoCount: normalizedItems.length,
          maxSelect: updatedState.session.maxSelect,
        }).catch(() => {});
      }
    } catch (notifErr) {
      console.error("Lỗi gửi thông báo ảnh demo:", notifErr);
    }

    return res.status(201).json({
      success: true,
      message: `Đã thêm ${normalizedItems.length} ảnh demo vào thư viện chọn ảnh.`,
      data: updatedState,
    });
  } catch (error) {
    console.error("Lỗi khi thêm ảnh demo proofing:", error);
    return res.status(500).json({ success: false, message: "Không thể lưu danh sách ảnh demo." });
  }
};

// PATCH /api/bookings/:bookingId/proofing/settings
exports.updateProofingSettings = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const authResult = await loadAuthorizedBooking(bookingId, req.auth);
    if (authResult.errorStatus) {
      return res.status(authResult.errorStatus).json({ success: false, message: authResult.errorMessage });
    }

    if (!authResult.isPhotographer && !authResult.isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Chỉ nhiếp ảnh gia mới được thay đổi hạn mức chọn ảnh.",
      });
    }

    const maxSelect = Number(req.body?.maxSelect);
    if (!Number.isInteger(maxSelect) || maxSelect < 0 || maxSelect > 1000) {
      return res.status(400).json({
        success: false,
        message: "Hạn mức số ảnh chọn sửa phải nằm trong khoảng 0 đến 1000 (0 = không giới hạn).",
      });
    }

    await db.execute(
      `INSERT INTO booking_proofing_sessions (booking_id, status, max_select)
       VALUES (?, 'open', ?)
       ON DUPLICATE KEY UPDATE max_select = VALUES(max_select)`,
      [bookingId, maxSelect],
    );

    const updatedState = await fetchProofingState(authResult.booking);
    emitProofingSocket(req, authResult.booking, "proofing_updated", { action: "settings_updated" });

    return res.json({
      success: true,
      message: "Đã cập nhật hạn mức chọn ảnh thành công.",
      data: updatedState,
    });
  } catch (error) {
    console.error("Lỗi cập nhật cài đặt proofing:", error);
    return res.status(500).json({ success: false, message: "Không thể cập nhật cài đặt chọn ảnh." });
  }
};

// DELETE /api/bookings/:bookingId/proofing/photos/:proofId
exports.deleteProofingPhoto = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const proofId = Number(req.params.proofId);
    if (!Number.isInteger(bookingId) || bookingId <= 0 || !Number.isInteger(proofId) || proofId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn hoặc mã ảnh không hợp lệ." });
    }

    const authResult = await loadAuthorizedBooking(bookingId, req.auth);
    if (authResult.errorStatus) {
      return res.status(authResult.errorStatus).json({ success: false, message: authResult.errorMessage });
    }

    if (!authResult.isPhotographer && !authResult.isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Chỉ nhiếp ảnh gia mới có quyền xóa ảnh demo.",
      });
    }

    const [sessions] = await db.execute(
      "SELECT status FROM booking_proofing_sessions WHERE booking_id = ?",
      [bookingId],
    );
    if (sessions[0]?.status === "submitted") {
      return res.status(409).json({
        success: false,
        message: "Khách hàng đã chốt danh sách ảnh chọn. Vui lòng mở khóa phiên chọn ảnh trước khi xóa ảnh.",
      });
    }

    const [existing] = await db.execute(
      "SELECT proof_id FROM booking_proof_photos WHERE proof_id = ? AND booking_id = ?",
      [proofId, bookingId],
    );
    if (!existing.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy ảnh demo này." });
    }

    await db.execute(
      "DELETE FROM booking_proof_photos WHERE proof_id = ? AND booking_id = ?",
      [proofId, bookingId],
    );

    const updatedState = await fetchProofingState(authResult.booking);
    emitProofingSocket(req, authResult.booking, "proofing_updated", { action: "photo_deleted", proofId });

    return res.json({
      success: true,
      message: "Đã xóa ảnh demo khỏi thư viện.",
      data: updatedState,
    });
  } catch (error) {
    console.error("Lỗi khi xóa ảnh demo:", error);
    return res.status(500).json({ success: false, message: "Không thể xóa ảnh demo." });
  }
};

// PATCH /api/bookings/:bookingId/proofing/photos/:proofId
exports.toggleProofingPhoto = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const proofId = Number(req.params.proofId);
    if (!Number.isInteger(bookingId) || bookingId <= 0 || !Number.isInteger(proofId) || proofId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn hoặc mã ảnh không hợp lệ." });
    }

    const authResult = await loadAuthorizedBooking(bookingId, req.auth);
    if (authResult.errorStatus) {
      return res.status(authResult.errorStatus).json({ success: false, message: authResult.errorMessage });
    }

    if (!authResult.isClient) {
      return res.status(403).json({
        success: false,
        message: "Chỉ khách hàng đặt lịch mới có quyền thả tim chọn ảnh và ghi chú sửa ảnh.",
      });
    }

    const { booking } = authResult;
    const [sessions] = await db.execute(
      "SELECT status, max_select AS maxSelect FROM booking_proofing_sessions WHERE booking_id = ?",
      [bookingId],
    );
    if (sessions[0]?.status === "submitted") {
      return res.status(409).json({
        success: false,
        message: "Danh sách ảnh chọn đã được chốt. Vui lòng nhắn tin cho nhiếp ảnh gia nếu bạn cần mở khóa chọn lại.",
      });
    }

    const [photos] = await db.execute(
      "SELECT proof_id, is_selected, client_note FROM booking_proof_photos WHERE proof_id = ? AND booking_id = ?",
      [proofId, bookingId],
    );
    if (!photos.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy ảnh trong buổi chụp này." });
    }

    const currentPhoto = photos[0];
    const currentlySelected = Number(currentPhoto.is_selected) === 1;
    const hasIsSelected = req.body?.isSelected !== undefined;
    const nextSelected = hasIsSelected ? Boolean(req.body.isSelected) : currentlySelected;

    const hasNote = req.body?.clientNote !== undefined;
    const nextNote = hasNote
      ? String(req.body.clientNote ?? "").trim().slice(0, 500)
      : (currentPhoto.client_note || "");

    const maxSelect = sessions[0] && Number(sessions[0].maxSelect) > 0
      ? Number(sessions[0].maxSelect)
      : Number(booking.maxEditedPhotos) || 0;

    // Kiểm tra hạn mức chọn ảnh nếu khách chuyển từ chưa chọn -> chọn
    if (!currentlySelected && nextSelected && maxSelect > 0) {
      const [[countRow]] = await db.execute(
        "SELECT COUNT(*) AS selectedCount FROM booking_proof_photos WHERE booking_id = ? AND is_selected = 1",
        [bookingId],
      );
      const currentSelectedCount = Number(countRow?.selectedCount) || 0;
      if (currentSelectedCount >= maxSelect) {
        return res.status(400).json({
          success: false,
          message: `Bạn đã chọn đủ tối đa ${maxSelect} ảnh chỉnh sửa theo gói chụp. Hãy bỏ chọn một ảnh khác hoặc liên hệ nhiếp ảnh gia để mở rộng hạn mức!`,
        });
      }
    }

    const selectedAt = nextSelected
      ? (currentlySelected ? undefined : new Date())
      : null;

    if (selectedAt === undefined) {
      await db.execute(
        "UPDATE booking_proof_photos SET is_selected = ?, client_note = ? WHERE proof_id = ? AND booking_id = ?",
        [nextSelected ? 1 : 0, nextNote || null, proofId, bookingId],
      );
    } else {
      await db.execute(
        "UPDATE booking_proof_photos SET is_selected = ?, client_note = ?, selected_at = ? WHERE proof_id = ? AND booking_id = ?",
        [nextSelected ? 1 : 0, nextNote || null, selectedAt, proofId, bookingId],
      );
    }

    const updatedState = await fetchProofingState(booking);
    emitProofingSocket(req, booking, "proofing_updated", {
      action: "photo_toggled",
      proofId,
      isSelected: nextSelected,
    });

    return res.json({
      success: true,
      message: nextSelected ? "Đã lưu lựa chọn & ghi chú ảnh." : "Đã cập nhật trạng thái ảnh.",
      data: updatedState,
    });
  } catch (error) {
    console.error("Lỗi khi cập nhật lựa chọn ảnh:", error);
    return res.status(500).json({ success: false, message: "Không thể lưu lựa chọn ảnh." });
  }
};

// POST /api/bookings/:bookingId/proofing/submit
exports.submitProofingSelection = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const authResult = await loadAuthorizedBooking(bookingId, req.auth);
    if (authResult.errorStatus) {
      return res.status(authResult.errorStatus).json({ success: false, message: authResult.errorMessage });
    }

    if (!authResult.isClient) {
      return res.status(403).json({
        success: false,
        message: "Chỉ khách hàng đặt lịch mới có quyền chốt danh sách chọn ảnh.",
      });
    }

    const { booking } = authResult;
    const [sessions] = await db.execute(
      "SELECT status, max_select AS maxSelect FROM booking_proofing_sessions WHERE booking_id = ?",
      [bookingId],
    );
    if (sessions[0]?.status === "submitted") {
      return res.status(409).json({
        success: false,
        message: "Danh sách ảnh chọn của buổi chụp này đã được chốt trước đó.",
      });
    }

    const [selectedPhotos] = await db.execute(
      "SELECT proof_id, photo_label FROM booking_proof_photos WHERE booking_id = ? AND is_selected = 1 ORDER BY proof_id ASC",
      [bookingId],
    );

    if (!selectedPhotos.length) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng thả tim chọn ít nhất 1 bức ảnh trước khi chốt danh sách gửi thợ!",
      });
    }

    const summaryNote = req.body?.summaryNote ? String(req.body.summaryNote).trim().slice(0, 500) : null;
    const defaultMax = sessions[0] && Number(sessions[0].maxSelect) > 0
      ? Number(sessions[0].maxSelect)
      : Number(booking.maxEditedPhotos) || 0;

    await db.execute(
      `INSERT INTO booking_proofing_sessions (booking_id, status, max_select, submitted_at, client_summary_note)
       VALUES (?, 'submitted', ?, NOW(), ?)
       ON DUPLICATE KEY UPDATE
         status = 'submitted',
         submitted_at = NOW(),
         client_summary_note = COALESCE(VALUES(client_summary_note), client_summary_note)`,
      [bookingId, defaultMax, summaryNote],
    );

    const updatedState = await fetchProofingState(booking);

    emitProofingSocket(req, booking, "proofing_submitted", {
      selectedCount: selectedPhotos.length,
    });

    try {
      if (booking.photographerUserId) {
        const io = req.app?.get?.("io");
        await notificationController.createAndEmitNotification({
          userId: booking.photographerUserId,
          title: "Khách đã chốt danh sách ảnh sửa",
          message: `${booking.clientName || "Khách hàng"} đã chốt ${selectedPhotos.length} ảnh cần chỉnh sửa cho đơn (${booking.bookingCode}). Hãy vào xem chi tiết và tiến hành hậu kỳ nhé!`,
          type: "system",
          referenceId: bookingId,
          io,
        });
      }
      if (booking.photographerEmail) {
        emailService.sendProofingSubmittedEmail({
          photographerEmail: booking.photographerEmail,
          photographerName: booking.photographerName,
          clientName: booking.clientName,
          bookingCode: booking.bookingCode,
          selectedCount: selectedPhotos.length,
          selectedLabels: selectedPhotos.map((p) => p.photo_label || `#${p.proof_id}`),
          summaryNote,
        }).catch(() => {});
      }
    } catch (notifErr) {
      console.error("Lỗi gửi thông báo chốt ảnh:", notifErr);
    }

    return res.json({
      success: true,
      message: `Đã chốt thành công ${selectedPhotos.length} ảnh gửi tới nhiếp ảnh gia!`,
      data: updatedState,
    });
  } catch (error) {
    console.error("Lỗi khi chốt danh sách chọn ảnh:", error);
    return res.status(500).json({ success: false, message: "Không thể chốt danh sách ảnh chọn." });
  }
};

// POST /api/bookings/:bookingId/proofing/reopen
exports.reopenProofingSession = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const authResult = await loadAuthorizedBooking(bookingId, req.auth);
    if (authResult.errorStatus) {
      return res.status(authResult.errorStatus).json({ success: false, message: authResult.errorMessage });
    }

    if (!authResult.isPhotographer && !authResult.isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Chỉ nhiếp ảnh gia mới có quyền mở khóa lại phiên chọn ảnh.",
      });
    }

    await db.execute(
      `UPDATE booking_proofing_sessions
       SET status = 'open', submitted_at = NULL
       WHERE booking_id = ?`,
      [bookingId],
    );

    const updatedState = await fetchProofingState(authResult.booking);
    emitProofingSocket(req, authResult.booking, "proofing_updated", { action: "reopened" });

    try {
      if (authResult.booking.clientId) {
        const io = req.app?.get?.("io");
        await notificationController.createAndEmitNotification({
          userId: authResult.booking.clientId,
          title: "Nhiếp ảnh gia đã mở khóa chọn lại ảnh",
          message: `Bạn có thể thay đổi lựa chọn ảnh hoặc ghi chú chỉnh sửa cho buổi chụp (${authResult.booking.bookingCode}).`,
          type: "system",
          referenceId: bookingId,
          io,
        });
      }
    } catch (notifErr) {
      console.error("Lỗi gửi thông báo mở khóa proofing:", notifErr);
    }

    return res.json({
      success: true,
      message: "Đã mở khóa phiên chọn ảnh để khách hàng có thể chỉnh sửa lại.",
      data: updatedState,
    });
  } catch (error) {
    console.error("Lỗi khi mở khóa phiên chọn ảnh:", error);
    return res.status(500).json({ success: false, message: "Không thể mở khóa phiên chọn ảnh." });
  }
};
