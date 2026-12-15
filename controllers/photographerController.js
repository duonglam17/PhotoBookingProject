const db = require("../config/db");
const jwt = require("jsonwebtoken");
const notificationController = require("./notificationController");

const allowedSorts = {
  newest: "p.photographer_id DESC",
  bookings: "bookingCount DESC",
  favorites: "p.photographer_id DESC",
  rating: "rating DESC",
};

const baseSelect = `
  SELECT
    p.photographer_id AS id,
    u.full_name AS name,
    (
      SELECT pp.photo_url FROM photographer_photos pp
      WHERE pp.photographer_id = p.photographer_id
      ORDER BY pp.photo_id LIMIT 1
    ) AS avatar,
    COALESCE(d.cover_url, (
      SELECT pp.photo_url FROM photographer_photos pp
      WHERE pp.photographer_id = p.photographer_id
      ORDER BY pp.photo_id LIMIT 1
    )) AS cover,
    COALESCE(d.bio, '') AS bio,
    COALESCE(d.specialties, '') AS specialties,
    COALESCE(d.languages, '') AS languages,
    COALESCE(d.work_style, '') AS workStyle,
    p.equipment AS equipment,
    p.portfolio_url AS portfolioUrl,
    COALESCE((
      SELECT AVG(r.rating)
      FROM reviews r
      LEFT JOIN bookings rb ON rb.booking_id = r.booking_id
      WHERE (r.photographer_id = p.photographer_id OR rb.photographer_id = p.photographer_id)
    ), 0) AS rating,
    (
      SELECT COUNT(*)
      FROM reviews r
      LEFT JOIN bookings rb ON rb.booking_id = r.booking_id
      WHERE (r.photographer_id = p.photographer_id OR rb.photographer_id = p.photographer_id)
    ) AS reviewCount,
    (
      SELECT COUNT(*)
      FROM bookings b
      WHERE b.photographer_id = p.photographer_id
        AND b.status = 'completed'
    ) AS bookingCount,
    p.location AS locations,
    p.experience AS experience,
    p.gender AS gender,
    p.status AS status,
    (p.status = 'active') AS isVerified
  FROM photographer_profiles p
  INNER JOIN users u ON u.user_id = p.user_id
  LEFT JOIN photographer_profile_details d ON d.photographer_id = p.photographer_id
  WHERE (p.status = 'active'
    OR (p.status = 'pending' AND EXISTS (
      SELECT 1 FROM photographer_photos visible_photo
      WHERE visible_photo.photographer_id = p.photographer_id
    )))
`;

function parseLocations(value) {
  if (Array.isArray(value)) {
    return value;
  }

  try {
    const parsed = JSON.parse(value || "null");
    if (Array.isArray(parsed)) return parsed;
  } catch (error) {
    return String(value || "").split(/[,;|]/).map((location) => location.trim()).filter(Boolean);
  }
  return value ? [String(value).trim()] : [];
}

function normalizePhotographer(row) {
  return {
    ...row,
    gender: row.gender || 'Nam',
    rating: Number(row.rating) || 0,
    reviewCount: Number(row.reviewCount),
    bookingCount: Number(row.bookingCount),
    isVerified: Boolean(row.isVerified),
    locations: parseLocations(row.locations),
  };
}

async function getPhotographerPhotos(photographerId) {
  const [photos] = await db.execute(
    "SELECT photo_url AS url FROM photographer_photos WHERE photographer_id = ? ORDER BY photo_id",
    [photographerId],
  );
  return photos.map((photo) => photo.url);
}

