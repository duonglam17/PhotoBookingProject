/**
 * controllers/showcaseController.js
 * Quản lý tính năng Trang Album Khách Hàng Riêng Biệt & Mã QR Chia Sẻ (Private Client Showcase).
 * Cho phép khách hàng chia sẻ bộ ảnh kỷ niệm với bạn bè, người thân qua liên kết công khai độc lập,
 * cài đặt mã PIN bảo mật, quét mã QR và trình chiếu ảnh như tạp chí thời trang.
 */

const crypto = require("crypto");
const path = require("path");
const db = require("../config/db");
const qrCodeService = require("../services/qrCodeService");

function extractFileName(photoUrl, fallbackId) {
  try {
    const clean = String(photoUrl || "").split("?")[0];
    const base = path.basename(clean);
    if (base) return base;
  } catch {
    // ignore
  }
  return `IMG_${fallbackId}`;
}

/**
 * POST /api/showcase/create-or-get
 * Tạo hoặc lấy thông tin liên kết chia sẻ & mã QR cho một Album ảnh của khách hàng.
 */
async function createOrGetShowcase(req, res) {
  try {
    const userId = req.auth.userId;
    const { albumTitle, clientId, bookingId, pinCode, theme = "editorial", allowDownload = true, musicUrl } = req.body || {};

    if (!albumTitle || !albumTitle.trim()) {
      return res.status(400).json({ success: false, message: "Vui lòng cung cấp tên album cần chia sẻ." });
    }

    const cleanTitle = albumTitle.trim();
    // Khách hàng có thể tạo cho chính mình; Thợ ảnh hoặc Admin có thể tạo cho khách của mình
    let targetClientId = userId;
    if (clientId && Number(clientId) !== userId) {
      if (req.auth.role !== "photographer" && req.auth.role !== "admin") {
        return res.status(403).json({ success: false, message: "Bạn không có quyền chia sẻ album của người khác." });
      }
      targetClientId = Number(clientId);
    }

    // Kiểm tra xem khách có ảnh trong album này không
    const [photoRows] = await db.execute(
      `SELECT gallery_photo_id, photographer_id, booking_id
       FROM client_gallery_photos
       WHERE client_user_id = ? AND album_title = ?
       LIMIT 1`,
      [targetClientId, cleanTitle]
    );

    if (!photoRows.length) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy ảnh nào trong album này để tạo liên kết chia sẻ.",
      });
    }

    const detectedPhotographerId = photoRows[0].photographer_id || null;
    const detectedBookingId = bookingId ? Number(bookingId) : (photoRows[0].booking_id || null);

    // Kiểm tra đã có showcase cho album này chưa
    const [existing] = await db.execute(
      `SELECT * FROM client_showcase_albums
       WHERE client_user_id = ? AND album_title = ?
       LIMIT 1`,
      [targetClientId, cleanTitle]
    );

    let showcaseRecord;
    const cleanPin = pinCode && String(pinCode).trim() ? String(pinCode).trim().slice(0, 10) : null;
    const cleanTheme = ["editorial", "magazine", "cinematic", "minimal"].includes(theme) ? theme : "editorial";
    const cleanDownload = allowDownload !== false ? 1 : 0;
    const cleanMusic = musicUrl && String(musicUrl).trim() ? String(musicUrl).trim() : null;

    if (existing.length > 0) {
      showcaseRecord = existing[0];
      // Nếu có truyền cài đặt mới thì cập nhật
      if (req.body.pinCode !== undefined || req.body.theme !== undefined || req.body.allowDownload !== undefined) {
        await db.execute(
          `UPDATE client_showcase_albums
           SET pin_code = ?, theme = ?, allow_download = ?, music_url = COALESCE(?, music_url), updated_at = CURRENT_TIMESTAMP
           WHERE showcase_id = ?`,
          [cleanPin, cleanTheme, cleanDownload, cleanMusic, showcaseRecord.showcase_id]
        );
        showcaseRecord.pin_code = cleanPin;
        showcaseRecord.theme = cleanTheme;
        showcaseRecord.allow_download = cleanDownload;
      }
    } else {
      // Sinh token ngẫu nhiên bảo mật 32 ký tự hex
      const shareToken = crypto.randomBytes(16).toString("hex");
      const [insertResult] = await db.execute(
        `INSERT INTO client_showcase_albums
           (share_token, client_user_id, album_title, booking_id, photographer_id, pin_code, theme, music_url, allow_download, view_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [shareToken, targetClientId, cleanTitle, detectedBookingId, detectedPhotographerId, cleanPin, cleanTheme, cleanMusic, cleanDownload]
      );

      const [newRow] = await db.execute(
        "SELECT * FROM client_showcase_albums WHERE showcase_id = ?",
        [insertResult.insertId]
      );
      showcaseRecord = newRow[0];
    }

    // Xây dựng link showcase & sinh mã QR
    const host = req.get("host") || "localhost:3000";
    const protocol = req.protocol || "http";
    const fullUrl = `${protocol}://${host}/pages/client-showcase.html?token=${showcaseRecord.share_token}`;
    const shortUrl = `${protocol}://${host}/album/${showcaseRecord.share_token}`;
    const qrDataUrl = qrCodeService.generateQrDataUrl(shortUrl, {
      label: `PDUN.FOTO - ${cleanTitle}`,
    });

    return res.json({
      success: true,
      message: "Tạo liên kết chia sẻ & mã QR thành công.",
      data: {
        showcaseId: showcaseRecord.showcase_id,
        shareToken: showcaseRecord.share_token,
        albumTitle: showcaseRecord.album_title,
        hasPin: Boolean(showcaseRecord.pin_code),
        pinCode: showcaseRecord.pin_code || null,
        theme: showcaseRecord.theme,
        allowDownload: Boolean(showcaseRecord.allow_download),
        viewCount: Number(showcaseRecord.view_count || 0),
        fullUrl,
        shortUrl,
        qrDataUrl,
        createdAt: showcaseRecord.created_at,
      },
    });
  } catch (err) {
    console.error("Lỗi tạo/lấy showcase:", err);
    return res.status(500).json({ success: false, message: "Không thể tạo liên kết chia sẻ lúc này." });
  }
}

