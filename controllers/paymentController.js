const db = require("../config/db");
const crypto = require("crypto");
const notificationController = require("./notificationController");
const payosService = require("../services/payosService");
const emailService = require("../services/emailService");

async function notifyPaymentSuccess({ bookingId, amount, io }) {
  try {
    const [[bInfo]] = await db.execute(
      `SELECT b.user_id AS clientId, b.photographer_id, pp.user_id AS photoUserId, b.booking_code,
              cu.email AS clientEmail, cu.full_name AS clientName,
              pu.email AS photographerEmail, pu.full_name AS photographerName
       FROM bookings b
       LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
       LEFT JOIN users cu ON cu.user_id = b.user_id
       LEFT JOIN users pu ON pu.user_id = pp.user_id
       WHERE b.booking_id = ?`,
      [bookingId],
    );
    if (!bInfo) return;
    const formattedAmount = Number(amount || 0).toLocaleString("vi-VN");
    if (bInfo.clientId) {
      await notificationController.createAndEmitNotification({
        userId: bInfo.clientId,
        title: "Thanh toán thành công",
        message: `Giao dịch ${formattedAmount} VNĐ cho đơn (${bInfo.booking_code}) đã được ghi nhận thành công!`,
        type: "payment_success",
        referenceId: bookingId,
        io,
      });
    }
    if (bInfo.photoUserId) {
      await notificationController.createAndEmitNotification({
        userId: bInfo.photoUserId,
        title: "Khoản thanh toán mới",
        message: `Khách hàng đã thanh toán thành công ${formattedAmount} VNĐ cho đơn (${bInfo.booking_code}).`,
        type: "payment_success",
        referenceId: bookingId,
        io,
      });
    }

    // Gửi email thông báo thanh toán
    try {
      emailService.sendPaymentSuccessEmail({
        clientEmail: bInfo.clientEmail,
        clientName: bInfo.clientName,
        photographerEmail: bInfo.photographerEmail,
        photographerName: bInfo.photographerName,
        bookingCode: bInfo.booking_code,
        amount,
        paymentType: "deposit",
      }).catch(() => {});
    } catch (mailErr) {}
  } catch (err) {
    console.error("Lỗi gửi thông báo thanh toán thành công:", err);
  }
}

// Helper lấy photographer_id của user
async function getPhotographerId(userId) {
  const [profiles] = await db.execute(
    "SELECT photographer_id AS id FROM photographer_profiles WHERE user_id = ?",
    [userId],
  );
  return profiles[0]?.id || null;
}

function buildVietQrUrl(bankInfo, amount, bookingCode) {
  try {
    const accountNumber = String(bankInfo?.accountNumber || "").replace(/\D/g, "");
    if (!bankInfo?.bankCode || !accountNumber) return "";
    const accName = bankInfo.accountName ? encodeURIComponent(bankInfo.accountName) : "";
    return `https://img.vietqr.io/image/${encodeURIComponent(bankInfo.bankCode)}-${encodeURIComponent(accountNumber)}-compact2.png?amount=${encodeURIComponent(amount || 0)}&addInfo=${encodeURIComponent(bookingCode || "")}&accountName=${accName}`;
  } catch {
    return "";
  }
}