exports.updateOwnPhotographerProfile = async (req, res) => {
  const {
    location,
    experience,
    equipment,
    bio = '',
    specialties = '',
    languages = '',
    workStyle = '',
    coverUrl = null,
    photoUrls,
    depositPercent = 30,
    bankTransferEnabled = false,
    bankCode = '',
    bankName = '',
    bankAccountNumber = '',
    bankAccountName = '',
    momoEnabled = false,
    momoPhone = '',
    momoAccountName = '',
    cashEnabled = true,
  } = req.body;
  const photoUrlPattern = /^\/images\/uploads\/[A-Za-z0-9._-]+$/;
  const bankAccountDigits = String(bankAccountNumber).replace(/\D/g, '');

  if (req.auth.role !== 'photographer') {
    return res.status(403).json({ success: false, message: 'Tài khoản này không phải nhiếp ảnh gia.' });
  }
  if (
    typeof location !== 'string' || !location.trim() || location.length > 255 ||
    typeof experience !== 'string' || !experience.trim() || experience.length > 50 ||
    typeof equipment !== 'string' || equipment.length > 5000 ||
    typeof bio !== 'string' || bio.length > 2000 ||
    typeof specialties !== 'string' || specialties.length > 255 ||
    typeof languages !== 'string' || languages.length > 255 ||
    typeof workStyle !== 'string' || workStyle.length > 100 ||
    !Array.isArray(photoUrls) || photoUrls.length > 12 ||
    photoUrls.some((url) => typeof url !== 'string' || !photoUrlPattern.test(url)) ||
    (coverUrl !== null && (typeof coverUrl !== 'string' || !photoUrlPattern.test(coverUrl))) ||
    typeof depositPercent !== 'number' || !Number.isFinite(depositPercent) || depositPercent < 1 || depositPercent > 100 ||
    typeof bankTransferEnabled !== 'boolean' || typeof momoEnabled !== 'boolean' || typeof cashEnabled !== 'boolean' ||
    typeof bankCode !== 'string' || bankCode.length > 10 ||
    typeof bankName !== 'string' || bankName.length > 120 ||
    typeof bankAccountNumber !== 'string' || bankAccountNumber.length > 34 ||
    typeof bankAccountName !== 'string' || bankAccountName.length > 120 ||
    typeof momoPhone !== 'string' || momoPhone.length > 20 ||
    typeof momoAccountName !== 'string' || momoAccountName.length > 120 ||
    (bankTransferEnabled && (
      !/^[A-Za-z0-9]{2,10}$/.test(bankCode) || !bankName.trim() ||
      !/^[0-9 -]{6,34}$/.test(bankAccountNumber.trim()) ||
      bankAccountDigits.length < 6 || bankAccountDigits.length > 20 || !bankAccountName.trim()
    )) ||
    (momoEnabled && (!/^0\d{9}$/.test(momoPhone) || !momoAccountName.trim()))
  ) {
    return res.status(400).json({ success: false, message: 'Thông tin hồ sơ hoặc cài đặt thanh toán không hợp lệ.' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    const [profiles] = await connection.execute(
      'SELECT photographer_id FROM photographer_profiles WHERE user_id = ?',
      [req.auth.userId],
    );
    if (!profiles.length) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Tài khoản chưa có hồ sơ nhiếp ảnh gia.' });
    }

    const photographerId = profiles[0].photographer_id;
    await connection.execute(
      'UPDATE photographer_profiles SET location = ?, experience = ?, equipment = ? WHERE photographer_id = ?',
      [location.trim(), experience.trim(), equipment.trim(), photographerId],
    );
    await connection.execute(
      `INSERT INTO photographer_profile_details
         (photographer_id, bio, specialties, languages, work_style, cover_url)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE bio = VALUES(bio), specialties = VALUES(specialties),
         languages = VALUES(languages), work_style = VALUES(work_style), cover_url = VALUES(cover_url)`,
      [photographerId, bio.trim(), specialties.trim(), languages.trim(), workStyle.trim(), coverUrl],
    );
    await connection.execute(
      `INSERT INTO photographer_payment_settings
         (photographer_id, deposit_percent, bank_transfer_enabled, bank_code, bank_name,
          bank_account_number, bank_account_name, momo_enabled, momo_phone, momo_account_name, cash_enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE deposit_percent = VALUES(deposit_percent),
         bank_transfer_enabled = VALUES(bank_transfer_enabled), bank_code = VALUES(bank_code),
         bank_name = VALUES(bank_name), bank_account_number = VALUES(bank_account_number),
         bank_account_name = VALUES(bank_account_name), momo_enabled = VALUES(momo_enabled),
         momo_phone = VALUES(momo_phone), momo_account_name = VALUES(momo_account_name),
         cash_enabled = VALUES(cash_enabled)`,
      [
        photographerId,
        depositPercent,
        bankTransferEnabled,
        bankCode.trim().toUpperCase(),
        bankName.trim(),
        bankAccountNumber.trim(),
        bankAccountName.trim(),
        momoEnabled,
        momoPhone.trim(),
        momoAccountName.trim(),
        cashEnabled,
      ],
    );
    await connection.execute('DELETE FROM photographer_photos WHERE photographer_id = ?', [photographerId]);
    for (const photoUrl of photoUrls) {
      await connection.execute(
        'INSERT INTO photographer_photos (photographer_id, photo_url) VALUES (?, ?)',
        [photographerId, photoUrl],
      );
    }
    await connection.commit();
    res.json({ success: true, message: 'Đã cập nhật hồ sơ nhiếp ảnh gia.' });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error('Lỗi khi cập nhật hồ sơ nhiếp ảnh gia:', error);
    res.status(500).json({ success: false, message: 'Không thể lưu hồ sơ nhiếp ảnh gia.' });
  } finally {
    if (connection) connection.release();
  }
};

// Cập nhật riêng cài đặt tài khoản thanh toán của thợ (PUT /api/photographers/me/payment-settings)
exports.updateOwnPaymentSettings = async (req, res) => {
  try {
    if (req.auth.role !== 'photographer') {
      return res.status(403).json({ success: false, message: 'Chỉ tài khoản nhiếp ảnh gia mới có quyền cấu hình thanh toán.' });
    }

    const {
      depositPercent = 30,
      bankTransferEnabled = false,
      bankCode = '',
      bankName = '',
      bankAccountNumber = '',
      bankAccountName = '',
      momoEnabled = false,
      momoPhone = '',
      momoAccountName = '',
      cashEnabled = true,
    } = req.body;

    const numDeposit = Number(depositPercent);
    const bankAccountDigits = String(bankAccountNumber || '').replace(/\D/g, '');

    if (!Number.isFinite(numDeposit) || numDeposit < 1 || numDeposit > 100) {
      return res.status(400).json({ success: false, message: 'Tỷ lệ tiền cọc phải từ 1% đến 100%.' });
    }

    if (bankTransferEnabled) {
      if (!bankCode?.trim() || !bankName?.trim() || !bankAccountNumber?.trim() || !bankAccountName?.trim()) {
        return res.status(400).json({ success: false, message: 'Vui lòng điền đầy đủ thông tin ngân hàng VietQR khi bật chuyển khoản.' });
      }
      if (bankAccountDigits.length < 6 || bankAccountDigits.length > 34) {
        return res.status(400).json({ success: false, message: 'Số tài khoản ngân hàng không hợp lệ (từ 6 đến 34 số).' });
      }
    }

    if (momoEnabled) {
      if (!/^0\d{9}$/.test(String(momoPhone).trim()) || !momoAccountName?.trim()) {
        return res.status(400).json({ success: false, message: 'Số điện thoại MoMo (10 số) và tên chủ tài khoản không hợp lệ.' });
      }
    }

    const [profiles] = await db.execute(
      'SELECT photographer_id FROM photographer_profiles WHERE user_id = ?',
      [req.auth.userId],
    );
    if (!profiles.length) {
      return res.status(404).json({ success: false, message: 'Tài khoản chưa có hồ sơ nhiếp ảnh gia.' });
    }

    const photographerId = profiles[0].photographer_id;

    await db.execute(
      `INSERT INTO photographer_payment_settings
         (photographer_id, deposit_percent, bank_transfer_enabled, bank_code, bank_name,
          bank_account_number, bank_account_name, momo_enabled, momo_phone, momo_account_name, cash_enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE deposit_percent = VALUES(deposit_percent),
         bank_transfer_enabled = VALUES(bank_transfer_enabled), bank_code = VALUES(bank_code),
         bank_name = VALUES(bank_name), bank_account_number = VALUES(bank_account_number),
         bank_account_name = VALUES(bank_account_name), momo_enabled = VALUES(momo_enabled),
         momo_phone = VALUES(momo_phone), momo_account_name = VALUES(momo_account_name),
         cash_enabled = VALUES(cash_enabled)`,
      [
        photographerId,
        numDeposit,
        Boolean(bankTransferEnabled),
        String(bankCode).trim().toUpperCase(),
        String(bankName).trim(),
        String(bankAccountNumber).trim(),
        String(bankAccountName).trim().toUpperCase(),
        Boolean(momoEnabled),
        String(momoPhone).trim(),
        String(momoAccountName).trim(),
        Boolean(cashEnabled),
      ],
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật tài khoản thanh toán thành công!',
      data: {
        depositPercent: numDeposit,
        bankTransferEnabled: Boolean(bankTransferEnabled),
        bankCode: String(bankCode).trim().toUpperCase(),
        bankName: String(bankName).trim(),
        bankAccountNumber: String(bankAccountNumber).trim(),
        bankAccountName: String(bankAccountName).trim().toUpperCase(),
        momoEnabled: Boolean(momoEnabled),
        momoPhone: String(momoPhone).trim(),
        momoAccountName: String(momoAccountName).trim(),
        cashEnabled: Boolean(cashEnabled),
      },
    });
  } catch (error) {
    console.error('Lỗi khi cập nhật cài đặt thanh toán:', error);
    return res.status(500).json({ success: false, message: 'Không thể lưu cài đặt thanh toán.' });
  }
};