/**
 * GET /api/showcase/:token
 * Xem Album công khai hoặc riêng tư theo mã token. Không yêu cầu đăng nhập.
 * Nếu album có cài mã PIN, người xem phải cung cấp mã PIN hợp lệ.
 */
async function getShowcaseByToken(req, res) {
  try {
    const { token } = req.params;
    if (!token || !token.trim()) {
      return res.status(400).json({ success: false, message: "Thiếu mã liên kết album." });
    }

    const cleanToken = token.trim();
    const [rows] = await db.execute(
      "SELECT * FROM client_showcase_albums WHERE share_token = ? LIMIT 1",
      [cleanToken]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Album không tồn tại hoặc liên kết đã bị xóa.",
      });
    }

    const showcase = rows[0];

    // Kiểm tra mã PIN bảo vệ nếu có
    if (showcase.pin_code && showcase.pin_code.trim()) {
      const providedPin = String(
        req.query.pin || req.headers["x-showcase-pin"] || req.headers["x-pin"] || ""
      ).trim();

      if (!providedPin) {
        return res.status(401).json({
          success: false,
          requiresPin: true,
          albumTitle: showcase.album_title,
          message: "Album này được bảo mật bằng mã PIN. Vui lòng nhập mã PIN để mở khóa.",
        });
      }

      if (providedPin !== showcase.pin_code.trim()) {
        return res.status(403).json({
          success: false,
          requiresPin: true,
          invalidPin: true,
          albumTitle: showcase.album_title,
          message: "Mã PIN không chính xác. Vui lòng thử lại.",
        });
      }
    }

    // Tăng lượt xem (View Count) không đồng bộ
    db.execute(
      "UPDATE client_showcase_albums SET view_count = view_count + 1 WHERE showcase_id = ?",
      [showcase.showcase_id]
    ).catch(() => {});

    // Lấy thông tin chủ nhân album
    const [clientRows] = await db.execute(
      "SELECT user_id, full_name, created_at FROM users WHERE user_id = ?",
      [showcase.client_user_id]
    );
    const clientUser = clientRows[0] || { full_name: "Khách hàng Pdun.Foto" };

    // Lấy danh sách ảnh thuộc album này
    const [photoRows] = await db.execute(
      `SELECT gallery_photo_id AS photoId, photo_url AS photoUrl, caption, created_at AS createdAt, photographer_id
       FROM client_gallery_photos
       WHERE client_user_id = ? AND album_title = ?
       ORDER BY created_at ASC, gallery_photo_id ASC`,
      [showcase.client_user_id, showcase.album_title]
    );

    // Xác định thông tin Thợ ảnh thực hiện bộ ảnh
    let photographerInfo = null;
    const photographerId = showcase.photographer_id || (photoRows[0] && photoRows[0].photographer_id);

    if (photographerId) {
      try {
        const [pRows] = await db.execute(
          `SELECT
             p.photographer_id AS photographerId,
             u.full_name AS fullName,
             (
               SELECT pp.photo_url FROM photographer_photos pp
               WHERE pp.photographer_id = p.photographer_id
               ORDER BY pp.photo_id LIMIT 1
             ) AS avatar,
             p.location,
             p.experience,
             COALESCE(d.starting_price, 500000) AS startingPrice,
             COALESCE((SELECT AVG(rating) FROM reviews WHERE photographer_id = p.photographer_id), 5.0) AS rating
           FROM photographer_profiles p
           JOIN users u ON u.user_id = p.user_id
           LEFT JOIN photographer_profile_details d ON d.photographer_id = p.photographer_id
           WHERE p.photographer_id = ?`,
          [photographerId]
        );
        if (pRows.length > 0) {
          photographerInfo = {
            photographerId: pRows[0].photographerId,
            fullName: pRows[0].fullName,
            avatar: pRows[0].avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
            location: pRows[0].location || "Toàn quốc",
            experience: pRows[0].experience || "Nhiếp ảnh gia chuyên nghiệp",
            startingPrice: Number(pRows[0].startingPrice),
            rating: Number(pRows[0].rating).toFixed(1),
          };
        }
      } catch (e) {}
    }

    const host = req.get("host") || "localhost:3000";
    const protocol = req.protocol || "http";
    const shortUrl = `${protocol}://${host}/album/${showcase.share_token}`;
    const qrDataUrl = qrCodeService.generateQrDataUrl(shortUrl, {
      label: `PDUN.FOTO - ${showcase.album_title}`,
    });

    const photos = photoRows.map((p) => ({
      photoId: p.photoId,
      photoUrl: p.photoUrl,
      fileName: extractFileName(p.photoUrl, p.photoId),
      caption: p.caption || "",
      createdAt: p.createdAt,
    }));

    return res.json({
      success: true,
      data: {
        showcaseId: showcase.showcase_id,
        shareToken: showcase.share_token,
        albumTitle: showcase.album_title,
        clientName: clientUser.full_name,
        clientAvatar: clientUser.avatar || null,
        theme: showcase.theme || "editorial",
        hasPin: Boolean(showcase.pin_code),
        allowDownload: Boolean(showcase.allow_download),
        musicUrl: showcase.music_url,
        viewCount: Number(showcase.view_count || 0) + 1,
        createdAt: showcase.created_at,
        shortUrl,
        qrDataUrl,
        photographer: photographerInfo,
        photos,
      },
    });
  } catch (err) {
    console.error("Lỗi lấy thông tin showcase:", err);
    return res.status(500).json({ success: false, message: "Không thể tải album showcase lúc này." });
  }
}

