/**
 * Pdun.Foto - Proactive Bad-Weather Scanner
 * Tự động quét các đơn chụp trong 3 ngày tới; nếu xác suất mưa >= 70%,
 * chủ động bắn cảnh báo sớm cho cả nhiếp ảnh gia và khách hàng để dời lịch kịp thời.
 */
const db = require("../config/db");
const weatherService = require("./weatherService");
const notificationController = require("../controllers/notificationController");

let scannerInterval = null;

async function scanUpcomingWeatherRisks(io = null) {
  try {
    const [upcoming] = await db.execute(
      `SELECT
         b.booking_id AS bookingId,
         b.booking_code AS bookingCode,
         b.user_id AS clientId,
         b.photographer_id AS photographerId,
         b.booking_date AS bookingDate,
         b.start_time AS startTime,
         b.location,
         b.notes,
         pkg.package_name AS packageName,
         pkg.duration_minutes AS durationMinutes,
         pp.user_id AS photographerUserId
       FROM bookings b
       INNER JOIN packages pkg ON pkg.package_id = b.package_id
       LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
       WHERE b.status IN ('pending', 'confirmed')
         AND b.booking_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 3 DAY)
       ORDER BY b.booking_date ASC`,
    );

    let alertCount = 0;
    for (const row of upcoming) {
      const dateIso = String(row.bookingDate).slice(0, 10);
      const timeHhMm = String(row.startTime || "09:00").slice(0, 5);
      let details = {};
      try {
        details = typeof row.notes === "string" ? JSON.parse(row.notes) : (row.notes || {});
      } catch {
        details = {};
      }
      const shootType = weatherService.detectOutdoorShoot({
        location: row.location,
        notes: details.note,
        packageName: row.packageName,
        title: details.title,
        description: details.description,
      });
      if (!shootType.isOutdoor) continue;

      const assessment = await weatherService.getWeatherAssessment({
        date: dateIso,
        time: timeHhMm,
        location: row.location,
        durationMinutes: Number(row.durationMinutes) || 90,
        isOutdoor: shootType.isOutdoor,
      });

      if (assessment.riskLevel !== "high") continue;

      const title = `🌧️ Cảnh báo thời tiết xấu (${row.bookingCode})`;
      const message = `Dự báo ${assessment.weather.conditionLabel} (${assessment.weather.rainProbability}% mưa) vào ${dateIso} lúc ${timeHhMm} tại ${row.location}. Hãy mở mục Thời tiết & Dời lịch để chọn ngày nắng đẹp nhé!`;

      for (const recipientId of [row.photographerUserId, row.clientId].filter(Boolean)) {
        const [existing] = await db.execute(
          `SELECT notification_id
           FROM notifications
           WHERE user_id = ? AND reference_id = ? AND title LIKE '🌧️ Cảnh báo thời tiết xấu%'
             AND DATE(created_at) = CURDATE()
           LIMIT 1`,
          [recipientId, row.bookingId],
        );
        if (!existing.length) {
          await notificationController.createAndEmitNotification({
            userId: recipientId,
            title,
            message,
            type: "system",
            referenceId: row.bookingId,
            io,
          });
          alertCount += 1;
        }
      }
    }

    return { scanned: upcoming.length, alertsSent: alertCount };
  } catch (err) {
    // Im lặng bỏ qua nếu DB chưa khởi chạy hoặc bảng chưa migrate
    return { scanned: 0, alertsSent: 0, skipped: err.code || err.message };
  }
}

function startWeatherScanner(io = null) {
  if (
    process.env.NODE_ENV === "test" ||
    process.env.NODE_TEST_CONTEXT ||
    process.execArgv.includes("--test")
  ) {
    return;
  }
  if (scannerInterval) return;

  // Quét lần đầu sau khi server khởi động 15 giây, sau đó mỗi 6 giờ
  const initialTimer = setTimeout(() => {
    scanUpcomingWeatherRisks(io).catch(() => {});
  }, 15_000);
  if (typeof initialTimer.unref === "function") initialTimer.unref();

  scannerInterval = setInterval(() => {
    scanUpcomingWeatherRisks(io).catch(() => {});
  }, 6 * 60 * 60 * 1000);
  if (typeof scannerInterval.unref === "function") scannerInterval.unref();
}

module.exports = {
  scanUpcomingWeatherRisks,
  startWeatherScanner,
};