// Lấy riêng cài đặt thanh toán của thợ (GET /api/photographers/me/payment-settings)
exports.getOwnPaymentSettings = async (req, res) => {
  try {
    if (req.auth.role !== 'photographer') {
      return res.status(403).json({ success: false, message: 'Chỉ tài khoản nhiếp ảnh gia mới có quyền xem cài đặt thanh toán.' });
    }
    const [profiles] = await db.execute(
      'SELECT photographer_id FROM photographer_profiles WHERE user_id = ?',
      [req.auth.userId],
    );
    if (!profiles.length) {
      return res.status(404).json({ success: false, message: 'Tài khoản chưa có hồ sơ nhiếp ảnh gia.' });
    }
    const photographerId = profiles[0].photographer_id;
    const [rows] = await db.execute(
      'SELECT * FROM photographer_payment_settings WHERE photographer_id = ?',
      [photographerId],
    );
    const s = rows[0] || {};
    return res.status(200).json({
      success: true,
      data: {
        depositPercent: Number(s.deposit_percent) || 30,
        bankTransferEnabled: Boolean(s.bank_transfer_enabled),
        bankCode: s.bank_code || '',
        bankName: s.bank_name || '',
        bankAccountNumber: s.bank_account_number || '',
        bankAccountName: s.bank_account_name || '',
        momoEnabled: Boolean(s.momo_enabled),
        momoPhone: s.momo_phone || '',
        momoAccountName: s.momo_account_name || '',
        cashEnabled: s.cash_enabled !== undefined ? Boolean(s.cash_enabled) : true,
      },
    });
  } catch (error) {
    console.error('Lỗi khi lấy cài đặt thanh toán:', error);
    return res.status(500).json({ success: false, message: 'Không thể tải cài đặt thanh toán.' });
  }
};