// Khởi tạo giao dịch thanh toán (POST /api/payments/create)
exports.createPayment = async (req, res) => {
  try {
    const { bookingId, paymentType, paymentMethod } = req.body;
    const userId = Number(req.auth.userId);
    const userRole = req.auth.role;

    if (!bookingId || !/^\d+$/.test(String(bookingId))) {
      return res.status(400).json({
        success: false,
        message: "Mã đơn đặt lịch (bookingId) không hợp lệ.",
      });
    }

    if (!["deposit", "final_balance"].includes(paymentType)) {
      return res.status(400).json({
        success: false,
        message: "Loại thanh toán phải là 'deposit' (đặt cọc) hoặc 'final_balance' (tất toán).",
      });
    }

    if (!["bank_transfer", "momo", "cash", "vnpay"].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Phương thức thanh toán không hợp lệ.",
      });
    }

    // 1. Lấy thông tin đơn đặt lịch và giá gói chụp
    const [bookings] = await db.execute(
      `SELECT
         b.booking_id,
         b.booking_code,
         b.user_id,
         b.photographer_id,
         b.status,
         p.price AS package_price,
         p.package_name,
         COALESCE(ps.deposit_percent, 30) AS deposit_percent,
         COALESCE(ps.bank_transfer_enabled, 0) AS bank_transfer_enabled,
         COALESCE(ps.bank_code, '') AS bank_code,
         COALESCE(ps.bank_name, '') AS bank_name,
         COALESCE(ps.bank_account_number, '') AS bank_account_number,
         COALESCE(ps.bank_account_name, '') AS bank_account_name,
         COALESCE(ps.momo_enabled, 0) AS momo_enabled,
         COALESCE(ps.momo_phone, '') AS momo_phone,
         COALESCE(ps.momo_account_name, '') AS momo_account_name,
         COALESCE(ps.cash_enabled, 1) AS cash_enabled
       FROM bookings b
       INNER JOIN packages p ON p.package_id = b.package_id
       LEFT JOIN photographer_payment_settings ps ON ps.photographer_id = b.photographer_id
       WHERE b.booking_id = ?`,
      [Number(bookingId)],
    );

    if (!bookings.length) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy thông tin đơn đặt lịch.",
      });
    }

    const booking = bookings[0];

    // 2. Kiểm tra quyền sở hữu: chỉ Client sở hữu đơn hoặc Photographer/Admin
    let isAllowed = false;
    if (userRole === "admin") {
      isAllowed = true;
    } else if (userRole === "client" && booking.user_id === userId) {
      isAllowed = true;
    } else if (userRole === "photographer") {
      const photographerId = await getPhotographerId(userId);
      if (photographerId && photographerId === booking.photographer_id) {
        isAllowed = true;
      }
    }

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền thực hiện thanh toán cho đơn đặt lịch này.",
      });
    }

    // 3. Kiểm tra trạng thái booking: không cho thanh toán đơn đã hủy
    if (booking.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "Đơn đặt lịch này đã bị hủy, không thể tiếp tục thanh toán.",
      });
    }

    if (!booking.photographer_id || !["confirmed", "in_progress", "completed"].includes(booking.status)) {
      return res.status(409).json({
        success: false,
        message: "Chỉ có thể thanh toán sau khi booking đã được thợ xác nhận.",
      });
    }

    const enabledMethods = {
      bank_transfer: Number(booking.bank_transfer_enabled) === 1,
      momo: Number(booking.momo_enabled) === 1,
      cash: Number(booking.cash_enabled) === 1,
      vnpay: true,
    };
    if (!enabledMethods[paymentMethod]) {
      return res.status(400).json({
        success: false,
        message: "Phương thức thanh toán này chưa được thợ bật.",
      });
    }

    const connection = await db.getConnection();
    let transactionStarted = false;
    let insertResult;
    let paymentAmount;
    let payosLinkData = null;
    let providerOrderCode = null;
    let checkoutUrl = null;
    let qrCodeData = null;
    const packagePrice = Number(booking.package_price);
    const transactionCode = `TXN-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    try {
      await connection.beginTransaction();
      transactionStarted = true;

      const rejectTransaction = async (status, body) => {
        await connection.rollback();
        transactionStarted = false;
        return res.status(status).json(body);
      };

      const [lockedBookings] = await connection.execute(
        "SELECT booking_id FROM bookings WHERE booking_id = ? FOR UPDATE",
        [booking.booking_id],
      );
      if (!lockedBookings.length) {
        return await rejectTransaction(404, {
          success: false,
          message: "Không tìm thấy thông tin đơn đặt lịch.",
        });
      }

      const [pendingPayments] = await connection.execute(
        "SELECT payment_id FROM payments WHERE booking_id = ? AND status = 'pending' LIMIT 1",
        [booking.booking_id],
      );
      if (pendingPayments.length) {
        return await rejectTransaction(409, {
          success: false,
          message: "Đơn đặt lịch đang có giao dịch chờ xác nhận.",
          data: { paymentId: pendingPayments[0].payment_id },
        });
      }

      const [existingPayments] = await connection.execute(
        "SELECT payment_id, amount, payment_type, status FROM payments WHERE booking_id = ? AND status = 'success'",
        [booking.booking_id],
      );

      const totalPaid = existingPayments.reduce((acc, curr) => acc + Number(curr.amount), 0);
      const hasDeposit = existingPayments.some((p) => p.payment_type === "deposit");
      if (paymentType === "final_balance" && !hasDeposit) {
        return await rejectTransaction(400, {
          success: false,
          message: "Cần xác nhận thanh toán đặt cọc trước khi tất toán phần còn lại.",
        });
      }

      const depositPercent = Number(booking.deposit_percent) || 30;
      const depositAmount = Math.round((packagePrice * depositPercent / 100) / 1000) * 1000;
      const remainingAmount = Math.max(0, packagePrice - totalPaid);
      if (paymentType === "deposit") {
        if (hasDeposit || totalPaid >= depositAmount) {
          return await rejectTransaction(400, {
            success: false,
            message: "Đơn đặt lịch này đã hoàn tất đặt cọc trước đó.",
          });
        }
        paymentAmount = depositAmount;
      } else {
        if (remainingAmount <= 0) {
          return await rejectTransaction(400, {
            success: false,
            message: "Đơn đặt lịch này đã được tất toán toàn bộ 100% chi phí.",
          });
        }
        paymentAmount = remainingAmount;
      }

      providerOrderCode = Number(`${Date.now().toString().slice(-7)}${Math.floor(100 + Math.random() * 900)}`);
      try {
        const payosResult = await payosService.createPaymentLink({
          orderCode: providerOrderCode,
          amount: paymentAmount,
          description: `PDUN ${booking.booking_code}`.slice(0, 25),
        });
        payosLinkData = payosResult.data;
      } catch (payosErr) {
        console.warn("PayOS link fallback:", payosErr.message);
      }

      checkoutUrl = payosLinkData?.checkoutUrl || null;
      qrCodeData = payosLinkData?.qrCode || null;

      try {
        [insertResult] = await connection.execute(
          `INSERT INTO payments
             (booking_id, amount, payment_type, payment_method, transaction_code, provider_order_code, checkout_url, qr_code_data, status, paid_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL)`,
          [booking.booking_id, paymentAmount, paymentType, paymentMethod, transactionCode, providerOrderCode, checkoutUrl, qrCodeData],
        );
      } catch {
        [insertResult] = await connection.execute(
          `INSERT INTO payments
             (booking_id, amount, payment_type, payment_method, transaction_code, status, paid_at)
           VALUES (?, ?, ?, ?, ?, 'pending', NULL)`,
          [booking.booking_id, paymentAmount, paymentType, paymentMethod, transactionCode],
        );
      }

      await connection.commit();
      transactionStarted = false;
    } catch (error) {
      if (transactionStarted) await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const bankInfo = booking.bank_transfer_enabled ? {
      bankCode: booking.bank_code,
      bankName: booking.bank_name,
      accountNumber: booking.bank_account_number,
      accountName: booking.bank_account_name,
      transferContent: booking.booking_code,
    } : null;

    const momoInfo = booking.momo_enabled ? {
      accountNumber: booking.momo_phone,
      accountName: booking.momo_account_name,
      transferContent: booking.booking_code,
    } : null;

    const vietqrUrl = buildVietQrUrl(bankInfo, paymentAmount, booking.booking_code);
    const dynamicVietQrUrl = payosLinkData?.vietQrImageUrl || vietqrUrl;

    return res.status(201).json({
      success: true,
      message: "Khởi tạo giao dịch thanh toán thành công.",
      data: {
        paymentId: insertResult.insertId,
        bookingId: booking.booking_id,
        bookingCode: booking.booking_code,
        packageName: booking.package_name,
        amount: paymentAmount,
        packagePrice: packagePrice,
        paymentType,
        paymentMethod,
        transactionCode,
        providerOrderCode,
        checkoutUrl,
        qrCodeData,
        status: "pending",
        vietqrUrl: dynamicVietQrUrl,
        bankInfo,
        momoInfo,
      },
    });
  } catch (error) {
    console.error("Lỗi khi tạo giao dịch thanh toán:", error);
    return res.status(500).json({
      success: false,
      message: "Lỗi hệ thống khi tạo giao dịch thanh toán.",
    });
  }
};

// Lấy thông tin thanh toán của 1 đơn đặt lịch (GET /api/bookings/:bookingId/payments hoặc /api/payments/booking/:bookingId)
exports.getBookingPayments = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const userId = Number(req.auth.userId);
    const userRole = req.auth.role;

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Mã đơn đặt lịch không hợp lệ.",
      });
    }

    const [bookings] = await db.execute(
      `SELECT
         b.booking_id,
         b.booking_code,
         b.user_id,
         b.photographer_id,
         b.status,
         p.price AS package_price,
         p.package_name,
         u.full_name AS clientName,
         u.phone AS clientPhone
       FROM bookings b
       INNER JOIN packages p ON p.package_id = b.package_id
       INNER JOIN users u ON u.user_id = b.user_id
       WHERE b.booking_id = ?`,
      [bookingId],
    );

    if (!bookings.length) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy đơn đặt lịch.",
      });
    }

    const booking = bookings[0];

    // Kiểm tra quyền
    let isAllowed = false;
    if (userRole === "admin") {
      isAllowed = true;
    } else if (booking.user_id === userId) {
      isAllowed = true;
    } else if (userRole === "photographer") {
      const photographerId = await getPhotographerId(userId);
      if (photographerId && photographerId === booking.photographer_id) {
        isAllowed = true;
      }
    }

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền xem thông tin thanh toán của đơn này.",
      });
    }

    const [payments] = await db.execute(
      `SELECT
         payment_id AS paymentId,
         booking_id AS bookingId,
         amount,
         payment_type AS paymentType,
         payment_method AS paymentMethod,
         transaction_code AS transactionCode,
         status,
         paid_at AS paidAt
       FROM payments
       WHERE booking_id = ?
       ORDER BY payment_id ASC`,
      [bookingId],
    );

    let settingsRows = [];
    if (booking.photographer_id) {
      try {
        const [rows] = await db.execute(
          `SELECT deposit_percent, bank_transfer_enabled, bank_code, bank_name,
                  bank_account_number, bank_account_name, momo_enabled, momo_phone,
                  momo_account_name, cash_enabled
           FROM photographer_payment_settings WHERE photographer_id = ?`,
          [booking.photographer_id],
        );
        settingsRows = rows;
      } catch (settingsErr) {
        console.warn("Không thể tải cấu hình photographer_payment_settings:", settingsErr.message);
      }
    }
    const settings = settingsRows[0] || {
      deposit_percent: 30,
      bank_transfer_enabled: 0,
      bank_code: "",
      bank_name: "",
      bank_account_number: "",
      bank_account_name: "",
      momo_enabled: 0,
      momo_phone: "",
      momo_account_name: "",
      cash_enabled: 1,
    };
    const paymentDetailsAvailable = Boolean(booking.photographer_id) && ["confirmed", "in_progress", "completed"].includes(booking.status);
    const depositPercent = Number(settings.deposit_percent) || 30;
    const pendingDeposit = payments.find((payment) => payment.paymentType === "deposit" && payment.status === "pending");
    const hasPendingBankTransfer = payments.some((payment) => payment.status === "pending" && payment.paymentMethod === "bank_transfer");
    const hasPendingMomoTransfer = payments.some((payment) => payment.status === "pending" && payment.paymentMethod === "momo");
    const hasPendingCashPayment = payments.some((payment) => payment.status === "pending" && payment.paymentMethod === "cash");

    const packagePrice = Number(booking.package_price);
    const paidAmount = payments
      .filter((p) => p.status === "success")
      .reduce((acc, curr) => acc + Number(curr.amount), 0);
    const depositAmount = pendingDeposit
      ? Number(pendingDeposit.amount)
      : Math.round((packagePrice * depositPercent / 100) / 1000) * 1000;
    const remainingAmount = Math.max(0, packagePrice - paidAmount);

    let paymentStatus = "unpaid";
    if (paidAmount >= packagePrice) {
      paymentStatus = "fully_paid";
    } else if (payments.some((p) => p.paymentType === "deposit" && p.status === "success")) {
      paymentStatus = "deposit_paid";
    }

    const bankInfo = paymentDetailsAvailable && (Number(settings.bank_transfer_enabled) === 1 || hasPendingBankTransfer) ? {
      bankCode: settings.bank_code,
      bankName: settings.bank_name,
      accountNumber: settings.bank_account_number,
      accountName: settings.bank_account_name,
      transferContent: booking.booking_code,
    } : null;

    const momoInfo = paymentDetailsAvailable && (Number(settings.momo_enabled) === 1 || hasPendingMomoTransfer) ? {
      accountNumber: settings.momo_phone,
      accountName: settings.momo_account_name,
      transferContent: booking.booking_code,
    } : null;

    const paymentMethods = {
      bank_transfer: Boolean(bankInfo),
      momo: Boolean(momoInfo),
      cash: paymentDetailsAvailable && (Number(settings.cash_enabled) === 1 || hasPendingCashPayment),
      vnpay: paymentDetailsAvailable,
    };

    const nextPaymentType = paymentStatus === "unpaid" ? "deposit" : (paymentStatus === "deposit_paid" ? "final_balance" : null);
    const nextAmount = nextPaymentType === "deposit" ? depositAmount : (nextPaymentType === "final_balance" ? remainingAmount : 0);
    const vietqrUrl = nextAmount > 0 ? buildVietQrUrl(bankInfo, nextAmount, booking.booking_code) : "";

    return res.status(200).json({
      success: true,
      data: {
        bookingId: booking.booking_id,
        bookingCode: booking.booking_code,
        bookingStatus: booking.status,
        packageName: booking.package_name,
        clientName: booking.clientName,
        packagePrice,
        paidAmount,
        remainingAmount,
        depositPercent,
        depositAmount,
        paymentStatus,
        nextPaymentType,
        nextAmount,
        vietqrUrl,
        paymentMethods,
        bankInfo,
        momoInfo,
        payments: payments.map((p) => ({
          ...p,
          amount: Number(p.amount),
        })),
      },
    });
  } catch (error) {
    console.error("Lỗi khi tải thông tin thanh toán:", error);
    return res.status(500).json({
      success: false,
      message: "Lỗi hệ thống khi tải thông tin thanh toán.",
    });
  }
};

// Mô phỏng xác nhận thanh toán thành công trong môi trường phát triển
exports.simulatePaymentSuccess = async (req, res) => {
  try {
    if (process.env.NODE_ENV === "production" || process.env.ENABLE_PAYMENT_SIMULATION !== "true") {
      return res.status(403).json({
        success: false,
        message: "Mô phỏng thanh toán chỉ khả dụng khi được bật trong môi trường phát triển.",
      });
    }

    const paymentId = Number(req.params.paymentId);
    const userId = Number(req.auth.userId);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Mã giao dịch thanh toán không hợp lệ.",
      });
    }

    const [payments] = await db.execute(
      `SELECT p.payment_id, p.booking_id, p.status, b.user_id
       FROM payments p
       INNER JOIN bookings b ON b.booking_id = p.booking_id
       WHERE p.payment_id = ?`,
      [paymentId],
    );

    if (!payments.length) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy giao dịch thanh toán.",
      });
    }

    const currentPayment = payments[0];
    if (req.auth.role !== "client" || Number(currentPayment.user_id) !== userId) {
      return res.status(403).json({
        success: false,
        message: "Chỉ chủ đơn đặt lịch mới có thể mô phỏng thanh toán cho đơn này.",
      });
    }

    if (currentPayment.status === "success") {
      return res.status(200).json({
        success: true,
        message: "Giao dịch này đã được xác nhận thanh toán thành công trước đó.",
        data: { paymentId, status: "success" },
      });
    }

    if (currentPayment.status !== "pending") {
      return res.status(409).json({
        success: false,
        message: "Giao dịch không còn ở trạng thái chờ thanh toán.",
      });
    }

    const now = new Date();
    const [updateResult] = await db.execute(
      "UPDATE payments SET status = 'success', paid_at = ? WHERE payment_id = ? AND status = 'pending'",
      [now, paymentId],
    );
    if (updateResult.affectedRows !== 1) {
      return res.status(409).json({
        success: false,
        message: "Giao dịch đã được cập nhật hoặc không còn chờ thanh toán.",
      });
    }

    const io = req.app.get("io");
    if (io) {
      io.emit("payment_updated", {
        bookingId: currentPayment.booking_id,
        paymentId,
        status: "success",
      });
    }

    notifyPaymentSuccess({
      bookingId: currentPayment.booking_id,
      amount: currentPayment.amount,
      io,
    });

    return res.status(200).json({
      success: true,
      message: "Xác nhận thanh toán thành công!",
      data: {
        paymentId,
        bookingId: currentPayment.booking_id,
        status: "success",
        paidAt: now.toISOString(),
      },
    });
  } catch (error) {
    console.error("Lỗi xác nhận thanh toán:", error);
    return res.status(500).json({
      success: false,
      message: "Lỗi hệ thống khi xác nhận thanh toán.",
    });
  }
};

// Xác nhận thu tiền thủ công (tiền mặt/chuyển khoản trực tiếp cho thợ ảnh/admin)
// PATCH /api/payments/:paymentId/confirm-manual
exports.confirmManualPayment = async (req, res) => {
  try {
    const paymentId = Number(req.params.paymentId);
    const userId = Number(req.auth.userId);
    const userRole = req.auth.role;

    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Mã giao dịch thanh toán không hợp lệ.",
      });
    }

    const [payments] = await db.execute(
      `SELECT p.payment_id, p.booking_id, p.status, b.photographer_id
       FROM payments p
       INNER JOIN bookings b ON b.booking_id = p.booking_id
       WHERE p.payment_id = ?`,
      [paymentId],
    );

    if (!payments.length) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy giao dịch thanh toán.",
      });
    }

    const payment = payments[0];

    // Chỉ photographer của booking hoặc admin mới có quyền xác nhận
    let isAllowed = false;
    if (userRole === "admin") {
      isAllowed = true;
    } else if (userRole === "photographer") {
      const photographerId = await getPhotographerId(userId);
      if (photographerId && photographerId === payment.photographer_id) {
        isAllowed = true;
      }
    }

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: "Chỉ thợ ảnh phụ trách hoặc quản trị viên mới được xác nhận thanh toán thủ công.",
      });
    }

    const now = new Date();
    await db.execute(
      "UPDATE payments SET status = 'success', paid_at = ? WHERE payment_id = ?",
      [now, paymentId],
    );

    // Nếu đơn đang ở trạng thái pending, tự động xác nhận đơn khi đã nhận tiền cọc
    await db.execute(
      "UPDATE bookings SET status = 'confirmed' WHERE booking_id = ? AND status = 'pending'",
      [payment.booking_id],
    );

    const io = req.app.get("io");
    if (io) {
      io.emit("payment_updated", {
        bookingId: payment.booking_id,
        paymentId,
        status: "success",
      });
    }

    notifyPaymentSuccess({
      bookingId: payment.booking_id,
      amount: payment.amount,
      io,
    });

    return res.status(200).json({
      success: true,
      message: "Đã xác nhận thu tiền thành công.",
      data: {
        paymentId,
        bookingId: payment.booking_id,
        status: "success",
        paidAt: now.toISOString(),
      },
    });
  } catch (error) {
    console.error("Lỗi xác nhận thu tiền thủ công:", error);
    return res.status(500).json({
      success: false,
      message: "Lỗi hệ thống khi xác nhận thu tiền.",
    });
  }
};

// Ghi nhận trực tiếp khoản thu tiền mặt/chuyển khoản on-site (POST /api/payments/manual-collect)
exports.collectManualPayment = async (req, res) => {
  try {
    const { bookingId, paymentType, paymentMethod = "cash", notes = "" } = req.body;
    const userId = Number(req.auth.userId);
    const userRole = req.auth.role;

    if (!bookingId || !/^\d+$/.test(String(bookingId))) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const [bookings] = await db.execute(
      `SELECT b.booking_id, b.booking_code, b.user_id, b.photographer_id, b.status, p.price AS package_price
       FROM bookings b
       INNER JOIN packages p ON p.package_id = b.package_id
       WHERE b.booking_id = ?`,
      [Number(bookingId)],
    );

    if (!bookings.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy đơn đặt lịch." });
    }

    const booking = bookings[0];

    // Chỉ thợ của đơn hoặc admin
    let isAllowed = false;
    if (userRole === "admin") {
      isAllowed = true;
    } else if (userRole === "photographer") {
      const photographerId = await getPhotographerId(userId);
      if (photographerId && photographerId === booking.photographer_id) {
        isAllowed = true;
      }
    }

    if (!isAllowed) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền thu tiền cho đơn này." });
    }

    const [existingPayments] = await db.execute(
      "SELECT amount FROM payments WHERE booking_id = ? AND status = 'success'",
      [booking.booking_id],
    );
    const totalPaid = existingPayments.reduce((acc, curr) => acc + Number(curr.amount), 0);
    const packagePrice = Number(booking.package_price);
    const remainingAmount = Math.max(0, packagePrice - totalPaid);
    const depositAmount = Math.round((packagePrice * 0.3) / 1000) * 1000;

    let amount = 0;
    const chosenType = paymentType || (totalPaid === 0 ? "deposit" : "final_balance");

    if (chosenType === "deposit") {
      amount = depositAmount;
    } else {
      amount = remainingAmount;
    }

    if (amount <= 0) {
      return res.status(400).json({ success: false, message: "Đơn này đã được thanh toán đầy đủ." });
    }

    const transactionCode = `CASH-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const now = new Date();

    const [insertResult] = await db.execute(
      `INSERT INTO payments (booking_id, amount, payment_type, payment_method, transaction_code, status, paid_at)
       VALUES (?, ?, ?, ?, ?, 'success', ?)`,
      [booking.booking_id, amount, chosenType, paymentMethod, transactionCode, now],
    );

    const io = req.app.get("io");
    if (io) {
      io.emit("payment_updated", {
        bookingId: booking.booking_id,
        paymentId: insertResult.insertId,
        status: "success",
      });
    }

    notifyPaymentSuccess({
      bookingId: booking.booking_id,
      amount,
      io,
    });

    return res.status(201).json({
      success: true,
      message: `Đã ghi nhận thu ${chosenType === "deposit" ? "tiền cọc" : "tất toán"} thành công!`,
      data: {
        paymentId: insertResult.insertId,
        bookingId: booking.booking_id,
        amount,
        paymentType: chosenType,
        paymentMethod,
        transactionCode,
        status: "success",
        paidAt: now.toISOString(),
      },
    });
  } catch (error) {
    console.error("Lỗi khi ghi nhận thu tiền trực tiếp:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống khi thu tiền trực tiếp." });
  }
};

