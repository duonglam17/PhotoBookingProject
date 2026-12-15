/**
 * controllers/contractController.js
 * Quản lý Hợp đồng Dịch vụ Nhiếp ảnh Điện tử & Ký tên Số (E-Contract & Digital Signature).
 */

const db = require("../config/db");
const contractService = require("../services/contractService");

/**
 * Trợ giúp lấy thông tin định danh Thợ ảnh từ userId
 */
async function getPhotographerIdByUserId(userId) {
  const [rows] = await db.execute(
    "SELECT photographer_id FROM photographer_profiles WHERE user_id = ? LIMIT 1",
    [userId]
  );
  return rows.length ? rows[0].photographer_id : null;
}

/**
 * GET /api/contracts/booking/:bookingId
 * Lấy hoặc tự động tạo mới Hợp đồng cho đơn đặt lịch
 */
async function getOrCreateContractByBooking(req, res) {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!bookingId || isNaN(bookingId)) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const userId = req.auth.userId;
    const userRole = req.auth.role;

    // Lấy thông tin đơn đặt lịch
    const [bookingRows] = await db.execute(
      `SELECT
         b.booking_id,
         b.booking_code,
         b.user_id AS client_user_id,
         b.photographer_id,
         b.package_id,
         DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
         TIME_FORMAT(b.start_time, '%H:%i') AS start_time,
         b.location,
         b.notes,
         b.status AS booking_status,
         pkg.package_name,
         pkg.price,
         pkg.duration_minutes,
         pkg.max_edited_photos,
         cu.full_name AS client_name,
         cu.email AS client_email,
         cu.phone AS client_phone,
         pu.full_name AS photographer_name,
         pu.email AS photographer_email,
         pu.phone AS photographer_phone,
         pp.location AS photographer_location,
         pp.user_id AS photographer_user_id
       FROM bookings b
       JOIN packages pkg ON pkg.package_id = b.package_id
       JOIN users cu ON cu.user_id = b.user_id
       LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
       LEFT JOIN users pu ON pu.user_id = pp.user_id
       WHERE b.booking_id = ?`,
      [bookingId]
    );

    if (!bookingRows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy thông tin đơn đặt lịch." });
    }

    const booking = bookingRows[0];

    // Kiểm tra quyền truy cập
    const isClient = booking.client_user_id === userId;
    const isPhotographer = booking.photographer_user_id === userId;
    const isAdmin = userRole === "admin";

    if (!isClient && !isPhotographer && !isAdmin) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền xem hợp đồng của đơn lịch này." });
    }

    if (!booking.photographer_id) {
      return res.status(400).json({ success: false, message: "Đơn đặt lịch chưa được chỉ định thợ ảnh để lập hợp đồng." });
    }

    // Kiểm tra đã có hợp đồng chưa
    const [existing] = await db.execute(
      "SELECT * FROM booking_contracts WHERE booking_id = ? LIMIT 1",
      [bookingId]
    );

    let contract;

    if (existing.length > 0) {
      contract = existing[0];
    } else {
      // Lấy số tiền cọc đã thanh toán nếu có
      const [paymentRows] = await db.execute(
        `SELECT COALESCE(SUM(amount), 0) AS total_deposit
         FROM payments
         WHERE booking_id = ? AND status = 'success'`,
        [bookingId]
      );
      const depositAmount = Number(paymentRows[0].total_deposit || 0);
      const totalPrice = Number(booking.price);
      const remainingAmount = Math.max(0, totalPrice - depositAmount);

      const contractCode = contractService.generateContractCode(booking.booking_id, booking.booking_code);
      const contractTitle = `Hợp đồng dịch vụ nhiếp ảnh - ${booking.package_name}`;

      const packageSnapshot = {
        packageName: booking.package_name,
        price: totalPrice,
        durationMinutes: booking.duration_minutes,
        maxEditedPhotos: booking.max_edited_photos,
        depositAmount,
        remainingAmount,
      };

      const initialTerms = contractService.buildContractTerms({
        packageName: booking.package_name,
        price: totalPrice,
        depositAmount,
        remainingAmount,
        bookingDate: booking.booking_date,
        startTime: booking.start_time,
        location: booking.location,
        durationMinutes: booking.duration_minutes,
        maxEditedPhotos: booking.max_edited_photos,
        deliverableDeadlineDays: 7,
        allowCommercialUse: false, // Mặc định bảo vệ quyền riêng tư
      });

      const [insertResult] = await db.execute(
        `INSERT INTO booking_contracts
           (contract_code, booking_id, client_user_id, photographer_id, contract_title, package_snapshot, terms_content, contract_status, allow_commercial_use, deliverable_deadline_days)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', 0, 7)`,
        [contractCode, bookingId, booking.client_user_id, booking.photographer_id, contractTitle, JSON.stringify(packageSnapshot), initialTerms]
      );

      const [newRow] = await db.execute(
        "SELECT * FROM booking_contracts WHERE contract_id = ?",
        [insertResult.insertId]
      );
      contract = newRow[0];
    }

    // Chuẩn bị URL và QR xác thực
    const host = req.get("host") || "localhost:5000";
    const protocol = req.protocol || "http";
    const qrDataUrl = contractService.generateContractQrDataUrl(contract.contract_code, host, protocol);
    const publicUrl = `${protocol}://${host}/contract/${contract.contract_code}`;

    let parsedSnapshot = {};
    try {
      parsedSnapshot = typeof contract.package_snapshot === "string" ? JSON.parse(contract.package_snapshot) : (contract.package_snapshot || {});
    } catch {
      parsedSnapshot = {};
    }

    return res.json({
      success: true,
      data: {
        contractId: contract.contract_id,
        contractCode: contract.contract_code,
        bookingId: contract.booking_id,
        contractTitle: contract.contract_title,
        contractStatus: contract.contract_status,
        allowCommercialUse: Boolean(contract.allow_commercial_use),
        deliverableDeadlineDays: contract.deliverable_deadline_days,
        termsContent: contract.terms_content,
        customClauses: contract.custom_clauses || "",
        verificationHash: contract.verification_hash,
        publicUrl,
        qrDataUrl,
        createdAt: contract.created_at,
        updatedAt: contract.updated_at,
        signatures: {
          client: {
            isSigned: Boolean(contract.client_signature_data),
            signatureData: contract.client_signature_data,
            signedAt: contract.client_signed_at,
            name: booking.client_name,
            phone: booking.client_phone,
            email: booking.client_email,
          },
          photographer: {
            isSigned: Boolean(contract.photographer_signature_data),
            signatureData: contract.photographer_signature_data,
            signedAt: contract.photographer_signed_at,
            name: booking.photographer_name,
            phone: booking.photographer_phone,
            email: booking.photographer_email,
            location: booking.photographer_location,
          },
        },
        viewerRole: isClient ? "client" : (isPhotographer ? "photographer" : "admin"),
        booking: {
          bookingCode: booking.booking_code,
          bookingDate: booking.booking_date,
          startTime: booking.start_time,
          location: booking.location,
          bookingStatus: booking.booking_status,
          packageName: booking.package_name,
          packageSnapshot: parsedSnapshot,
        },
      },
    });
  } catch (err) {
    console.error("Lỗi lấy/tạo hợp đồng:", err);
    return res.status(500).json({ success: false, message: "Không thể tải thông tin hợp đồng lúc này." });
  }
}