exports.listPhotographers = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();
    const location = String(req.query.location || "").trim();
    const experience = String(req.query.experience || "").trim();
    const gender = String(req.query.gender || "").trim();
    const workStyle = String(req.query.workStyle || "").trim();
    const specialtiesParam = String(req.query.specialties || "").trim();
    const languagesParam = String(req.query.languages || "").trim();
    const sort = allowedSorts[req.query.sort] ? req.query.sort : "newest";
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 6, 1), 24);
    const offset = (page - 1) * limit;
    const conditions = [];
    const values = [];

    if (search) {
      conditions.push("(u.full_name LIKE ? OR p.equipment LIKE ? OR p.location LIKE ? OR COALESCE(d.bio, '') LIKE ? OR COALESCE(d.specialties, '') LIKE ?)");
      const searchValue = `%${search}%`;
      values.push(searchValue, searchValue, searchValue, searchValue, searchValue);
    }

    if (location && location !== "Tất cả địa điểm" && location !== "Tất cả") {
      conditions.push("p.location LIKE ?");
      values.push(`%${location}%`);
    }

    if (experience && experience !== "Tất cả") {
      conditions.push("p.experience LIKE ?");
      values.push(`%${experience}%`);
    }

    if (gender && gender !== "Tất cả") {
      conditions.push("p.gender = ?");
      values.push(gender);
    }

    if (workStyle && workStyle !== "Tất cả") {
      conditions.push("d.work_style LIKE ?");
      values.push(`%${workStyle}%`);
    }

    if (specialtiesParam) {
      const specs = specialtiesParam.split(",").map((s) => s.trim()).filter(Boolean);
      if (specs.length) {
        const specConds = specs.map(() => "d.specialties LIKE ?");
        conditions.push(`(${specConds.join(" OR ")})`);
        specs.forEach((s) => values.push(`%${s}%`));
      }
    }

    if (languagesParam) {
      const langs = languagesParam.split(",").map((l) => l.trim()).filter(Boolean);
      if (langs.length) {
        const langConds = langs.map(() => "d.languages LIKE ?");
        conditions.push(`(${langConds.join(" OR ")})`);
        langs.forEach((l) => values.push(`%${l}%`));
      }
    }

    const whereClause = conditions.length ? ` AND ${conditions.join(" AND ")}` : "";
    const [countRows] = await db.execute(
      `SELECT COUNT(*) AS total
       FROM photographer_profiles p
       INNER JOIN users u ON u.user_id = p.user_id
       LEFT JOIN photographer_profile_details d ON d.photographer_id = p.photographer_id
       WHERE (p.status = 'active' OR (p.status = 'pending' AND EXISTS (
         SELECT 1 FROM photographer_photos visible_photo
         WHERE visible_photo.photographer_id = p.photographer_id
       )))${whereClause}`,
      values,
    );
    const total = Number(countRows[0].total);

    const [rows] = await db.execute(
      `${baseSelect}${whereClause} ORDER BY ${allowedSorts[sort]} LIMIT ? OFFSET ?`,
      [...values, limit, offset],
    );

    res.json({
      success: true,
      data: rows.map(normalizePhotographer),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách nhiếp ảnh gia:", error);
    res.status(500).json({
      success: false,
      message: "Không thể tải danh sách nhiếp ảnh gia.",
    });
  }
};