// Quản trị viên lấy danh sách toàn bộ giao dịch thanh toán (GET /api/payments/all)
exports.getAllPayments = async (req, res) => {
  try {
    if (req.auth.role !== "admin") {
      return res.status(403).json({ success: false, message: "Chỉ quản trị viên mới có quyền xem toàn bộ giao dịch." });
    }

    const [rows] = await db.execute(
      `SELECT
         p.payment_id AS paymentId,
         p.booking_id AS bookingId,
         p.amount,
         p.payment_type AS paymentType,
         p.payment_method AS paymentMethod,
         p.transaction_code AS transactionCode,
         p.status,
         p.paid_at AS paidAt,
         b.booking_code AS bookingCode,
         u.full_name AS clientName,
         pkg.package_name AS packageName
       FROM payments p
       INNER JOIN bookings b ON b.booking_id = p.booking_id
       INNER JOIN users u ON u.user_id = b.user_id
       INNER JOIN packages pkg ON pkg.package_id = b.package_id
       ORDER BY p.payment_id DESC
       LIMIT 100`,
    );

    return res.status(200).json({
      success: true,
      data: rows.map((r) => ({ ...r, amount: Number(r.amount) })),
    });
  } catch (error) {
    console.error("Lỗi tải danh sách thanh toán:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống khi tải danh sách thanh toán." });
  }
};