/**
 * GET /api/contracts/:contractCode/public
 * Tra cứu công khai tính xác thực của hợp đồng điện tử khi quét mã QR
 */
async function getPublicContractByCode(req, res) {
  try {
    const { contractCode } = req.params;
    if (!contractCode || !contractCode.trim()) {
      return res.status(400).json({ success: false, message: "Thiếu mã hợp đồng." });
    }

    const [rows] = await db.execute(
      `SELECT
         c.contract_id,
         c.contract_code,
         c.contract_title,
         c.contract_status,
         c.allow_commercial_use,
         c.deliverable_deadline_days,
         c.terms_content,
         c.verification_hash,
         c.client_signed_at,
         c.photographer_signed_at,
         c.client_signature_data,
         c.photographer_signature_data,
         c.created_at,
         b.booking_code,
         DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
         TIME_FORMAT(b.start_time, '%H:%i') AS start_time,
         b.location,
         cu.full_name AS client_name,
         pu.full_name AS photographer_name
       FROM booking_contracts c
       JOIN bookings b ON b.booking_id = c.booking_id
       JOIN users cu ON cu.user_id = c.client_user_id
       JOIN photographer_profiles pp ON pp.photographer_id = c.photographer_id
       JOIN users pu ON pu.user_id = pp.user_id
       WHERE c.contract_code = ?
       LIMIT 1`,
      [contractCode.trim()]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Hợp đồng không tồn tại hoặc mã tra cứu không đúng." });
    }

    const c = rows[0];
    const isFullySigned = c.contract_status === "fully_signed";

    return res.json({
      success: true,
      data: {
        contractCode: c.contract_code,
        contractTitle: c.contract_title,
        contractStatus: c.contract_status,
        isFullySigned,
        verificationHash: c.verification_hash,
        bookingCode: c.booking_code,
        bookingDate: c.booking_date,
        startTime: c.start_time,
        location: c.location,
        clientName: c.client_name,
        photographerName: c.photographer_name,
        allowCommercialUse: Boolean(c.allow_commercial_use),
        deliverableDeadlineDays: c.deliverable_deadline_days,
        termsContent: c.terms_content,
        clientSignedAt: c.client_signed_at,
        photographerSignedAt: c.photographer_signed_at,
        // Chỉ trả về chữ ký nếu hợp đồng đã hoàn tất ký kết
        signatures: isFullySigned ? {
          clientSignature: c.client_signature_data,
          photographerSignature: c.photographer_signature_data,
        } : null,
        createdAt: c.created_at,
      },
    });
  } catch (err) {
    console.error("Lỗi tra cứu hợp đồng công khai:", err);
    return res.status(500).json({ success: false, message: "Lỗi tra cứu thông tin hợp đồng." });
  }
}