exports.getPhotographer = async (req, res) => {
  try {
    if (!/^\d+$/.test(req.params.id)) {
      return res.status(400).json({ success: false, message: "Mã nhiếp ảnh gia không hợp lệ." });
    }
    const [rows] = await db.execute(
      `${baseSelect} AND p.photographer_id = ?`,
      [req.params.id],
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy nhiếp ảnh gia." });
    }

    const photographer = normalizePhotographer(rows[0]);
    photographer.photos = await getPhotographerPhotos(photographer.id);
    const [reviews] = await db.execute(
      `SELECT 
         r.review_id AS reviewId,
         r.rating, 
         r.comment, 
         r.created_at AS createdAt, 
         COALESCE(u.full_name, r.client_name, 'Khách hàng') AS clientName,
         r.user_id AS userId
       FROM reviews r
       LEFT JOIN bookings b ON b.booking_id = r.booking_id
       LEFT JOIN users u ON u.user_id = COALESCE(r.user_id, b.user_id)
       WHERE (r.photographer_id = ? OR b.photographer_id = ?)
       ORDER BY r.created_at DESC
       LIMIT 50`,
      [req.params.id, req.params.id],
    );
    res.json({ success: true, data: { ...photographer, reviews } });
  } catch (error) {
    console.error("Lỗi khi lấy thông tin nhiếp ảnh gia:", error);
    res.status(500).json({ success: false, message: "Không thể tải thông tin nhiếp ảnh gia." });
  }
};

exports.getOwnPhotographerProfile = async (req, res) => {
  try {
    if (req.auth.role !== "photographer") {
      return res.status(403).json({ success: false, message: "Tài khoản này không phải nhiếp ảnh gia." });
    }

    const [rows] = await db.execute(
      `SELECT
         p.photographer_id AS id,
         u.full_name AS name,
         (
           SELECT pp.photo_url FROM photographer_photos pp
           WHERE pp.photographer_id = p.photographer_id
           ORDER BY pp.photo_id LIMIT 1
         ) AS avatar,
         COALESCE(d.cover_url, (
           SELECT pp.photo_url FROM photographer_photos pp
           WHERE pp.photographer_id = p.photographer_id
           ORDER BY pp.photo_id LIMIT 1
         )) AS cover,
         COALESCE(d.bio, '') AS bio,
         COALESCE(d.specialties, '') AS specialties,
         COALESCE(d.languages, '') AS languages,
         COALESCE(d.work_style, '') AS workStyle,
         p.equipment AS equipment,
         p.portfolio_url AS portfolioUrl,
         COALESCE((
           SELECT AVG(r.rating)
           FROM reviews r
           LEFT JOIN bookings rb ON rb.booking_id = r.booking_id
           WHERE (r.photographer_id = p.photographer_id OR rb.photographer_id = p.photographer_id)
         ), 0) AS rating,
         (
           SELECT COUNT(*)
           FROM reviews r
           LEFT JOIN bookings rb ON rb.booking_id = r.booking_id
           WHERE (r.photographer_id = p.photographer_id OR rb.photographer_id = p.photographer_id)
         ) AS reviewCount,
         (
           SELECT COUNT(*) FROM bookings b
           WHERE b.photographer_id = p.photographer_id AND b.status = 'completed'
         ) AS bookingCount,
         p.location AS locations,
         p.experience,
         (p.status = 'active') AS isVerified,
         p.status,
         COALESCE(ps.deposit_percent, 30) AS depositPercent,
         COALESCE(ps.bank_transfer_enabled, 0) AS bankTransferEnabled,
         COALESCE(ps.bank_code, '') AS bankCode,
         COALESCE(ps.bank_name, '') AS bankName,
         COALESCE(ps.bank_account_number, '') AS bankAccountNumber,
         COALESCE(ps.bank_account_name, '') AS bankAccountName,
         COALESCE(ps.momo_enabled, 0) AS momoEnabled,
         COALESCE(ps.momo_phone, '') AS momoPhone,
         COALESCE(ps.momo_account_name, '') AS momoAccountName,
         COALESCE(ps.cash_enabled, 1) AS cashEnabled
       FROM photographer_profiles p
       INNER JOIN users u ON u.user_id = p.user_id
       LEFT JOIN photographer_profile_details d ON d.photographer_id = p.photographer_id
       LEFT JOIN photographer_payment_settings ps ON ps.photographer_id = p.photographer_id
       WHERE p.user_id = ?`,
      [req.auth.userId],
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Tài khoản chưa có hồ sơ nhiếp ảnh gia." });
    }

    const photographer = normalizePhotographer(rows[0]);
    photographer.depositPercent = Number(photographer.depositPercent) || 30;
    photographer.bankTransferEnabled = Number(photographer.bankTransferEnabled) === 1;
    photographer.momoEnabled = Number(photographer.momoEnabled) === 1;
    photographer.cashEnabled = Number(photographer.cashEnabled) === 1;
    photographer.photos = await getPhotographerPhotos(photographer.id);
    const [reviews] = await db.execute(
      `SELECT 
         r.review_id AS reviewId,
         r.rating, 
         r.comment, 
         r.created_at AS createdAt, 
         COALESCE(u.full_name, r.client_name, 'Khách hàng') AS clientName,
         r.user_id AS userId
       FROM reviews r
       LEFT JOIN bookings b ON b.booking_id = r.booking_id
       LEFT JOIN users u ON u.user_id = COALESCE(r.user_id, b.user_id)
       WHERE (r.photographer_id = ? OR b.photographer_id = ?)
       ORDER BY r.created_at DESC LIMIT 50`,
      [photographer.id, photographer.id],
    );

    res.json({ success: true, data: { ...photographer, status: rows[0].status, reviews } });
  } catch (error) {
    console.error("Lỗi khi tải hồ sơ cá nhân nhiếp ảnh gia:", error);
    res.status(500).json({ success: false, message: "Không thể tải hồ sơ cá nhân." });
  }
};

