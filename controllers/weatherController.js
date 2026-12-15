const db = require("../config/db");
const bookingController = require("./bookingController");
const notificationController = require("./notificationController");
const weatherService = require("../services/weatherService");
const emailService = require("../services/emailService");

function parseBookingDetails(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : { note: String(value) };
  } catch {
    return { note: String(value) };
  }
}

function normalizeTimeHhMm(value) {
  const clean = String(value || "").trim();
  const match = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function todayIsoLocal() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function loadAuthorizedBooking(bookingId, auth) {
  const [rows] = await db.execute(
    `SELECT
       b.booking_id AS bookingId,
       b.booking_code AS bookingCode,
       b.user_id AS clientId,
       b.photographer_id AS photographerId,
       b.package_id AS packageId,
       b.booking_date AS bookingDate,
       b.start_time AS startTime,
       b.location,
       b.notes,
       b.status,
       pkg.package_name AS packageName,
       COALESCE(pkg.duration_minutes, 90) AS durationMinutes,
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
    return {
      errorStatus: 403,
      errorMessage: "Bạn không có quyền xem hoặc thao tác lịch chụp này.",
    };
  }

  return { booking, isAdmin, isClient, isPhotographer };
}

function emitRescheduleSocket(req, booking, payload = {}) {
  const io = req.app?.get?.("io");
  if (!io) return;
  const eventData = {
    bookingId: Number(booking.bookingId),
    bookingCode: booking.bookingCode,
    ...payload,
  };
  if (booking.clientId) io.to(`user_${booking.clientId}`).emit("reschedule_updated", eventData);
  if (booking.photographerUserId) io.to(`user_${booking.photographerUserId}`).emit("reschedule_updated", eventData);
  if (booking.photographerId) io.to(`photographer_${booking.photographerId}`).emit("reschedule_updated", eventData);
}

/**
 * GET /api/bookings/weather-preview?date=YYYY-MM-DD&time=HH:mm&location=...&packageId=...&photographerId=...&demoRain=1
 * Dự báo thời tiết + Giờ Vàng ngay trên trang Đặt lịch trước khi gửi đơn.
 */
exports.getWeatherPreview = async (req, res) => {
  try {
    const rawDate = String(req.query.date || "").trim().slice(0, 10);
    const date = rawDate || todayIsoLocal();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: "Ngày dự kiến phải có định dạng YYYY-MM-DD." });
    }

    const time = normalizeTimeHhMm(req.query.time || "09:00") || "09:00";
    const location = String(req.query.location || "").trim();
    const photographerId = Number(req.query.photographerId || 0) || null;
    const demoRain = ["1", "true"].includes(String(req.query.demoRain || "").toLowerCase());
    const packageId = Number(req.query.packageId || 0) || null;

    let durationMinutes = 90;
    let packageName = "";
    if (packageId) {
      try {
        const [pkgs] = await db.execute(
          "SELECT package_name, duration_minutes FROM packages WHERE package_id = ?",
          [packageId],
        );
        if (pkgs.length) {
          packageName = pkgs[0].package_name || "";
          durationMinutes = Number(pkgs[0].duration_minutes) || 90;
        }
      } catch {
        // Ignore if mock DB omits packages
      }
    }

    const shootType = weatherService.detectOutdoorShoot({ location, packageName });
    const [assessment, outlook] = await Promise.all([
      weatherService.getWeatherAssessment({
        date,
        time,
        location,
        durationMinutes,
        isOutdoor: shootType.isOutdoor,
        demoScenario: demoRain ? "storm" : null,
      }),
      weatherService.getMultiDayOutlook({ location, startDate: date, days: 4 }),
    ]);

    let quickSuggestions = [];
    if (assessment.shouldReschedule || assessment.riskLevel !== "low") {
      const smart = await weatherService.findSmartRescheduleSlots({
        photographerId,
        currentDate: date,
        currentTime: time,
        durationMinutes,
        location,
        isOutdoor: shootType.isOutdoor,
        demoScenario: demoRain ? "storm" : null,
        conflictChecker: photographerId ? bookingController.checkBookingConflict : null,
        maxSuggestions: 3,
        scanDays: 7,
      });
      quickSuggestions = smart.suggestions || [];
    }

    return res.json({
      success: true,
      data: {
        date,
        time,
        shootType,
        ...assessment,
        outlook: outlook.days,
        quickSuggestions,
      },
    });
  } catch (error) {
    console.error("Lỗi xem trước thời tiết đặt lịch:", error);
    return res.status(500).json({ success: false, message: "Không thể lấy dự báo thời tiết lúc này." });
  }
};

/**
 * GET /api/bookings/weather-alerts
 * Quét nhanh tình hình thời tiết của các buổi chụp sắp tới & các đề xuất dời lịch đang chờ duyệt
 * cho cả trang Lịch chụp của thợ và trang Lịch của tôi.
 */
exports.getBatchWeatherAlerts = async (req, res) => {
  try {
    const userId = Number(req.auth.userId);
    const role = req.auth.role;
    const perspective = String(req.query.perspective || "").trim();

    let scopeWhere = "b.user_id = ?";
    let scopeParam = userId;
    let preferredLocation = "TP. Hồ Chí Minh";

    if (role === "photographer" && perspective !== "client") {
      const [profiles] = await db.execute(
        "SELECT photographer_id AS id, location FROM photographer_profiles WHERE user_id = ?",
        [userId],
      );
      if (profiles[0]?.id) {
        scopeWhere = "b.photographer_id = ?";
        scopeParam = Number(profiles[0].id);
        if (profiles[0].location) preferredLocation = profiles[0].location;
      }
    }

    const [bookingRows] = await db.execute(
      `SELECT
         b.booking_id AS bookingId,
         b.booking_code AS bookingCode,
         b.booking_date AS bookingDate,
         b.start_time AS startTime,
         b.location,
         b.notes,
         b.status,
         pkg.package_name AS packageName,
         COALESCE(pkg.duration_minutes, 90) AS durationMinutes
       FROM bookings b
       INNER JOIN packages pkg ON pkg.package_id = b.package_id
       WHERE ${scopeWhere}
         AND b.status IN ('pending', 'confirmed', 'in_progress')
       ORDER BY b.booking_date ASC
       LIMIT 20`,
      [scopeParam],
    );

    let pendingRows = [];
    try {
      const [rows] = await db.execute(
        `SELECT
           r.reschedule_id AS rescheduleId,
           r.booking_id AS bookingId,
           r.requested_by_user_id AS requestedByUserId,
           r.requested_by_role AS requestedByRole,
           r.old_date AS oldDate,
           r.old_time AS oldTime,
           r.proposed_date AS proposedDate,
           r.proposed_time AS proposedTime,
           r.weather_reason AS weatherReason,
           r.suitability_score AS suitabilityScore,
           r.status,
           r.created_at AS createdAt,
           u.full_name AS requesterName
         FROM booking_reschedule_requests r
         INNER JOIN bookings b ON b.booking_id = r.booking_id
         INNER JOIN users u ON u.user_id = r.requested_by_user_id
         WHERE ${scopeWhere} AND r.status = 'pending'
         ORDER BY r.reschedule_id DESC`,
        [scopeParam],
      );
      pendingRows = rows;
    } catch {
      pendingRows = [];
    }

    const pendingReschedulesByBookingId = {};
    for (const r of pendingRows) {
      const bid = Number(r.bookingId);
      if (!pendingReschedulesByBookingId[bid]) {
        pendingReschedulesByBookingId[bid] = {
          rescheduleId: Number(r.rescheduleId),
          bookingId: bid,
          requestedByUserId: Number(r.requestedByUserId),
          requestedByRole: r.requestedByRole,
          requesterName: r.requesterName,
          isMyRequest: Number(r.requestedByUserId) === userId,
          oldDate: String(r.oldDate).slice(0, 10),
          oldTime: String(r.oldTime).slice(0, 5),
          proposedDate: String(r.proposedDate).slice(0, 10),
          proposedTime: String(r.proposedTime).slice(0, 5),
          weatherReason: r.weatherReason || "",
          suitabilityScore: r.suitabilityScore ? Number(r.suitabilityScore) : null,
          status: r.status,
          createdAt: r.createdAt,
        };
      }
    }

    const alertsByBookingId = {};
    const todayIso = todayIsoLocal();

    await Promise.all(
      bookingRows.map(async (row) => {
        const dateIso = String(row.bookingDate).slice(0, 10);
        if (dateIso < todayIso) return;
        const details = parseBookingDetails(row.notes);
        const shootType = weatherService.detectOutdoorShoot({
          location: row.location,
          notes: details.note,
          packageName: row.packageName,
          title: details.title,
          description: details.description,
        });
        const time = normalizeTimeHhMm(row.startTime) || "09:00";
        const assessment = await weatherService.getWeatherAssessment({
          date: dateIso,
          time,
          location: row.location,
          durationMinutes: Number(row.durationMinutes) || 90,
          isOutdoor: shootType.isOutdoor,
        });
        alertsByBookingId[Number(row.bookingId)] = {
          bookingId: Number(row.bookingId),
          bookingCode: row.bookingCode,
          bookingDate: dateIso,
          startTime: time,
          location: row.location,
          status: row.status,
          shootType,
          locationResolved: assessment.locationResolved,
          temperature: assessment.weather.temperature,
          rainProbability: assessment.weather.rainProbability,
          conditionLabel: assessment.weather.conditionLabel,
          conditionIcon: assessment.weather.conditionIcon,
          source: assessment.weather.source,
          weatherScore: assessment.weatherScore,
          riskLevel: assessment.riskLevel,
          riskLabel: assessment.riskLabel,
          shouldReschedule: assessment.shouldReschedule,
          isGoldenHour: assessment.isGoldenHour,
        };
      }),
    );

    const outlookLocation = bookingRows[0]?.location || preferredLocation;
    const defaultOutlook = await weatherService.getMultiDayOutlook({
      location: outlookLocation,
      startDate: todayIso,
      days: 4,
    });

    return res.json({
      success: true,
      data: {
        alertsByBookingId,
        pendingReschedulesByBookingId,
        defaultOutlook,
      },
    });
  } catch (error) {
    console.error("Lỗi khi tải cảnh báo thời tiết & dời lịch:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể tải cảnh báo thời tiết lúc này.",
    });
  }
};

/**
 * GET /api/bookings/:bookingId/weather-reschedule?demoRain=1
 * Phân tích thời tiết chi tiết, chấm điểm đa nhân tố & chạy thuật toán đề xuất 5 khung giờ nắng đẹp thợ rảnh.
 */
exports.getBookingWeatherAndReschedule = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const authResult = await loadAuthorizedBooking(bookingId, req.auth);
    if (authResult.errorStatus) {
      return res.status(authResult.errorStatus).json({ success: false, message: authResult.errorMessage });
    }

    const { booking, isClient, isPhotographer, isAdmin } = authResult;
    const details = parseBookingDetails(booking.notes);
    const shootType = weatherService.detectOutdoorShoot({
      location: booking.location,
      notes: details.note,
      packageName: booking.packageName,
      title: details.title,
      description: details.description,
    });

    const demoRain = ["1", "true"].includes(String(req.query.demoRain || "").toLowerCase());
    const dateIso = String(booking.bookingDate).slice(0, 10);
    const timeHhMm = normalizeTimeHhMm(booking.startTime) || "09:00";

    const analysis = await weatherService.findSmartRescheduleSlots({
      photographerId: booking.photographerId ? Number(booking.photographerId) : null,
      excludeBookingId: bookingId,
      currentDate: dateIso,
      currentTime: timeHhMm,
      durationMinutes: Number(booking.durationMinutes) || 90,
      location: booking.location,
      isOutdoor: shootType.isOutdoor,
      demoScenario: demoRain ? "storm" : null,
      conflictChecker: booking.photographerId ? bookingController.checkBookingConflict : null,
      maxSuggestions: 5,
      scanDays: 14,
    });

    let historyRows = [];
    try {
      const [rows] = await db.execute(
        `SELECT
           r.reschedule_id AS rescheduleId,
           r.booking_id AS bookingId,
           r.requested_by_user_id AS requestedByUserId,
           r.requested_by_role AS requestedByRole,
           r.old_date AS oldDate,
           r.old_time AS oldTime,
           r.proposed_date AS proposedDate,
           r.proposed_time AS proposedTime,
           r.weather_reason AS weatherReason,
           r.suitability_score AS suitabilityScore,
           r.status,
           r.responded_at AS respondedAt,
           r.created_at AS createdAt,
           u.full_name AS requesterName
         FROM booking_reschedule_requests r
         INNER JOIN users u ON u.user_id = r.requested_by_user_id
         WHERE r.booking_id = ?
         ORDER BY r.reschedule_id DESC
         LIMIT 10`,
        [bookingId],
      );
      historyRows = rows;
    } catch {
      historyRows = [];
    }

    const userId = Number(req.auth.userId);
    const history = historyRows.map((r) => ({
      rescheduleId: Number(r.rescheduleId),
      bookingId: Number(r.bookingId),
      requestedByUserId: Number(r.requestedByUserId),
      requestedByRole: r.requestedByRole,
      requesterName: r.requesterName,
      isMyRequest: Number(r.requestedByUserId) === userId,
      oldDate: String(r.oldDate).slice(0, 10),
      oldTime: String(r.oldTime).slice(0, 5),
      proposedDate: String(r.proposedDate).slice(0, 10),
      proposedTime: String(r.proposedTime).slice(0, 5),
      weatherReason: r.weatherReason || "",
      suitabilityScore: r.suitabilityScore ? Number(r.suitabilityScore) : null,
      status: r.status,
      respondedAt: r.respondedAt || null,
      createdAt: r.createdAt || null,
    }));

    const pendingRequest = history.find((r) => r.status === "pending") || null;

    return res.json({
      success: true,
      data: {
        booking: {
          bookingId: Number(booking.bookingId),
          bookingCode: booking.bookingCode,
          bookingDate: dateIso,
          startTime: timeHhMm,
          location: booking.location,
          status: booking.status,
          packageName: booking.packageName,
          durationMinutes: Number(booking.durationMinutes) || 90,
          clientName: booking.clientName,
          photographerName: booking.photographerName,
        },
        viewerRole: isPhotographer ? "photographer" : (isAdmin ? "admin" : "client"),
        isClient,
        isPhotographer,
        shootType,
        demoRain,
        ...analysis,
        pendingRequest,
        history,
      },
    });
  } catch (error) {
    console.error("Lỗi phân tích thời tiết & đề xuất dời lịch:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể phân tích thời tiết và gợi ý lịch lúc này.",
    });
  }
};

/**
 * POST /api/bookings/:bookingId/reschedule-requests
 * Khách hàng hoặc nhiếp ảnh gia gửi đề xuất dời lịch sang khung giờ nắng rảnh tối ưu.
 */
exports.proposeBookingReschedule = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const authResult = await loadAuthorizedBooking(bookingId, req.auth);
    if (authResult.errorStatus) {
      return res.status(authResult.errorStatus).json({ success: false, message: authResult.errorMessage });
    }

    const { booking, isPhotographer, isAdmin } = authResult;
    if (!["pending", "confirmed"].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: "Chỉ có thể đề xuất dời lịch cho đơn đang chờ xác nhận hoặc đã xác nhận.",
      });
    }

    const proposedDate = String(req.body?.proposedDate || "").trim().slice(0, 10);
    const proposedTime = normalizeTimeHhMm(req.body?.proposedTime);
    const weatherReason = String(req.body?.reason || req.body?.weatherReason || "").trim().slice(0, 500)
      || "Đề xuất chuyển sang ngày/giờ thời tiết thuận lợi hơn";

    if (!/^\d{4}-\d{2}-\d{2}$/.test(proposedDate) || !proposedTime) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn ngày (YYYY-MM-DD) và giờ chụp (HH:MM) hợp lệ.",
      });
    }

    if (proposedDate < todayIsoLocal()) {
      return res.status(400).json({
        success: false,
        message: "Không thể đề xuất dời lịch về ngày trong quá khứ.",
      });
    }

    const oldDate = String(booking.bookingDate).slice(0, 10);
    const oldTime = normalizeTimeHhMm(booking.startTime) || "09:00";
    if (proposedDate === oldDate && proposedTime === oldTime) {
      return res.status(400).json({
        success: false,
        message: "Thời gian dời lịch mới phải khác với lịch chụp hiện tại.",
      });
    }

    if (booking.photographerId) {
      const conflict = await bookingController.checkBookingConflict(
        Number(booking.photographerId),
        proposedDate,
        proposedTime,
        Number(booking.durationMinutes) || 90,
        bookingId,
      );
      if (conflict) {
        return res.status(409).json({
          success: false,
          message: conflict.unavailableSlot
            ? `Nhiếp ảnh gia có lịch bận vào thời gian này (${conflict.reason || "Lịch bận"}).`
            : `Khung giờ ${proposedTime} ngày ${proposedDate} đã có buổi chụp khác (${conflict.busyFrom} - ${conflict.busyTo}).`,
          conflict,
        });
      }
    }

    const details = parseBookingDetails(booking.notes);
    const shootType = weatherService.detectOutdoorShoot({
      location: booking.location,
      notes: details.note,
      packageName: booking.packageName,
      title: details.title,
      description: details.description,
    });
    const weatherEval = await weatherService.getWeatherAssessment({
      date: proposedDate,
      time: proposedTime,
      location: booking.location,
      durationMinutes: Number(booking.durationMinutes) || 90,
      isOutdoor: shootType.isOutdoor,
    });
    const suitabilityScore = Number(req.body?.suitabilityScore) || weatherEval.weatherScore;

    // Hủy đề xuất pending cũ (nếu có) trước khi tạo đề xuất mới nhất
    await db.execute(
      `UPDATE booking_reschedule_requests
       SET status = 'cancelled', responded_at = NOW()
       WHERE booking_id = ? AND status = 'pending'`,
      [bookingId],
    );

    const requesterRole = isPhotographer ? "photographer" : (isAdmin ? "admin" : "client");
    const [insertRes] = await db.execute(
      `INSERT INTO booking_reschedule_requests
       (booking_id, requested_by_user_id, requested_by_role, old_date, old_time, proposed_date, proposed_time, weather_reason, suitability_score, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        bookingId,
        Number(req.auth.userId),
        requesterRole,
        oldDate,
        `${oldTime}:00`,
        proposedDate,
        `${proposedTime}:00`,
        weatherReason,
        Math.max(0, Math.min(100, Math.round(suitabilityScore))),
      ],
    );

    const rescheduleId = insertRes.insertId;
    emitRescheduleSocket(req, booking, {
      action: "proposed",
      rescheduleId,
      proposedDate,
      proposedTime,
    });

    const io = req.app?.get?.("io");
    const recipientUserId = isPhotographer ? booking.clientId : booking.photographerUserId;
    const recipientEmail = isPhotographer ? booking.clientEmail : booking.photographerEmail;
    const recipientName = isPhotographer ? booking.clientName : booking.photographerName;
    const proposerName = isPhotographer
      ? (booking.photographerName || "Nhiếp ảnh gia")
      : (booking.clientName || "Khách hàng");

    try {
      if (recipientUserId) {
        await notificationController.createAndEmitNotification({
          userId: recipientUserId,
          title: `🔄 Đề xuất dời lịch do thời tiết (#${booking.bookingCode})`,
          message: `${proposerName} đề xuất dời lịch sang ${proposedDate} lúc ${proposedTime} (${weatherReason}). Hãy vào xác nhận ngay nhé!`,
          type: "system",
          referenceId: bookingId,
          io,
        });
      }
      if (recipientEmail) {
        emailService.sendRescheduleProposedEmail({
          recipientEmail,
          recipientName,
          proposerName,
          bookingCode: booking.bookingCode,
          oldDate,
          oldTime,
          proposedDate,
          proposedTime,
          weatherReason,
          suitabilityScore,
        }).catch(() => {});
      }
    } catch (notifErr) {
      console.error("Lỗi gửi thông báo đề xuất dời lịch:", notifErr);
    }

    return res.status(201).json({
      success: true,
      message: `Đã gửi đề xuất dời lịch sang ${proposedDate} lúc ${proposedTime}!`,
      data: {
        rescheduleId,
        bookingId,
        oldDate,
        oldTime,
        proposedDate,
        proposedTime,
        weatherReason,
        suitabilityScore,
        status: "pending",
      },
    });
  } catch (error) {
    console.error("Lỗi tạo đề xuất dời lịch:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể gửi đề xuất dời lịch lúc này.",
    });
  }
};