/**
 * POST /api/contracts/:contractId/sign
 * Ký tên số (Digital Signature) lên hợp đồng bằng dữ liệu Canvas Base64
 */
async function signContract(req, res) {
  try {
    const contractId = Number(req.params.contractId);
    const { signatureData, allowCommercialUse } = req.body || {};

    if (!signatureData || !String(signatureData).startsWith("data:image/")) {
      return res.status(400).json({ success: false, message: "Dữ liệu nét vẽ chữ ký không hợp lệ." });
    }

    const userId = req.auth.userId;

    const [rows] = await db.execute(
      `SELECT c.*, pp.user_id AS photographer_user_id
       FROM booking_contracts c
       JOIN photographer_profiles pp ON pp.photographer_id = c.photographer_id
       WHERE c.contract_id = ?
       LIMIT 1`,
      [contractId]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Hợp đồng không tồn tại." });
    }

    const contract = rows[0];

    const isClient = contract.client_user_id === userId;
    const isPhotographer = contract.photographer_user_id === userId;

    if (!isClient && !isPhotographer) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền ký kết hợp đồng này." });
    }

    const now = new Date();
    let newClientSig = contract.client_signature_data;
    let newClientSignedAt = contract.client_signed_at;
    let newPhotographerSig = contract.photographer_signature_data;
    let newPhotographerSignedAt = contract.photographer_signed_at;
    let cleanAllowCommercial = contract.allow_commercial_use;

    if (isClient) {
      newClientSig = signatureData;
      newClientSignedAt = now;
      if (allowCommercialUse !== undefined) {
        cleanAllowCommercial = allowCommercialUse ? 1 : 0;
      }
    } else if (isPhotographer) {
      newPhotographerSig = signatureData;
      newPhotographerSignedAt = now;
    }

    // Kiểm tra xem cả 2 bên đã ký chưa
    const bothSigned = Boolean(newClientSig && newPhotographerSig);
    let newStatus = contract.contract_status;
    let verificationHash = contract.verification_hash;

    if (bothSigned) {
      newStatus = "fully_signed";
      verificationHash = contractService.calculateVerificationHash({
        contractId: contract.contract_id,
        contractCode: contract.contract_code,
        bookingId: contract.booking_id,
        clientUserId: contract.client_user_id,
        photographerId: contract.photographer_id,
        clientSignedAt: newClientSignedAt,
        photographerSignedAt: newPhotographerSignedAt,
        allowCommercialUse: cleanAllowCommercial,
      });
    } else {
      newStatus = isClient ? "waiting_photographer" : "waiting_client";
    }

    // Cập nhật lại nội dung điều khoản nếu khách thay đổi quyền riêng tư thương mại
    let updatedTerms = contract.terms_content;
    if (isClient && allowCommercialUse !== undefined && cleanAllowCommercial !== contract.allow_commercial_use) {
      // Rebuild terms
      let snapshot = {};
      try {
        snapshot = JSON.parse(contract.package_snapshot || "{}");
      } catch {}

      updatedTerms = contractService.buildContractTerms({
        packageName: snapshot.packageName,
        price: snapshot.price,
        depositAmount: snapshot.depositAmount,
        remainingAmount: snapshot.remainingAmount,
        durationMinutes: snapshot.durationMinutes,
        maxEditedPhotos: snapshot.maxEditedPhotos,
        deliverableDeadlineDays: contract.deliverable_deadline_days,
        allowCommercialUse: Boolean(cleanAllowCommercial),
        customClauses: contract.custom_clauses,
      });
    }

    await db.execute(
      `UPDATE booking_contracts
       SET
         client_signature_data = ?,
         client_signed_at = ?,
         photographer_signature_data = ?,
         photographer_signed_at = ?,
         contract_status = ?,
         verification_hash = ?,
         allow_commercial_use = ?,
         terms_content = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE contract_id = ?`,
      [
        newClientSig,
        newClientSignedAt,
        newPhotographerSig,
        newPhotographerSignedAt,
        newStatus,
        verificationHash,
        cleanAllowCommercial,
        updatedTerms,
        contractId,
      ]
    );

    // Gửi thông báo cho đối phương
    const targetUserId = isClient ? contract.photographer_user_id : contract.client_user_id;
    const signerRoleName = isClient ? "Khách hàng" : "Thợ ảnh";
    const notifTitle = bothSigned
      ? `[HỢP ĐỒNG] Hợp đồng #${contract.contract_code} đã hoàn tất ký kết 2 bên!`
      : `[HỢP ĐỒNG] ${signerRoleName} đã ký tên lên hợp đồng #${contract.contract_code}`;
    const notifMsg = bothSigned
      ? `Hợp đồng dịch vụ đơn #${contract.booking_id} đã được đóng dấu mộc điện tử và có hiệu lực thi hành.`
      : `${signerRoleName} đã ký tên. Mời bạn vào kiểm tra và ký tên hoàn tất giao kết.`;

    try {
      await db.execute(
        `INSERT INTO notifications (user_id, title, message, type, reference_id)
         VALUES (?, ?, ?, 'system', ?)`,
        [targetUserId, notifTitle, notifMsg, contract.booking_id]
      );
    } catch {}

    return res.json({
      success: true,
      message: bothSigned
        ? "Cả hai bên đã hoàn tất ký tên! Hợp đồng điện tử chính thức có hiệu lực."
        : "Đã lưu chữ ký điện tử của bạn thành công.",
      data: {
        contractId,
        contractStatus: newStatus,
        isFullySigned: bothSigned,
        verificationHash,
        clientSignedAt: newClientSignedAt,
        photographerSignedAt: newPhotographerSignedAt,
        allowCommercialUse: Boolean(cleanAllowCommercial),
      },
    });
  } catch (err) {
    console.error("Lỗi ký hợp đồng:", err);
    return res.status(500).json({ success: false, message: "Không thể ký kết hợp đồng lúc này." });
  }
}