// Xử lý Webhook thanh toán tự động từ PayOS / Ngân hàng (POST /api/payments/payos-webhook)
exports.handlePayosWebhook = async (req, res) => {
  try {
    const { code, data, signature } = req.body || {};

    if (!data || !signature) {
      return res.status(400).json({
        success: false,
        message: "Dữ liệu Webhook không đầy đủ.",
      });
    }

    const isValid = payosService.verifyWebhookSignature(data, signature);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Chữ ký số Webhook không hợp lệ.",
      });
    }

    const orderCode = Number(data.orderCode);
    const amount = Number(data.amount);

    // Tìm giao dịch theo provider_order_code hoặc description
    let payments = [];
    try {
      [payments] = await db.execute(
        `SELECT payment_id, booking_id, amount, status, payment_type, payment_method, provider_order_code
         FROM payments
         WHERE provider_order_code = ? OR transaction_code = ?`,
        [orderCode, String(data.description || "").trim()],
      );
    } catch {
      [payments] = await db.execute(
        `SELECT payment_id, booking_id, amount, status, payment_type, payment_method
         FROM payments
         WHERE transaction_code = ?`,
        [String(data.description || "").trim()],
      );
    }

    if (!payments.length) {
      return res.status(404).json({
        success: false,
        message: `Không tìm thấy giao dịch tương ứng với orderCode: ${orderCode}`,
      });
    }

    const payment = payments[0];
    if (payment.status === "success") {
      return res.status(200).json({
        success: true,
        message: "Giao dịch đã được ghi nhận thành công trước đó.",
      });
    }

    const now = new Date();
    await db.execute(
      "UPDATE payments SET status = 'success', paid_at = ? WHERE payment_id = ?",
      [now, payment.payment_id],
    );

    const io = req.app.get("io");
    if (io) {
      io.emit("payment_updated", {
        bookingId: payment.booking_id,
        paymentId: payment.payment_id,
        status: "success",
        orderCode,
      });
    }

    await notifyPaymentSuccess({
      bookingId: payment.booking_id,
      amount: amount || payment.amount,
      io,
    });

    return res.status(200).json({
      success: true,
      message: "Webhook xử lý và khớp giao dịch thành công.",
      data: {
        paymentId: payment.payment_id,
        bookingId: payment.booking_id,
        status: "success",
        orderCode,
      },
    });
  } catch (error) {
    console.error("Lỗi khi xử lý PayOS Webhook:", error);
    return res.status(500).json({
      success: false,
      message: "Lỗi hệ thống khi xử lý Webhook thanh toán.",
    });
  }
};