exports.getPhotographerReviews = async (req, res) => {
  try {
    const photographerId = req.params.id;
    if (!/^\d+$/.test(photographerId)) {
      return res.status(400).json({ success: false, message: "Mã nhiếp ảnh gia không hợp lệ." });
    }

    const [reviews] = await db.execute(
      `SELECT 
         r.review_id AS reviewId,
         r.rating, 
         r.comment, 
         r.created_at AS createdAt, 
         COALESCE(u.full_name, r.client_name, 'Khách hàng') AS clientName,
         r.user_id AS userId
       FROM reviews r
       LEFT JOIN bookings b ON b.booking_id = r.booking_id
       LEFT JOIN users u ON u.user_id = COALESCE(r.user_id, b.user_id)
       WHERE (r.photographer_id = ? OR b.photographer_id = ?)
       ORDER BY r.created_at DESC
       LIMIT 50`,
      [photographerId, photographerId]
    );

    const [statRows] = await db.execute(
      `SELECT 
         COALESCE(AVG(r.rating), 0) AS avgRating,
         COUNT(*) AS reviewCount
       FROM reviews r
       LEFT JOIN bookings b ON b.booking_id = r.booking_id
       WHERE (r.photographer_id = ? OR b.photographer_id = ?)`,
      [photographerId, photographerId]
    );

    const avgRating = Number(statRows[0]?.avgRating) || 0;
    const reviewCount = Number(statRows[0]?.reviewCount) || 0;

    res.json({
      success: true,
      data: {
        reviews,
        stats: {
          rating: Number(avgRating.toFixed(1)),
          reviewCount
        }
      }
    });
  } catch (error) {
    console.error("Lỗi khi tải danh sách đánh giá:", error);
    res.status(500).json({ success: false, message: "Không thể tải danh sách đánh giá." });
  }
};