/**
 * PATCH /api/bookings/:bookingId/reschedule-requests/:rescheduleId/respond
 * Phản hồi đề xuất dời lịch: 'accept' | 'decline' | 'cancel'
 */
exports.respondBookingReschedule = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const rescheduleId = Number(req.params.rescheduleId);
    const action = String(req.body?.action || "").trim().toLowerCase();

    if (!Number.isInteger(bookingId) || bookingId <= 0 || !Number.isInteger(rescheduleId) || rescheduleId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn hoặc mã đề xuất không hợp lệ." });
    }
    if (!["accept", "decline", "cancel"].includes(action)) {
      return res.status(400).json({ success: false, message: "Hành động phản hồi không hợp lệ (accept, decline hoặc cancel)." });
    }

    const authResult = await loadAuthorizedBooking(bookingId, req.auth);
    if (authResult.errorStatus) {
      return res.status(authResult.errorStatus).json({ success: false, message: authResult.errorMessage });
    }

    const { booking, isPhotographer, isAdmin } = authResult;
    const [reqRows] = await db.execute(
      `SELECT reschedule_id AS rescheduleId, booking_id AS bookingId,
              requested_by_user_id AS requestedByUserId,
              requested_by_role AS requestedByRole,
              old_date AS oldDate, old_time AS oldTime,
              proposed_date AS proposedDate, proposed_time AS proposedTime,
              status
       FROM booking_reschedule_requests
       WHERE reschedule_id = ? AND booking_id = ?`,
      [rescheduleId, bookingId],
    );
    if (!reqRows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy đề xuất dời lịch này." });
    }

    const requestRow = reqRows[0];
    if (requestRow.status !== "pending") {
      return res.status(409).json({
        success: false,
        message: "Đề xuất dời lịch này đã được xử lý trước đó.",
      });
    }

    const currentUserId = Number(req.auth.userId);
    const isRequester = Number(requestRow.requestedByUserId) === currentUserId;

    if (action === "cancel") {
      if (!isRequester && !isAdmin) {
        return res.status(403).json({ success: false, message: "Chỉ người gửi đề xuất mới có thể hủy đề xuất này." });
      }
      await db.execute(
        "UPDATE booking_reschedule_requests SET status = 'cancelled', responded_at = NOW() WHERE reschedule_id = ?",
        [rescheduleId],
      );
      emitRescheduleSocket(req, booking, { action: "cancelled", rescheduleId });
      return res.json({ success: true, message: "Đã thu hồi đề xuất dời lịch." });
    }

    if (isRequester && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Bạn không thể tự duyệt đề xuất của chính mình. Hãy chờ đối phương xác nhận!",
      });
    }

    const proposedDate = String(requestRow.proposedDate).slice(0, 10);
    const proposedTime = normalizeTimeHhMm(requestRow.proposedTime) || "09:00";

    if (action === "accept") {
      if (!["pending", "confirmed"].includes(booking.status)) {
        return res.status(409).json({
          success: false,
          message: "Không thể dời lịch vì đơn đã bị hủy hoặc hoàn tất.",
        });
      }

      if (booking.photographerId) {
        const conflict = await bookingController.checkBookingConflict(
          Number(booking.photographerId),
          proposedDate,
          proposedTime,
          Number(booking.durationMinutes) || 90,
          bookingId,
        );
        if (conflict) {
          return res.status(409).json({
            success: false,
            message: `Rất tiếc, khung giờ ${proposedTime} ngày ${proposedDate} vừa bị đặt trùng lịch. Hãy chọn gợi ý khác!`,
            conflict,
          });
        }
      }

      await db.execute(
        "UPDATE bookings SET booking_date = ?, start_time = ? WHERE booking_id = ?",
        [proposedDate, `${proposedTime}:00`, bookingId],
      );
      await db.execute(
        "UPDATE booking_reschedule_requests SET status = 'accepted', responded_at = NOW() WHERE reschedule_id = ?",
        [rescheduleId],
      );
    } else {
      await db.execute(
        "UPDATE booking_reschedule_requests SET status = 'declined', responded_at = NOW() WHERE reschedule_id = ?",
        [rescheduleId],
      );
    }

    emitRescheduleSocket(req, booking, {
      action: action === "accept" ? "accepted" : "declined",
      rescheduleId,
      proposedDate,
      proposedTime,
    });

    const io = req.app?.get?.("io");
    const targetUserId = Number(requestRow.requestedByUserId);
    const responderName = isPhotographer
      ? (booking.photographerName || "Nhiếp ảnh gia")
      : (booking.clientName || "Khách hàng");
    const targetEmail = Number(booking.clientId) === targetUserId ? booking.clientEmail : booking.photographerEmail;
    const targetName = Number(booking.clientId) === targetUserId ? booking.clientName : booking.photographerName;

    try {
      await notificationController.createAndEmitNotification({
        userId: targetUserId,
        title: action === "accept"
          ? `✅ Đề xuất dời lịch đã được chấp nhận (#${booking.bookingCode})`
          : `❌ Đề xuất dời lịch bị từ chối (#${booking.bookingCode})`,
        message: action === "accept"
          ? `${responderName} đã đồng ý dời lịch buổi chụp sang ngày ${proposedDate} lúc ${proposedTime}!`
          : `${responderName} chưa thể dời lịch sang ${proposedDate} lúc ${proposedTime}. Lịch chụp cũ vẫn được giữ nguyên.`,
        type: "system",
        referenceId: bookingId,
        io,
      });
      if (targetEmail) {
        emailService.sendRescheduleRespondedEmail({
          recipientEmail: targetEmail,
          recipientName: targetName,
          responderName,
          bookingCode: booking.bookingCode,
          accepted: action === "accept",
          proposedDate,
          proposedTime,
        }).catch(() => {});
      }
    } catch (notifErr) {
      console.error("Lỗi gửi thông báo phản hồi dời lịch:", notifErr);
    }

    return res.json({
      success: true,
      message: action === "accept"
        ? `Đã dời lịch buổi chụp sang ngày ${proposedDate} lúc ${proposedTime} thành công!`
        : "Đã từ chối đề xuất dời lịch và giữ nguyên lịch chụp ban đầu.",
      data: {
        rescheduleId,
        status: action === "accept" ? "accepted" : "declined",
        bookingDate: action === "accept" ? proposedDate : String(booking.bookingDate).slice(0, 10),
        startTime: action === "accept" ? proposedTime : normalizeTimeHhMm(booking.startTime),
      },
    });
  } catch (error) {
    console.error("Lỗi phản hồi đề xuất dời lịch:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể xử lý phản hồi dời lịch lúc này.",
    });
  }
};