// Lấy thông tin Hóa đơn điện tử / Biên lai giao dịch (GET /api/payments/:paymentId/invoice)
exports.getPaymentInvoice = async (req, res) => {
  try {
    const paymentId = Number(req.params.paymentId);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      return res.status(400).json({ success: false, message: "Mã thanh toán không hợp lệ." });
    }

    const userId = Number(req.auth.userId);
    const userRole = req.auth.role;

    const [rows] = await db.execute(
      `SELECT
         p.payment_id AS paymentId,
         p.booking_id AS bookingId,
         p.amount,
         p.payment_type AS paymentType,
         p.payment_method AS paymentMethod,
         p.transaction_code AS transactionCode,
         p.status,
         p.paid_at AS paidAt,
         b.booking_code AS bookingCode,
         b.booking_date AS bookingDate,
         b.start_time AS startTime,
         b.location,
         b.user_id AS clientId,
         b.photographer_id AS photographerId,
         pkg.package_name AS packageName,
         pkg.price AS packagePrice,
         client.full_name AS clientName,
         client.phone AS clientPhone,
         client.email AS clientEmail,
         photoUser.full_name AS photographerName,
         photoUser.phone AS photographerPhone
       FROM payments p
       INNER JOIN bookings b ON b.booking_id = p.booking_id
       INNER JOIN packages pkg ON pkg.package_id = b.package_id
       INNER JOIN users client ON client.user_id = b.user_id
       LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
       LEFT JOIN users photoUser ON photoUser.user_id = pp.user_id
       WHERE p.payment_id = ?`,
      [paymentId],
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy thông tin hóa đơn." });
    }

    const inv = rows[0];

    // Phân quyền
    const photographerIdOfUser = await getPhotographerId(userId);
    const isOwnerClient = inv.clientId === userId;
    const isOwnerPhoto = photographerIdOfUser && photographerIdOfUser === inv.photographerId;
    if (userRole !== "admin" && !isOwnerClient && !isOwnerPhoto) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền xem hóa đơn này." });
    }

    const invoiceData = {
      invoiceNumber: `INV-${String(inv.paymentId).padStart(6, "0")}`,
      paymentId: inv.paymentId,
      bookingId: inv.bookingId,
      bookingCode: inv.bookingCode,
      bookingDate: inv.bookingDate,
      startTime: inv.startTime,
      location: inv.location,
      packageName: inv.packageName,
      packagePrice: Number(inv.packagePrice) || 0,
      amount: Number(inv.amount) || 0,
      paymentType: inv.paymentType,
      paymentMethod: inv.paymentMethod,
      transactionCode: inv.transactionCode,
      status: inv.status,
      paidAt: inv.paidAt,
      issuedAt: new Date().toISOString(),
      client: {
        name: inv.clientName,
        phone: inv.clientPhone,
        email: inv.clientEmail,
      },
      photographer: {
        name: inv.photographerName || "Chưa phân công",
        phone: inv.photographerPhone || "",
      },
    };

    return res.status(200).json({
      success: true,
      data: invoiceData,
    });
  } catch (error) {
    console.error("Lỗi khi lấy hóa đơn thanh toán:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống khi tải hóa đơn." });
  }
};