/**
 * PATCH /api/contracts/:contractId/terms
 * Cập nhật điều khoản hợp đồng trước khi ký (Ví dụ: thời hạn bàn giao, quyền sử dụng ảnh thương mại, ghi chú đặc biệt)
 */
async function updateContractTerms(req, res) {
  try {
    const contractId = Number(req.params.contractId);
    const userId = req.auth.userId;

    const [rows] = await db.execute(
      `SELECT c.*, pp.user_id AS photographer_user_id
       FROM booking_contracts c
       JOIN photographer_profiles pp ON pp.photographer_id = c.photographer_id
       WHERE c.contract_id = ?
       LIMIT 1`,
      [contractId]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Hợp đồng không tồn tại." });
    }

    const contract = rows[0];

    // Không cho phép chỉnh sửa nếu cả 2 bên đã ký hoàn tất
    if (contract.contract_status === "fully_signed") {
      return res.status(400).json({
        success: false,
        message: "Hợp đồng đã hoàn tất ký kết 2 bên và được khóa mật mã học. Không thể chỉnh sửa.",
      });
    }

    const isClient = contract.client_user_id === userId;
    const isPhotographer = contract.photographer_user_id === userId;

    if (!isClient && !isPhotographer && req.auth.role !== "admin") {
      return res.status(403).json({ success: false, message: "Bạn không có quyền chỉnh sửa hợp đồng này." });
    }

    const { allowCommercialUse, deliverableDeadlineDays, customClauses } = req.body || {};

    const cleanCommercial = allowCommercialUse !== undefined ? (allowCommercialUse ? 1 : 0) : contract.allow_commercial_use;
    const cleanDeadline = deliverableDeadlineDays ? Math.max(1, Math.min(60, Number(deliverableDeadlineDays))) : contract.deliverable_deadline_days;
    const cleanClauses = customClauses !== undefined ? String(customClauses).trim() : contract.custom_clauses;

    let snapshot = {};
    try {
      snapshot = JSON.parse(contract.package_snapshot || "{}");
    } catch {}

    const newTerms = contractService.buildContractTerms({
      packageName: snapshot.packageName,
      price: snapshot.price,
      depositAmount: snapshot.depositAmount,
      remainingAmount: snapshot.remainingAmount,
      durationMinutes: snapshot.durationMinutes,
      maxEditedPhotos: snapshot.maxEditedPhotos,
      deliverableDeadlineDays: cleanDeadline,
      allowCommercialUse: Boolean(cleanCommercial),
      customClauses: cleanClauses,
    });

    // Nếu đã có 1 bên ký trước đó mà sửa điều khoản, reset lại chữ ký để bên kia xem lại
    let resetNotice = "";
    let updateSql = `
      UPDATE booking_contracts
      SET allow_commercial_use = ?, deliverable_deadline_days = ?, custom_clauses = ?, terms_content = ?, updated_at = CURRENT_TIMESTAMP
      WHERE contract_id = ?`;
    let updateParams = [cleanCommercial, cleanDeadline, cleanClauses, newTerms, contractId];

    if (contract.client_signature_data || contract.photographer_signature_data) {
      updateSql = `
        UPDATE booking_contracts
        SET allow_commercial_use = ?, deliverable_deadline_days = ?, custom_clauses = ?, terms_content = ?,
            client_signature_data = NULL, client_signed_at = NULL,
            photographer_signature_data = NULL, photographer_signed_at = NULL,
            contract_status = 'draft', updated_at = CURRENT_TIMESTAMP
        WHERE contract_id = ?`;
      resetNotice = " Chữ ký trước đó đã được đặt lại vì điều khoản hợp đồng đã thay đổi.";
    }

    await db.execute(updateSql, updateParams);

    return res.json({
      success: true,
      message: `Cập nhật điều khoản hợp đồng thành công.${resetNotice}`,
      data: {
        allowCommercialUse: Boolean(cleanCommercial),
        deliverableDeadlineDays: cleanDeadline,
        customClauses: cleanClauses,
        termsContent: newTerms,
      },
    });
  } catch (err) {
    console.error("Lỗi cập nhật điều khoản hợp đồng:", err);
    return res.status(500).json({ success: false, message: "Không thể cập nhật hợp đồng lúc này." });
  }
}

module.exports = {
  getOrCreateContractByBooking,
  getPublicContractByCode,
  signContract,
  updateContractTerms,
};