exports.createPhotographerReview = async (req, res) => {
  try {
    const photographerId = req.params.id;
    if (!/^\d+$/.test(photographerId)) {
      return res.status(400).json({ success: false, message: "Mã nhiếp ảnh gia không hợp lệ." });
    }

    const rating = Math.round(Number(req.body.rating));
    const comment = String(req.body.comment || "").trim();
    let clientName = String(req.body.clientName || "").trim();

    if (!rating || Number.isNaN(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn số sao đánh giá từ 1 đến 5 sao." });
    }

    if (!comment) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập nội dung đánh giá." });
    }

    if (comment.length > 1000) {
      return res.status(400).json({ success: false, message: "Nội dung nhận xét tối đa 1000 ký tự." });
    }

    // Kiểm tra nhiếp ảnh gia có tồn tại
    const [photographers] = await db.execute(
      "SELECT photographer_id FROM photographer_profiles WHERE photographer_id = ?",
      [photographerId]
    );
    if (!photographers.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy nhiếp ảnh gia." });
    }

    // Kiểm tra token xác thực nếu có
    let userId = null;
    const authHeader = req.get("authorization") || "";
    const [scheme, token] = authHeader.split(" ");
    if (scheme === "Bearer" && token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || "development-only-secret");
        userId = decoded.userId;
        const [users] = await db.execute("SELECT full_name FROM users WHERE user_id = ?", [userId]);
        if (users.length && users[0].full_name) {
          clientName = users[0].full_name;
        }
      } catch (e) {
        // Token không hợp lệ hoặc hết hạn
      }
    }

    if (!clientName) {
      clientName = "Khách hàng";
    }

    // Tìm xem user đã từng có buổi chụp hoàn thành với nhiếp ảnh gia này không
    let bookingId = null;
    if (userId) {
      const [userBookings] = await db.execute(
        "SELECT booking_id FROM bookings WHERE photographer_id = ? AND user_id = ? AND status = 'completed' ORDER BY booking_id DESC LIMIT 1",
        [photographerId, userId]
      );
      if (userBookings.length) {
        bookingId = userBookings[0].booking_id;
      }
    }

    const [insertResult] = await db.execute(
      `INSERT INTO reviews (photographer_id, user_id, booking_id, client_name, rating, comment)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [photographerId, userId, bookingId, clientName, rating, comment]
    );

    // Tính lại trung bình sao và tổng số đánh giá mới nhất
    const [statRows] = await db.execute(
      `SELECT 
         COALESCE(AVG(r.rating), 0) AS avgRating,
         COUNT(*) AS reviewCount
       FROM reviews r
       LEFT JOIN bookings b ON b.booking_id = r.booking_id
       WHERE (r.photographer_id = ? OR b.photographer_id = ?)`,
      [photographerId, photographerId]
    );

    const avgRating = Number(statRows[0]?.avgRating) || rating;
    const reviewCount = Number(statRows[0]?.reviewCount) || 1;

    const reviewData = {
      reviewId: insertResult.insertId,
      photographerId: Number(photographerId),
      rating,
      comment,
      clientName,
      createdAt: new Date().toISOString(),
      userId,
      stats: {
        rating: Number(avgRating.toFixed(1)),
        reviewCount
      }
    };

    // Phát sự kiện real-time qua Socket.io
    const io = req.app.get("io");
    if (io) {
      io.to(`photographer_${photographerId}`).emit("new_review", reviewData);
      io.emit("photographer_rating_updated", {
        photographerId: Number(photographerId),
        rating: Number(avgRating.toFixed(1)),
        reviewCount
      });
    }

    try {
      const [[photoProfile]] = await db.execute(
        "SELECT user_id FROM photographer_profiles WHERE photographer_id = ?",
        [Number(photographerId)],
      );
      if (photoProfile?.user_id) {
        await notificationController.createAndEmitNotification({
          userId: photoProfile.user_id,
          title: "Đánh giá mới từ khách hàng",
          message: `Bạn nhận được đánh giá ${rating} sao từ khách hàng ${clientName || "ẩn danh"}!`,
          type: "review_received",
          referenceId: Number(photographerId),
          io,
        });
      }
    } catch (notifErr) {
      console.error("Lỗi gửi thông báo đánh giá:", notifErr);
    }

    res.status(201).json({
      success: true,
      message: "Cảm ơn bạn đã gửi đánh giá!",
      data: reviewData
    });
  } catch (error) {
    console.error("Lỗi khi thêm đánh giá:", error);
    res.status(500).json({ success: false, message: "Không thể gửi đánh giá. Vui lòng thử lại sau." });
  }
};

// Lấy danh sách ngày bận của thợ đang đăng nhập (GET /api/photographers/me/unavailable-slots)
exports.getOwnUnavailableSlots = async (req, res) => {
  try {
    const [profiles] = await db.execute(
      "SELECT photographer_id FROM photographer_profiles WHERE user_id = ?",
      [req.auth.userId]
    );

    if (!profiles.length) {
      return res.status(403).json({
        success: false,
        message: "Chỉ tài khoản nhiếp ảnh gia mới có quyền quản lý lịch bận.",
      });
    }

    const photographerId = profiles[0].photographer_id;
    const [rows] = await db.execute(
      `SELECT slot_id AS slotId, photographer_id AS photographerId,
              DATE_FORMAT(slot_date, '%Y-%m-%d') AS slotDate,
              start_time AS startTime, end_time AS endTime,
              is_all_day AS isAllDay, reason, created_at AS createdAt
       FROM photographer_unavailable_slots
       WHERE photographer_id = ?
       ORDER BY slot_date ASC, start_time ASC`,
      [photographerId]
    );

    res.json({
      success: true,
      data: rows.map((r) => ({
        ...r,
        slotId: r.slotId ?? r.slot_id,
        photographerId: r.photographerId ?? r.photographer_id,
        slotDate: r.slotDate ?? r.slot_date,
        startTime: r.startTime ?? r.start_time,
        endTime: r.endTime ?? r.end_time,
        isAllDay: Number(r.isAllDay ?? r.is_all_day) === 1,
      })),
    });
  } catch (error) {
    console.error("Lỗi lấy danh sách ngày bận:", error);
    res.status(500).json({ success: false, message: "Không thể tải danh sách ngày bận." });
  }
};

// Thợ thêm ngày/giờ bận mới (POST /api/photographers/me/unavailable-slots)
exports.addUnavailableSlot = async (req, res) => {
  try {
    const [profiles] = await db.execute(
      "SELECT photographer_id FROM photographer_profiles WHERE user_id = ?",
      [req.auth.userId]
    );

    if (!profiles.length) {
      return res.status(403).json({
        success: false,
        message: "Chỉ tài khoản nhiếp ảnh gia mới có quyền tạo lịch bận.",
      });
    }

    const photographerId = profiles[0].photographer_id;
    const { slotDate, startTime, endTime, isAllDay = true, reason } = req.body;

    if (!slotDate || !/^\d{4}-\d{2}-\d{2}$/.test(slotDate)) {
      return res.status(400).json({
        success: false,
        message: "Ngày bận (slotDate) không hợp lệ (định dạng chuẩn YYYY-MM-DD).",
      });
    }

    const allDayFlag = isAllDay === true || isAllDay === "true" || isAllDay === 1;

    let validStartTime = null;
    let validEndTime = null;

    if (!allDayFlag) {
      if (!startTime || !endTime) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng cung cấp giờ bắt đầu và giờ kết thúc khi không khóa cả ngày.",
        });
      }
      validStartTime = startTime.length === 5 ? `${startTime}:00` : startTime;
      validEndTime = endTime.length === 5 ? `${endTime}:00` : endTime;
    }

    const cleanReason = reason ? String(reason).trim().slice(0, 255) : "Bận việc cá nhân / Nghỉ phép";

    const [result] = await db.execute(
      `INSERT INTO photographer_unavailable_slots
       (photographer_id, slot_date, start_time, end_time, is_all_day, reason)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        photographerId,
        slotDate,
        validStartTime,
        validEndTime,
        allDayFlag ? 1 : 0,
        cleanReason,
      ]
    );

    res.status(201).json({
      success: true,
      message: "Đã thêm lịch bận thành công.",
      data: {
        slotId: result.insertId,
        photographerId,
        slotDate,
        startTime: validStartTime,
        endTime: validEndTime,
        isAllDay: allDayFlag,
        reason: cleanReason,
      },
    });
  } catch (error) {
    console.error("Lỗi khi thêm ngày bận:", error);
    res.status(500).json({ success: false, message: "Không thể thêm lịch bận. Vui lòng thử lại sau." });
  }
};