// Lấy hóa đơn trực tiếp từ đơn đặt lịch (GET /api/bookings/:bookingId/invoice)
exports.getBookingInvoice = async (req, res) => {
  try {
    const bookingId = Number(req.params.bookingId);
    const userId = Number(req.auth.userId);
    const userRole = req.auth.role;

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    // 1. Tìm bản ghi payment thành công hoặc mới nhất của đơn
    const [rows] = await db.execute(
      `SELECT
         p.payment_id AS paymentId,
         p.booking_id AS bookingId,
         p.amount,
         p.payment_type AS paymentType,
         p.payment_method AS paymentMethod,
         p.transaction_code AS transactionCode,
         p.status,
         p.paid_at AS paidAt,
         b.booking_code AS bookingCode,
         b.booking_date AS bookingDate,
         b.start_time AS startTime,
         b.location,
         b.user_id AS clientId,
         b.photographer_id AS photographerId,
         pkg.package_name AS packageName,
         pkg.price AS packagePrice,
         client.full_name AS clientName,
         client.phone AS clientPhone,
         client.email AS clientEmail,
         photoUser.full_name AS photographerName,
         photoUser.phone AS photographerPhone
       FROM payments p
       INNER JOIN bookings b ON b.booking_id = p.booking_id
       INNER JOIN packages pkg ON pkg.package_id = b.package_id
       INNER JOIN users client ON client.user_id = b.user_id
       LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
       LEFT JOIN users photoUser ON photoUser.user_id = pp.user_id
       WHERE b.booking_id = ?
       ORDER BY (p.status = 'success') DESC, p.payment_id DESC
       LIMIT 1`,
      [bookingId],
    );

    let inv = rows[0];

    // 2. Nếu đơn chưa có record trong payments, lấy trực tiếp từ bookings
    if (!inv) {
      const [bookingRows] = await db.execute(
        `SELECT
           b.booking_id AS bookingId,
           b.booking_code AS bookingCode,
           b.booking_date AS bookingDate,
           b.start_time AS startTime,
           b.location,
           b.user_id AS clientId,
           b.photographer_id AS photographerId,
           pkg.package_name AS packageName,
           pkg.price AS packagePrice,
           client.full_name AS clientName,
           client.phone AS clientPhone,
           client.email AS clientEmail,
           photoUser.full_name AS photographerName,
           photoUser.phone AS photographerPhone
         FROM bookings b
         INNER JOIN packages pkg ON pkg.package_id = b.package_id
         INNER JOIN users client ON client.user_id = b.user_id
         LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
         LEFT JOIN users photoUser ON photoUser.user_id = pp.user_id
         WHERE b.booking_id = ?`,
        [bookingId],
      );

      if (!bookingRows.length) {
        return res.status(404).json({ success: false, message: "Không tìm thấy đơn đặt lịch." });
      }

      const b = bookingRows[0];
      inv = {
        paymentId: 0,
        bookingId: b.bookingId,
        amount: Number(b.packagePrice) || 0,
        paymentType: "deposit",
        paymentMethod: "bank_transfer",
        transactionCode: "CHƯA_GHI_NHẬN",
        status: "pending",
        paidAt: null,
        bookingCode: b.bookingCode,
        bookingDate: b.bookingDate,
        startTime: b.startTime,
        location: b.location,
        clientId: b.clientId,
        photographerId: b.photographerId,
        packageName: b.packageName,
        packagePrice: b.packagePrice,
        clientName: b.clientName,
        clientPhone: b.clientPhone,
        clientEmail: b.clientEmail,
        photographerName: b.photographerName,
        photographerPhone: b.photographerPhone,
      };
    }

    // Phân quyền
    const photographerIdOfUser = await getPhotographerId(userId);
    const isOwnerClient = inv.clientId === userId;
    const isOwnerPhoto = photographerIdOfUser && photographerIdOfUser === inv.photographerId;
    if (userRole !== "admin" && !isOwnerClient && !isOwnerPhoto) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền xem hóa đơn này." });
    }

    const invoiceData = {
      invoiceNumber: `INV-${String(inv.paymentId || inv.bookingId).padStart(6, "0")}`,
      paymentId: inv.paymentId,
      bookingId: inv.bookingId,
      bookingCode: inv.bookingCode,
      bookingDate: inv.bookingDate,
      startTime: inv.startTime,
      location: inv.location,
      packageName: inv.packageName,
      packagePrice: Number(inv.packagePrice) || 0,
      amount: Number(inv.amount) || 0,
      paymentType: inv.paymentType,
      paymentMethod: inv.paymentMethod,
      transactionCode: inv.transactionCode,
      status: inv.status,
      paidAt: inv.paidAt,
      issuedAt: new Date().toISOString(),
      client: {
        name: inv.clientName,
        phone: inv.clientPhone,
        email: inv.clientEmail,
      },
      photographer: {
        name: inv.photographerName || "Chưa phân công",
        phone: inv.photographerPhone || "",
      },
    };

    return res.status(200).json({ success: true, data: invoiceData });
  } catch (error) {
    console.error("Lỗi khi lấy hóa đơn booking:", error);
    return res.status(500).json({ success: false, message: "Lỗi hệ thống khi tải hóa đơn." });
  }
};