/**
 * PATCH /api/showcase/:token/settings
 * Cập nhật cài đặt mã PIN, theme, hoặc quyền tải ảnh của Album. Yêu cầu đăng nhập chính chủ.
 */
async function updateShowcaseSettings(req, res) {
  try {
    const { token } = req.params;
    const userId = req.auth.userId;

    const [rows] = await db.execute(
      "SELECT * FROM client_showcase_albums WHERE share_token = ? LIMIT 1",
      [token]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy album showcase." });
    }

    const showcase = rows[0];

    // Chỉ chủ nhân album hoặc admin mới có quyền sửa
    if (showcase.client_user_id !== userId && req.auth.role !== "admin") {
      return res.status(403).json({ success: false, message: "Bạn không có quyền chỉnh sửa cài đặt album này." });
    }

    const { pinCode, theme, allowDownload, musicUrl } = req.body || {};

    const cleanPin = pinCode !== undefined ? (pinCode && String(pinCode).trim() ? String(pinCode).trim().slice(0, 10) : null) : showcase.pin_code;
    const cleanTheme = theme && ["editorial", "magazine", "cinematic", "minimal"].includes(theme) ? theme : showcase.theme;
    const cleanDownload = allowDownload !== undefined ? (allowDownload ? 1 : 0) : showcase.allow_download;
    const cleanMusic = musicUrl !== undefined ? (musicUrl ? String(musicUrl).trim() : null) : showcase.music_url;

    await db.execute(
      `UPDATE client_showcase_albums
       SET pin_code = ?, theme = ?, allow_download = ?, music_url = ?, updated_at = CURRENT_TIMESTAMP
       WHERE showcase_id = ?`,
      [cleanPin, cleanTheme, cleanDownload, cleanMusic, showcase.showcase_id]
    );

    return res.json({
      success: true,
      message: "Cập nhật cài đặt album thành công.",
      data: {
        hasPin: Boolean(cleanPin),
        pinCode: cleanPin,
        theme: cleanTheme,
        allowDownload: Boolean(cleanDownload),
        musicUrl: cleanMusic,
      },
    });
  } catch (err) {
    console.error("Lỗi cập nhật cài đặt showcase:", err);
    return res.status(500).json({ success: false, message: "Không thể cập nhật cài đặt lúc này." });
  }
}

/**
 * GET /api/showcase/:token/qr
 * Tải file ảnh SVG mã QR Code chất lượng cao của Album để in ấn hoặc chia sẻ.
 */
async function getShowcaseQrSvg(req, res) {
  try {
    const { token } = req.params;
    const [rows] = await db.execute(
      "SELECT album_title, share_token FROM client_showcase_albums WHERE share_token = ? LIMIT 1",
      [token]
    );

    if (!rows.length) {
      return res.status(404).send("Album not found");
    }

    const host = req.get("host") || "localhost:3000";
    const protocol = req.protocol || "http";
    const targetUrl = `${protocol}://${host}/album/${rows[0].share_token}`;

    const svg = qrCodeService.generateQrSvg(targetUrl, {
      label: `PDUN.FOTO - ${rows[0].album_title}`,
      cellSize: 10,
    });

    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    if (req.query.download === "1" || req.query.download === "true") {
      res.setHeader("Content-Disposition", `attachment; filename="QRCode_${rows[0].share_token}.svg"`);
    }
    return res.send(svg);
  } catch (err) {
    console.error("Lỗi sinh QR SVG:", err);
    return res.status(500).send("Error generating QR SVG");
  }
}

module.exports = {
  createOrGetShowcase,
  getShowcaseByToken,
  updateShowcaseSettings,
  getShowcaseQrSvg,
};
