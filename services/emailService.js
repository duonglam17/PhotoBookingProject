const nodemailer = require("nodemailer");

function getTransporter() {
  if (
    process.env.NODE_ENV === "test" ||
    process.env.NODE_TEST_CONTEXT ||
    process.execArgv.includes("--test")
  ) {
    return null;
  }
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) {
    return null;
  }
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || "false").toLowerCase() === "true",
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASSWORD,
    },
  });
}

function emailWrapper(title, contentHtml) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f7f9fa; margin: 0; padding: 20px; color: #333; }
    .email-container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.06); }
    .email-header { background: linear-gradient(135deg, #ff6b00, #ff8800); padding: 24px; text-align: center; color: #ffffff; }
    .email-header h1 { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: 0.5px; }
    .email-header p { margin: 6px 0 0 0; font-size: 13px; opacity: 0.9; }
    .email-body { padding: 30px 24px; line-height: 1.6; }
    .email-title { font-size: 18px; font-weight: 700; color: #222; margin-top: 0; margin-bottom: 16px; }
    .info-box { background: #fafafa; border: 1px solid #eaeaea; border-radius: 8px; padding: 16px; margin: 20px 0; }
    .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 14px; }
    .info-row:last-child { border-bottom: none; }
    .info-label { color: #777; font-weight: 500; }
    .info-value { color: #222; font-weight: 600; text-align: right; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; }
    .badge-success { background: #e8f5e9; color: #2e7d32; }
    .badge-warning { background: #fff8e1; color: #f57f17; }
    .badge-danger { background: #ffebee; color: #c62828; }
    .email-footer { background: #fdfdfd; border-top: 1px solid #eeeeee; padding: 18px 24px; text-align: center; font-size: 12px; color: #888; }
    .btn { display: inline-block; padding: 12px 24px; background: #ff6b00; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; margin-top: 15px; }
  </style>
</head>
<body>
  <div class="email-container">
    <div class="email-header">
      <h1>PDUN.FOTO</h1>
      <p>Nền tảng Đặt lịch Chụp ảnh Chuyên nghiệp</p>
    </div>
    <div class="email-body">
      <h2 class="email-title">${title}</h2>
      ${contentHtml}
    </div>
    <div class="email-footer">
      <p>Email này được gửi tự động từ hệ thống PDUN.FOTO. Vui lòng không phản hồi trực tiếp vào địa chỉ này.</p>
      <p>&copy; ${new Date().getFullYear()} PDUN.FOTO. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
  `;
}

async function sendMail({ to, subject, html, text }) {
  if (!to) return { success: false, message: "Thiếu địa chỉ email người nhận." };

  const transporter = getTransporter();
  const from = process.env.EMAIL_FROM || '"PDUN.FOTO" <no-reply@pdunfoto.vn>';

  if (!transporter) {
    // Chế độ mô phỏng tự động khi chưa cấu hình SMTP
    console.log(`[EMAIL SIMULATION] Đến: ${to} | Tiêu đề: ${subject}`);
    return {
      success: true,
      simulated: true,
      messageId: `sim_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    };
  }

  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text: text || "Vui lòng mở email trong trình duyệt hỗ trợ HTML.",
      html,
    });
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[EMAIL ERROR] Gửi tới ${to} thất bại:`, err.message);
    return { success: false, error: err.message };
  }
}

// 1. Thông báo đặt lịch mới
async function sendBookingCreatedEmail({
  clientEmail,
  clientName,
  photographerEmail,
  photographerName,
  bookingCode,
  bookingDate,
  startTime,
  packageName,
  location,
}) {
  const commonInfo = `
    <div class="info-box">
      <div class="info-row"><span class="info-label">Mã đơn đặt lịch:</span><span class="info-value"><strong>${bookingCode}</strong></span></div>
      <div class="info-row"><span class="info-label">Gói dịch vụ:</span><span class="info-value">${packageName || "Gói tiêu chuẩn"}</span></div>
      <div class="info-row"><span class="info-label">Ngày chụp:</span><span class="info-value">${bookingDate}</span></div>
      <div class="info-row"><span class="info-label">Giờ chụp:</span><span class="info-value">${startTime}</span></div>
      <div class="info-row"><span class="info-label">Địa điểm:</span><span class="info-value">${location}</span></div>
      <div class="info-row"><span class="info-label">Trạng thái:</span><span class="info-value"><span class="badge badge-warning">Chờ thợ xác nhận</span></span></div>
    </div>
  `;

  // Gửi cho khách hàng
  if (clientEmail) {
    const clientHtml = emailWrapper(
      "Yêu cầu đặt lịch của bạn đã được ghi nhận!",
      `
        <p>Xin chào <strong>${clientName || "Quý khách"}</strong>,</p>
        <p>Cảm ơn bạn đã lựa chọn đặt lịch chụp ảnh trên hệ thống PDUN.FOTO. Yêu cầu của bạn đã được chuyển tới nhiếp ảnh gia <strong>${photographerName || "Nhiếp ảnh gia"}</strong>.</p>
        ${commonInfo}
        <p>Thợ ảnh sẽ xem xét yêu cầu và phản hồi trong thời gian sớm nhất. Hệ thống sẽ thông báo ngay cho bạn khi đơn được xác nhận!</p>
      `
    );
    sendMail({
      to: clientEmail,
      subject: `[PDUN.FOTO] Xác nhận yêu cầu đặt lịch #${bookingCode}`,
      html: clientHtml,
    }).catch(() => {});
  }

  // Gửi cho thợ ảnh
  if (photographerEmail) {
    const photogHtml = emailWrapper(
      "Bạn vừa có một yêu cầu đặt lịch mới!",
      `
        <p>Xin chào <strong>${photographerName || "Nhiếp ảnh gia"}</strong>,</p>
        <p>Bạn vừa nhận được một yêu cầu đặt lịch chụp ảnh mới từ khách hàng <strong>${clientName || "Khách hàng"}</strong>.</p>
        ${commonInfo}
        <p>Vui lòng đăng nhập vào hệ thống để kiểm tra lịch trình và xác nhận buổi chụp.</p>
      `
    );
    sendMail({
      to: photographerEmail,
      subject: `[PDUN.FOTO] Có yêu cầu đặt lịch mới #${bookingCode}`,
      html: photogHtml,
    }).catch(() => {});
  }
}

// 2. Thông báo thợ đã xác nhận lịch chụp
async function sendBookingConfirmedEmail({
  clientEmail,
  clientName,
  photographerName,
  bookingCode,
  bookingDate,
  startTime,
  depositAmount,
  depositPercent,
}) {
  if (!clientEmail) return;

  const formattedDeposit = depositAmount
    ? Number(depositAmount).toLocaleString("vi-VN") + " VNĐ"
    : "Theo thỏa thuận";

  const content = `
    <p>Xin chào <strong>${clientName || "Quý khách"}</strong>,</p>
    <p>Tin vui! Nhiếp ảnh gia <strong>${photographerName || "Nhiếp ảnh gia"}</strong> đã chính thức xác nhận buổi chụp theo yêu cầu của bạn.</p>
    <div class="info-box">
      <div class="info-row"><span class="info-label">Mã đơn đặt lịch:</span><span class="info-value"><strong>${bookingCode}</strong></span></div>
      <div class="info-row"><span class="info-label">Thời gian chụp:</span><span class="info-value">${startTime} ngày ${bookingDate}</span></div>
      <div class="info-row"><span class="info-label">Số tiền cọc cần thanh toán:</span><span class="info-value" style="color: #ff6b00; font-size: 16px;">${formattedDeposit} (${depositPercent || 30}%)</span></div>
      <div class="info-row"><span class="info-label">Trạng thái:</span><span class="info-value"><span class="badge badge-success">Đã xác nhận</span></span></div>
    </div>
    <p>Để hoàn tất việc giữ lịch, vui lòng truy cập trang <em>Lịch của tôi</em> để tiến hành thanh toán tiền cọc qua VietQR / Chuyển khoản ngân hàng.</p>
  `;

  const html = emailWrapper("Buổi chụp của bạn đã được xác nhận!", content);
  sendMail({
    to: clientEmail,
    subject: `[PDUN.FOTO] Buổi chụp #${bookingCode} đã được xác nhận`,
    html,
  }).catch(() => {});
}

// 3. Thông báo thanh toán thành công
async function sendPaymentSuccessEmail({
  clientEmail,
  clientName,
  photographerEmail,
  photographerName,
  bookingCode,
  amount,
  paymentType,
  transactionCode,
}) {
  const formattedAmount = Number(amount || 0).toLocaleString("vi-VN") + " VNĐ";
  const typeText = paymentType === "deposit" ? "Đặt cọc (Tạm ứng)" : "Tất toán số dư";

  const content = `
    <div class="info-box">
      <div class="info-row"><span class="info-label">Mã đơn:</span><span class="info-value"><strong>${bookingCode}</strong></span></div>
      <div class="info-row"><span class="info-label">Loại thanh toán:</span><span class="info-value">${typeText}</span></div>
      <div class="info-row"><span class="info-label">Số tiền đã trả:</span><span class="info-value" style="color: #2e7d32; font-size: 16px;"><strong>${formattedAmount}</strong></span></div>
      <div class="info-row"><span class="info-label">Mã giao dịch:</span><span class="info-value">${transactionCode || "Hệ thống tự động"}</span></div>
      <div class="info-row"><span class="info-label">Trạng thái:</span><span class="info-value"><span class="badge badge-success">Thành công</span></span></div>
    </div>
  `;

  if (clientEmail) {
    const clientHtml = emailWrapper(
      "Xác nhận thanh toán thành công!",
      `
        <p>Xin chào <strong>${clientName || "Quý khách"}</strong>,</p>
        <p>Hệ thống PDUN.FOTO đã ghi nhận khoản thanh toán của bạn thành công.</p>
        ${content}
        <p>Bạn có thể vào trang <em>Lịch của tôi</em> để xem chi tiết và in Hóa đơn điện tử bất kỳ lúc nào.</p>
      `
    );
    sendMail({
      to: clientEmail,
      subject: `[PDUN.FOTO] Xác nhận thanh toán thành công #${bookingCode}`,
      html: clientHtml,
    }).catch(() => {});
  }

  if (photographerEmail) {
    const photogHtml = emailWrapper(
      "Khách hàng đã thanh toán thành công!",
      `
        <p>Xin chào <strong>${photographerName || "Nhiếp ảnh gia"}</strong>,</p>
        <p>Khách hàng <strong>${clientName || "Khách hàng"}</strong> đã hoàn tất thanh toán cho đơn #${bookingCode}.</p>
        ${content}
      `
    );
    sendMail({
      to: photographerEmail,
      subject: `[PDUN.FOTO] Đã nhận thanh toán từ khách #${bookingCode}`,
      html: photogHtml,
    }).catch(() => {});
  }
}

// 4. Thông báo hủy lịch chụp
async function sendBookingCancelledEmail({
  recipientEmail,
  recipientName,
  bookingCode,
  reason,
  cancelledBy,
}) {
  if (!recipientEmail) return;

  const actor = cancelledBy === "client" ? "Khách hàng" : "Nhiếp ảnh gia";
  const content = `
    <p>Xin chào <strong>${recipientName || "Quý khách"}</strong>,</p>
    <p>Buổi chụp với mã đơn <strong>#${bookingCode}</strong> đã bị hủy bởi <strong>${actor}</strong>.</p>
    <div class="info-box">
      <div class="info-row"><span class="info-label">Mã đơn:</span><span class="info-value"><strong>${bookingCode}</strong></span></div>
      <div class="info-row"><span class="info-label">Người hủy:</span><span class="info-value">${actor}</span></div>
      <div class="info-row"><span class="info-label">Lý do hủy:</span><span class="info-value" style="color: #c62828;">${reason || "Không có lý do cụ thể"}</span></div>
      <div class="info-row"><span class="info-label">Trạng thái:</span><span class="info-value"><span class="badge badge-danger">Đã hủy</span></span></div>
    </div>
    <p>Khung thời gian này đã được giải phóng trên hệ thống. Cảm ơn bạn đã luôn đồng hành cùng PDUN.FOTO.</p>
  `;

  const html = emailWrapper("Thông báo hủy đơn đặt lịch chụp", content);
  sendMail({
    to: recipientEmail,
    subject: `[PDUN.FOTO] Thông báo hủy buổi chụp #${bookingCode}`,
    html,
  }).catch(() => {});
}

// 5. Thông báo thợ đã tải lên ảnh demo để khách chọn lọc (Photo Proofing)
async function sendProofingReadyEmail({
  clientEmail,
  clientName,
  photographerName,
  bookingCode,
  photoCount,
  maxSelect,
}) {
  if (!clientEmail) return;

  const limitText = maxSelect > 0 ? `${maxSelect} ảnh` : "Không giới hạn";
  const content = `
    <p>Xin chào <strong>${clientName || "Quý khách"}</strong>,</p>
    <p>Nhiếp ảnh gia <strong>${photographerName || "Nhiếp ảnh gia"}</strong> vừa tải lên bộ ảnh demo cho buổi chụp <strong>#${bookingCode}</strong>.</p>
    <div class="info-box">
      <div class="info-row"><span class="info-label">Mã đơn:</span><span class="info-value"><strong>${bookingCode}</strong></span></div>
      <div class="info-row"><span class="info-label">Số ảnh demo tải lên:</span><span class="info-value">${photoCount} ảnh</span></div>
      <div class="info-row"><span class="info-label">Hạn mức chọn sửa theo gói:</span><span class="info-value" style="color: #ff6b00;"><strong>${limitText}</strong></span></div>
    </div>
    <p>Hãy truy cập trang <em>Lịch của tôi</em>, mở mục <strong>Chọn ảnh sửa</strong> để thả tim chọn những bức ảnh ưng ý nhất và để lại ghi chú chỉnh sửa chi tiết cho thợ ảnh nhé!</p>
  `;

  const html = emailWrapper("Ảnh demo đã sẵn sàng để bạn chọn sửa!", content);
  sendMail({
    to: clientEmail,
    subject: `[PDUN.FOTO] Mời bạn chọn ảnh chỉnh sửa cho đơn #${bookingCode}`,
    html,
  }).catch(() => {});
}

// 6. Thông báo khách hàng đã chốt danh sách ảnh chọn sửa
async function sendProofingSubmittedEmail({
  photographerEmail,
  photographerName,
  clientName,
  bookingCode,
  selectedCount,
  selectedLabels,
  summaryNote,
}) {
  if (!photographerEmail) return;

  const previewList = (selectedLabels || []).slice(0, 15).join(", ");
  const extraCount = (selectedLabels || []).length > 15 ? ` ... và ${(selectedLabels || []).length - 15} ảnh khác` : "";

  const content = `
    <p>Xin chào <strong>${photographerName || "Nhiếp ảnh gia"}</strong>,</p>
    <p>Khách hàng <strong>${clientName || "Khách hàng"}</strong> vừa chốt danh sách ảnh cần chỉnh sửa cho buổi chụp <strong>#${bookingCode}</strong>.</p>
    <div class="info-box">
      <div class="info-row"><span class="info-label">Mã đơn:</span><span class="info-value"><strong>${bookingCode}</strong></span></div>
      <div class="info-row"><span class="info-label">Tổng số ảnh đã chọn:</span><span class="info-value" style="color: #2e7d32;"><strong>${selectedCount} ảnh</strong></span></div>
      <div class="info-row"><span class="info-label">Danh sách mã ảnh:</span><span class="info-value">${previewList || "Xem trong hệ thống"}${extraCount}</span></div>
      ${summaryNote ? `<div class="info-row"><span class="info-label">Ghi chú chung:</span><span class="info-value">${summaryNote}</span></div>` : ""}
    </div>
    <p>Bạn có thể đăng nhập vào <em>Lịch chụp của tôi</em> để xem chi tiết từng ghi chú trên ảnh và copy danh sách tên file lọc nhanh trên Lightroom!</p>
  `;

  const html = emailWrapper("Khách hàng đã chốt danh sách ảnh sửa!", content);
  sendMail({
    to: photographerEmail,
    subject: `[PDUN.FOTO] Khách đã chốt ${selectedCount} ảnh sửa - Đơn #${bookingCode}`,
    html,
  }).catch(() => {});
}

// 7. Thông báo thợ đã đẩy ảnh mới lên trang cá nhân của khách hàng
async function sendClientGalleryUpdatedEmail({
  clientEmail,
  clientName,
  photographerName,
  albumTitle,
  photoCount,
}) {
  if (!clientEmail) return;

  const content = `
    <p>Xin chào <strong>${clientName || "Quý khách"}</strong>,</p>
    <p>Nhiếp ảnh gia <strong>${photographerName || "Nhiếp ảnh gia"}</strong> vừa gửi tặng <strong>${photoCount} bức ảnh mới</strong> lên trang cá nhân của bạn trên PDUN.FOTO!</p>
    <div class="info-box">
      <div class="info-row"><span class="info-label">Tên Album:</span><span class="info-value"><strong>${albumTitle || "Bộ ảnh kỷ niệm"}</strong></span></div>
      <div class="info-row"><span class="info-label">Số lượng ảnh mới:</span><span class="info-value" style="color: #ff6b00;"><strong>${photoCount} ảnh</strong></span></div>
      <div class="info-row"><span class="info-label">Nhiếp ảnh gia:</span><span class="info-value">${photographerName || "PDUN.FOTO"}</span></div>
    </div>
    <p>Hãy truy cập mục <em>Trang cá nhân & Album ảnh</em> để chiêm ngưỡng, tích chọn tối đa <strong>10 ảnh yêu thích</strong> và để lại ghi chú chỉnh sửa cho từng ảnh nhé!</p>
  `;

  const html = emailWrapper("Bạn vừa nhận được bộ ảnh mới trên trang cá nhân!", content);
  sendMail({
    to: clientEmail,
    subject: `[PDUN.FOTO] ${photographerName || "Nhiếp ảnh gia"} đã đẩy ${photoCount} ảnh vào Album "${albumTitle || "Bộ ảnh kỷ niệm"}"`,
    html,
  }).catch(() => {});
}

// 8. Thông báo khách hàng đã gửi danh sách ảnh yêu thích & ghi chú sửa trong Album cá nhân
async function sendClientAlbumSelectionEmail({
  photographerEmail,
  photographerName,
  clientName,
  albumTitle,
  selectedPhotos,
}) {
  if (!photographerEmail) return;

  const listHtml = (selectedPhotos || [])
    .slice(0, 10)
    .map((p, idx) => `<li><strong>Ảnh #${idx + 1} (${p.fileName || p.photoId}):</strong> ${p.editNote ? p.editNote : "<em>Không có ghi chú thêm</em>"}</li>`)
    .join("");

  const content = `
    <p>Xin chào <strong>${photographerName || "Nhiếp ảnh gia"}</strong>,</p>
    <p>Khách hàng <strong>${clientName || "Khách hàng"}</strong> đã hoàn tất tích chọn <strong>${(selectedPhotos || []).length} ảnh yêu thích</strong> cần chỉnh sửa trong Album <strong>"${albumTitle || "Bộ ảnh kỷ niệm"}"</strong>.</p>
    <div class="info-box">
      <div style="font-weight:700; margin-bottom:8px;">Danh sách ảnh & Ghi chú chỉnh sửa của khách:</div>
      <ul style="margin:0; padding-left:18px; line-height:1.6;">${listHtml}</ul>
    </div>
    <p>Hãy mở mục <em>Đẩy ảnh cho khách</em> trên hệ thống để xem ảnh trực tiếp và tiến hành hậu kỳ theo ghi chú của khách!</p>
  `;

  const html = emailWrapper("Khách đã gửi danh sách ảnh yêu thích cần chỉnh sửa!", content);
  sendMail({
    to: photographerEmail,
    subject: `[PDUN.FOTO] ${clientName || "Khách hàng"} đã chọn ${(selectedPhotos || []).length} ảnh sửa trong Album "${albumTitle || "Bộ ảnh kỷ niệm"}"`,
    html,
  }).catch(() => {});
}

// 9. Thông báo đề xuất dời lịch thông minh do thời tiết
async function sendRescheduleProposedEmail({
  recipientEmail,
  recipientName,
  proposerName,
  bookingCode,
  oldDate,
  oldTime,
  proposedDate,
  proposedTime,
  weatherReason,
  suitabilityScore,
}) {
  if (!recipientEmail) return;

  const content = `
    <p>Xin chào <strong>${recipientName || "Quý khách"}</strong>,</p>
    <p><strong>${proposerName || "Đối tác"}</strong> vừa gửi đề xuất dời lịch buổi chụp <strong>#${bookingCode}</strong> sang khung giờ có thời tiết thuận lợi hơn:</p>
    <div class="info-box">
      <div class="info-row"><span class="info-label">Lịch cũ:</span><span class="info-value">${oldDate} lúc ${String(oldTime).slice(0, 5)}</span></div>
      <div class="info-row"><span class="info-label">Lịch mới đề xuất:</span><span class="info-value" style="color: #2e7d32;"><strong>${proposedDate} lúc ${String(proposedTime).slice(0, 5)}</strong></span></div>
      ${suitabilityScore ? `<div class="info-row"><span class="info-label">Điểm thời tiết & ánh sáng:</span><span class="info-value"><strong>${suitabilityScore}/100 điểm</strong></span></div>` : ""}
      ${weatherReason ? `<div class="info-row"><span class="info-label">Lý do:</span><span class="info-value">${weatherReason}</span></div>` : ""}
    </div>
    <p>Hãy đăng nhập vào hệ thống PDUN.FOTO để bấm <strong>Chấp nhận</strong> hoặc <strong>Từ chối</strong> đề xuất dời lịch này chỉ với 1 click!</p>
  `;

  const html = emailWrapper("Đề xuất dời lịch buổi chụp theo thời tiết", content);
  sendMail({
    to: recipientEmail,
    subject: `[PDUN.FOTO] Đề xuất dời lịch đơn #${bookingCode} sang ${proposedDate}`,
    html,
  }).catch(() => {});
}

// 10. Thông báo kết quả phản hồi đề xuất dời lịch
async function sendRescheduleRespondedEmail({
  recipientEmail,
  recipientName,
  responderName,
  bookingCode,
  accepted,
  proposedDate,
  proposedTime,
}) {
  if (!recipientEmail) return;

  const statusBadge = accepted
    ? '<span class="badge badge-success">Đã chấp nhận & cập nhật lịch mới</span>'
    : '<span class="badge badge-danger">Đã từ chối (giữ nguyên lịch cũ)</span>';

  const content = `
    <p>Xin chào <strong>${recipientName || "Quý khách"}</strong>,</p>
    <p><strong>${responderName || "Đối tác"}</strong> đã phản hồi đề xuất dời lịch cho buổi chụp <strong>#${bookingCode}</strong>:</p>
    <div class="info-box">
      <div class="info-row"><span class="info-label">Kết quả:</span><span class="info-value">${statusBadge}</span></div>
      <div class="info-row"><span class="info-label">${accepted ? "Thời gian chụp mới:" : "Lịch đề xuất:"}</span><span class="info-value"><strong>${proposedDate} lúc ${String(proposedTime).slice(0, 5)}</strong></span></div>
    </div>
  `;

  const html = emailWrapper(accepted ? "Lịch chụp đã được dời thành công!" : "Phản hồi đề xuất dời lịch", content);
  sendMail({
    to: recipientEmail,
    subject: `[PDUN.FOTO] ${accepted ? "Đã chốt lịch mới" : "Từ chối dời lịch"} - Đơn #${bookingCode}`,
    html,
  }).catch(() => {});
}

module.exports = {
  sendMail,
  sendBookingCreatedEmail,
  sendBookingConfirmedEmail,
  sendPaymentSuccessEmail,
  sendBookingCancelledEmail,
  sendProofingReadyEmail,
  sendProofingSubmittedEmail,
  sendClientGalleryUpdatedEmail,
  sendClientAlbumSelectionEmail,
  sendRescheduleProposedEmail,
  sendRescheduleRespondedEmail,
};