// Mô phỏng Webhook tự động khớp tiền cho môi trường thử nghiệm (POST /api/payments/:paymentId/simulate-webhook)
exports.simulateWebhookSuccess = async (req, res) => {
  try {
    const paymentId = Number(req.params.paymentId);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      return res.status(400).json({ success: false, message: "Mã thanh toán không hợp lệ." });
    }

    let payments = [];
    try {
      [payments] = await db.execute(
        "SELECT payment_id, booking_id, amount, status, provider_order_code, transaction_code FROM payments WHERE payment_id = ?",
        [paymentId],
      );
    } catch {
      [payments] = await db.execute(
        "SELECT payment_id, booking_id, amount, status, transaction_code FROM payments WHERE payment_id = ?",
        [paymentId],
      );
    }

    if (!payments.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy giao dịch." });
    }

    const payment = payments[0];
    const orderCode = payment.provider_order_code || Number(Date.now().toString().slice(-8));

    const mockPayload = payosService.createMockWebhookPayload({
      orderCode,
      amount: payment.amount,
      description: payment.transaction_code || `PAY_${payment.payment_id}`,
    });

    req.body = mockPayload;
    return exports.handlePayosWebhook(req, res);
  } catch (err) {
    console.error("Lỗi mô phỏng Webhook:", err);
    return res.status(500).json({ success: false, message: "Lỗi mô phỏng Webhook." });
  }
};