// Thợ xóa ngày bận để mở lại lịch (DELETE /api/photographers/me/unavailable-slots/:slotId)
exports.deleteUnavailableSlot = async (req, res) => {
  try {
    const [profiles] = await db.execute(
      "SELECT photographer_id FROM photographer_profiles WHERE user_id = ?",
      [req.auth.userId]
    );

    if (!profiles.length) {
      return res.status(403).json({
        success: false,
        message: "Chỉ tài khoản nhiếp ảnh gia mới có quyền xóa lịch bận.",
      });
    }

    const photographerId = profiles[0].photographer_id;
    const slotId = Number(req.params.slotId);

    if (!Number.isInteger(slotId) || slotId <= 0) {
      return res.status(400).json({ success: false, message: "Mã lịch bận không hợp lệ." });
    }

    const [slots] = await db.execute(
      "SELECT slot_id, photographer_id FROM photographer_unavailable_slots WHERE slot_id = ?",
      [slotId]
    );

    if (!slots.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy lịch bận này." });
    }

    if (slots[0].photographer_id !== photographerId && req.auth.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền xóa lịch bận của nhiếp ảnh gia khác.",
      });
    }

    await db.execute("DELETE FROM photographer_unavailable_slots WHERE slot_id = ?", [slotId]);

    res.json({
      success: true,
      message: "Đã xóa lịch bận và mở lại thời gian làm việc.",
    });
  } catch (error) {
    console.error("Lỗi khi xóa lịch bận:", error);
    res.status(500).json({ success: false, message: "Không thể xóa lịch bận." });
  }
};

// Lấy danh sách lịch bận công khai của một thợ ảnh (GET /api/photographers/:id/unavailable-slots)
exports.getPhotographerUnavailableSlots = async (req, res) => {
  try {
    const photographerId = Number(req.params.id);
    if (!Number.isInteger(photographerId) || photographerId <= 0) {
      return res.status(400).json({ success: false, message: "Mã nhiếp ảnh gia không hợp lệ." });
    }

    const [rows] = await db.execute(
      `SELECT slot_id AS slotId, photographer_id AS photographerId,
              DATE_FORMAT(slot_date, '%Y-%m-%d') AS slotDate,
              start_time AS startTime, end_time AS endTime,
              is_all_day AS isAllDay, reason
       FROM photographer_unavailable_slots
       WHERE photographer_id = ?
       ORDER BY slot_date ASC`,
      [photographerId]
    );

    res.json({
      success: true,
      data: rows.map((r) => ({
        ...r,
        slotId: r.slotId ?? r.slot_id,
        photographerId: r.photographerId ?? r.photographer_id,
        slotDate: r.slotDate ?? r.slot_date,
        startTime: r.startTime ?? r.start_time,
        endTime: r.endTime ?? r.end_time,
        isAllDay: Number(r.isAllDay ?? r.is_all_day) === 1,
      })),
    });
  } catch (error) {
    console.error("Lỗi khi lấy lịch bận của thợ:", error);
    res.status(500).json({ success: false, message: "Không thể lấy lịch bận của nhiếp ảnh gia." });
  }
};