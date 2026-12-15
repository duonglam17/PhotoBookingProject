(() => {
  const bookingList = document.getElementById('bookingList');
  const listStatus = document.getElementById('listStatus');
  const filterButtons = [...document.querySelectorAll('[data-status]')];
  const calendarContainer = document.getElementById('bookingCalendarContainer');

  // DOM Elements - Cancel Modal
  const cancelBookingModal = document.getElementById('cancelBookingModal');
  const cancelModalCloseBtn = document.getElementById('cancelModalCloseBtn');
  const cancelModalCancelBtn = document.getElementById('cancelModalCancelBtn');
  const cancelModalConfirmBtn = document.getElementById('cancelModalConfirmBtn');
  const cancelModalBookingCode = document.getElementById('cancelModalBookingCode');
  const cancelModalPackageName = document.getElementById('cancelModalPackageName');
  const cancelModalBookingDate = document.getElementById('cancelModalBookingDate');
  const cancelBookingReasonInput = document.getElementById('cancelBookingReasonInput');
  const cancelReasonError = document.getElementById('cancelReasonError');
  const cancelReasonCharCount = document.getElementById('cancelReasonCharCount');
  const toastEl = document.getElementById('toast');

  // DOM Elements - Invoice Modal
  const invoiceModal = document.getElementById('invoiceModal');
  const invoiceModalCloseBtn = document.getElementById('invoiceModalCloseBtn');
  const invoiceModalCloseFooterBtn = document.getElementById('invoiceModalCloseFooterBtn');
  const invoicePrintBtn = document.getElementById('invoicePrintBtn');

  // DOM Elements - Payment Modal
  const paymentModal = document.getElementById('paymentModal');
  const payModalCloseBtn = document.getElementById('payModalCloseBtn');
  const payModalCloseFooterBtn = document.getElementById('payModalCloseFooterBtn');
  const payModalSimulateSuccessBtn = document.getElementById('payModalSimulateSuccessBtn');
  const payModalBookingCode = document.getElementById('payModalBookingCode');
  const payModalPackageName = document.getElementById('payModalPackageName');
  const payModalPackagePrice = document.getElementById('payModalPackagePrice');
  const payModalPaidAmount = document.getElementById('payModalPaidAmount');
  const payModalRemainingAmount = document.getElementById('payModalRemainingAmount');
  const payProgressBarFill = document.getElementById('payProgressBarFill');
  const payMilestoneDeposit = document.getElementById('payMilestoneDeposit');
  const payMilestoneFinal = document.getElementById('payMilestoneFinal');
  const payTypeSelectorBlock = document.getElementById('payTypeSelectorBlock');
  const payTypeDepositRadio = document.getElementById('payTypeDepositRadio');
  const payTypeBalanceRadio = document.getElementById('payTypeBalanceRadio');
  const payTypeDepositOption = document.getElementById('payTypeDepositOption');
  const payTypeBalanceOption = document.getElementById('payTypeBalanceOption');
  const payTypeDepositAmount = document.getElementById('payTypeDepositAmount');
  const payTypeBalanceAmount = document.getElementById('payTypeBalanceAmount');
  const payFullyPaidNotice = document.getElementById('payFullyPaidNotice');
  const paymentUnavailableNotice = document.getElementById('paymentUnavailableNotice');
  const paymentMethodsArea = document.getElementById('paymentMethodsArea');
  const vietqrImage = document.getElementById('vietqrImage');
  const bankNameLabel = document.getElementById('bankNameLabel');
  const bankAccountNumberLabel = document.getElementById('bankAccountNumberLabel');
  const bankAccountNameLabel = document.getElementById('bankAccountNameLabel');
  const btnCopyBankAccount = document.getElementById('btnCopyBankAccount');
  const momoAccountNumberLabel = document.getElementById('momoAccountNumberLabel');
  const momoAccountNameLabel = document.getElementById('momoAccountNameLabel');
  const btnCopyMomoAccount = document.getElementById('btnCopyMomoAccount');
  const qrTransferAmount = document.getElementById('qrTransferAmount');
  const qrTransferContent = document.getElementById('qrTransferContent');
  const btnCopyAmount = document.getElementById('btnCopyAmount');
  const btnCopyContent = document.getElementById('btnCopyContent');
  const momoAmount = document.getElementById('momoAmount');
  const momoContent = document.getElementById('momoContent');
  const vnpayAmount = document.getElementById('vnpayAmount');
  const cashAmount = document.getElementById('cashAmount');
  const payHistoryTableContainer = document.getElementById('payHistoryTableContainer');

  // States cho tính năng Thanh toán
  let activePaymentBooking = null;
  let activePaymentData = null;
  let selectedPaymentType = 'deposit';
  let selectedPaymentMethod = 'bank_transfer';
  let isPaymentModalOpen = false;
  let isSubmittingPayment = false;

  const statusLabels = {
    pending: 'Chờ xác nhận',
    confirmed: 'Đã xác nhận',
    in_progress: 'Đang thực hiện',
    completed: 'Hoàn tất',
    cancelled: 'Đã hủy',
  };

  const dayOfWeekNames = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

  let bookings = [];
  let weatherAlerts = {};
  let pendingReschedules = {};
  let currentFilter = 'all';
  let currentViewMode = 'list'; // Mặc định mở danh sách chi tiết để khách hàng thấy ngay thẻ đơn và nút thanh toán
  let currentPerspective = 'client'; // Mặc định là góc nhìn khách hàng cho trang my-bookings
  let isPhotographerUser = false;
  let targetPhotographerId = null;

  // States cho tính năng Hủy lịch chụp
  let isCancelling = false;
  let activeCancelBooking = null;
  let isCancelModalOpen = false;

  const now = new Date();
  let currentYear = now.getFullYear();
  let currentMonth = now.getMonth();
  let hasSetInitialMonth = false;

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Chưa xác định' : date.toLocaleDateString('vi-VN');
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(value) || 0);
  }

  function parseNotes(value) {
    if (!value) return {};
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed : { note: String(value) };
    } catch {
      return { note: String(value) };
    }
  }

  function getBookingDateKey(dateVal) {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getFilteredBookings() {
    return currentFilter === 'all'
      ? bookings
      : bookings.filter((b) => b.status === currentFilter);
  }

  /* ==========================================================================
     TOAST THÔNG BÁO
     ========================================================================== */
  let toastTimer = null;
  function showToast(message, type = 'success') {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.className = `toast show ${type === 'error' ? 'toast-error' : 'toast-success'}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('show');
    }, 3200);
  }

  /* ==========================================================================
     RENDER PAYMENT STATUS VÀ NÚT BẤM THANH TOÁN
     ========================================================================== */
  function renderPaymentBadge(booking) {
    if (booking.pendingPaymentId) {
      return `<span class="payment-status-badge pending-approval" style="background:#fef3c7; color:#92400e; border:1px solid #f59e0b; font-weight:700;">⏳ Chờ xác nhận cọc (${formatCurrency(booking.pendingPaymentAmount)})</span>`;
    }
    const status = booking.paymentStatus || 'unpaid';
    const paid = Number(booking.paidAmount) || 0;
    if (status === 'fully_paid') {
      return `<span class="payment-status-badge fully_paid">🟢 Đã tất toán 100%</span>`;
    }
    if (status === 'deposit_paid') {
      return `<span class="payment-status-badge deposit_paid">🔵 Đã cọc 30% (${formatCurrency(paid)})</span>`;
    }
    return `<span class="payment-status-badge unpaid">🟡 Chưa thanh toán</span>`;
  }

  function renderPaymentButtons(booking, isClient, isPhotographer) {
    if (booking.status === 'cancelled') return '';
    const status = booking.paymentStatus || 'unpaid';

    let html = '';
    if (isClient) {
      if (booking.pendingPaymentId) {
        html += `<button type="button" class="btn-pay-action btn-pay-history" data-view-payment="${escapeHtml(booking.bookingId)}" style="background:#f59e0b; color:#fff; border-color:#f59e0b; font-weight:700;">⏳ Xem cọc chờ duyệt</button>`;
      } else if (status === 'unpaid') {
        const depositAmt = Math.round(((Number(booking.packagePrice) || 0) * 0.3) / 1000) * 1000;
        if (booking.status === 'confirmed') {
          html += `<button type="button" class="btn-pay-action btn-pay-deposit" data-pay-booking="${escapeHtml(booking.bookingId)}" data-pay-type="deposit" style="background:linear-gradient(135deg, #e96737, #f08354); color:#fff; font-weight:700; border:none; box-shadow:0 3px 8px rgba(233,103,55,0.3); padding:8px 14px;">💳 Đặt cọc 30% (${formatCurrency(depositAmt)})</button>`;
        } else {
          html += `<button type="button" class="btn-pay-action btn-pay-deposit" data-pay-booking="${escapeHtml(booking.bookingId)}" data-pay-type="deposit" style="background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1; font-weight:600;">💳 Đặt cọc 30% (Chờ thợ duyệt)</button>`;
        }
        html += `<button type="button" class="btn-pay-action btn-pay-history" data-view-payment="${escapeHtml(booking.bookingId)}">🧾 Thanh toán</button>`;
      } else if (status === 'deposit_paid') {
        const balanceAmt = Math.max(0, (Number(booking.packagePrice) || 0) - (Number(booking.paidAmount) || 0));
        html += `<button type="button" class="btn-pay-action btn-pay-balance" data-pay-booking="${escapeHtml(booking.bookingId)}" data-pay-type="final_balance" style="background:linear-gradient(135deg, #3b82f6, #2563eb); color:#fff; font-weight:700; border:none; padding:8px 14px;">💳 Tất toán 70% (${formatCurrency(balanceAmt)})</button>`;
        html += `<button type="button" class="btn-pay-action btn-pay-history" data-view-payment="${escapeHtml(booking.bookingId)}">🧾 Thanh toán</button>`;
      }
      if (Number(booking.paidAmount) > 0) {
        html += `<button type="button" class="btn-pay-action btn-pay-invoice" data-view-booking-invoice="${escapeHtml(booking.bookingId)}" style="background:#0f172a; color:#fff; border-color:#0f172a;">🧾 Hóa đơn</button>`;
      }
    } else if (isPhotographer) {
      if (booking.pendingPaymentId) {
        html += `<button type="button" class="btn-pay-action btn-confirm-photographer-payment" data-confirm-payment="${escapeHtml(booking.pendingPaymentId)}" data-booking-id="${escapeHtml(booking.bookingId)}" style="background:linear-gradient(135deg, #10b981, #059669); color:#fff; font-weight:700; border:none; padding:8px 14px; box-shadow:0 3px 8px rgba(16,185,129,0.3);">✅ Xác nhận nhận tiền (${formatCurrency(booking.pendingPaymentAmount)})</button>`;
      }
      if (status !== 'fully_paid') {
        html += `<button type="button" class="btn-pay-action btn-pay-deposit" data-photographer-collect="${escapeHtml(booking.bookingId)}">💵 Thu tiền</button>`;
      }
      html += `<button type="button" class="btn-pay-action btn-pay-history" data-view-payment="${escapeHtml(booking.bookingId)}">🧾 Chi tiết thanh toán</button>`;
      if (Number(booking.paidAmount) > 0) {
        html += `<button type="button" class="btn-pay-action btn-pay-invoice" data-view-booking-invoice="${escapeHtml(booking.bookingId)}" style="background:#0f172a; color:#fff; border-color:#0f172a;">🧾 Hóa đơn</button>`;
      }
    }
    return html;
  }

  function renderProofingButtons(booking, isClient, isPhotographer) {
    if (['cancelled', 'rejected'].includes(booking.status)) return '';
    const proofCount = Number(booking.proofCount) || 0;
    const selectedCount = Number(booking.selectedProofCount) || 0;
    const maxSelect = Number(booking.proofingMaxSelect || booking.maxEditedPhotos) || 0;
    const isSubmitted = booking.proofingStatus === 'submitted';
    const hasDeliverables = Boolean(booking.rawPhotosLink || booking.editedPhotosLink);
    const activePostShoot = ['confirmed', 'in_progress', 'completed'].includes(booking.status);

    let html = '';
    if (isPhotographer) {
      if (activePostShoot || proofCount > 0) {
        const label = isSubmitted
          ? `✅ Khách đã chốt ${selectedCount} ảnh`
          : (proofCount > 0
            ? `📸 Ảnh chọn sửa (${selectedCount}/${proofCount})`
            : '📸 Tải ảnh demo chọn sửa');
        html += `<button type="button" class="btn-pay-action" data-open-proofing="${escapeHtml(booking.bookingId)}" data-proofing-role="photographer" style="width:100%; background:${isSubmitted ? '#ecfdf5' : '#fff7ed'}; color:${isSubmitted ? '#047857' : '#c2410c'}; border:1px solid ${isSubmitted ? '#a7f3d0' : '#fdba74'}; font-weight:700;">${label}</button>`;
        html += `<button type="button" class="btn-pay-action" data-open-deliverables="${escapeHtml(booking.bookingId)}" data-deliverables-role="photographer" style="width:100%; margin-top:4px; background:#f8fafc; color:#334155; border:1px solid #cbd5e1; font-weight:600;">${hasDeliverables ? '🎁 Cập nhật link bàn giao' : '🎁 Bàn giao ảnh hoàn thiện'}</button>`;
      }
    } else if (isClient) {
      if (proofCount > 0) {
        const quotaText = maxSelect > 0 ? `${selectedCount}/${maxSelect}` : `${selectedCount} ảnh`;
        const btnText = isSubmitted
          ? `🔒 Đã chốt ${selectedCount} ảnh sửa`
          : `❤️ Chọn ảnh sửa (${quotaText})`;
        const btnStyle = isSubmitted
          ? 'background:#ecfdf5; color:#047857; border:1px solid #a7f3d0; font-weight:700;'
          : 'background:linear-gradient(135deg, #ef4444, #f97316); color:#fff; border:none; font-weight:700; box-shadow:0 3px 10px rgba(239,68,68,0.28);';
        html += `<button type="button" class="btn-pay-action" data-open-proofing="${escapeHtml(booking.bookingId)}" data-proofing-role="client" style="width:100%; ${btnStyle}">${btnText}</button>`;
      } else if (activePostShoot) {
        html += `<button type="button" class="btn-pay-action" data-open-proofing="${escapeHtml(booking.bookingId)}" data-proofing-role="client" style="width:100%; background:#f8fafc; color:#475569; border:1px solid #cbd5e1; font-weight:600;">📸 Ảnh chọn lọc (Đang chờ thợ tải)</button>`;
      }
      if (hasDeliverables || booking.status === 'completed') {
        html += `<button type="button" class="btn-pay-action" data-open-deliverables="${escapeHtml(booking.bookingId)}" data-deliverables-role="client" style="width:100%; margin-top:4px; background:linear-gradient(135deg, #10b981, #059669); color:#fff; border:none; font-weight:700;">🎁 Tải ảnh hoàn thiện</button>`;
      }
    }
    return html ? `<div class="booking-proofing-row" style="margin-top:6px; width:100%; display:flex; flex-direction:column; gap:4px;">${html}</div>` : '';
  }

  /* ==========================================================================
     VẼ DANH SÁCH CHI TIẾT (LIST VIEW)
     ========================================================================== */
  function renderBookingsList() {
    const visibleBookings = getFilteredBookings();

    if (!visibleBookings.length) {
      bookingList.innerHTML = `
        <div class="empty-state">
          <strong>${bookings.length ? 'Không có lịch ở trạng thái này' : 'Chưa có buổi chụp nào'}</strong>
          <span>${bookings.length ? 'Thử chọn trạng thái khác để xem các buổi chụp.' : (isPhotographerUser && currentPerspective === 'photographer' ? 'Chưa có lịch khách hàng đặt cho bạn vào thời điểm này.' : 'Khi bạn gửi yêu cầu đặt lịch, thông tin sẽ xuất hiện tại đây.')}</span>
          ${!isPhotographerUser ? '<a href="/pages/booking.html">Khám phá gói chụp</a>' : ''}
        </div>
      `;
      return;
    }

    bookingList.innerHTML = visibleBookings.map((booking) => {
      const details = parseNotes(booking.notes);
      const description = [details.description, details.note].filter(Boolean).join('\n');
      const title = details.title || booking.packageName || 'Buổi chụp';
      const isPhotographerPerspective = isPhotographerUser && currentPerspective === 'photographer';
      const isClientPerspective = !isPhotographerUser || currentPerspective === 'client';
      const canCancel = isClientPerspective && (booking.status === 'pending' || booking.status === 'confirmed');
      const cancellationReason = details.cancellationReason || booking.cancellationReason;
      const weatherAlert = weatherAlerts[booking.bookingId];
      const pendingResched = pendingReschedules[booking.bookingId];
      const weatherPillHtml = window.WeatherReschedule && weatherAlert
        ? window.WeatherReschedule.renderBadgeHtml(weatherAlert, booking.bookingId)
        : '';
      const pendingReschedHtml = window.WeatherReschedule && pendingResched
        ? window.WeatherReschedule.renderPendingBannerHtml(pendingResched)
        : '';
      const canCheckWeather = ['pending', 'confirmed'].includes(booking.status);

      return `
        <article class="booking-card">
          <div class="booking-card-main">
            <div class="booking-card-heading">
              <h2>${escapeHtml(title)}</h2>
              <span class="booking-code">${escapeHtml(booking.bookingCode)}</span>
              ${weatherPillHtml}
            </div>
            <div class="booking-meta">
              <span><strong>📦 Gói:</strong> ${escapeHtml(booking.packageName)}</span>
              <span><strong>⏰ Giờ:</strong> ${escapeHtml(formatDate(booking.bookingDate))} · ${escapeHtml(String(booking.startTime || '').slice(0, 5))}</span>
              <span><strong>📍 Địa điểm:</strong> ${escapeHtml(booking.location)}</span>
              ${isPhotographerPerspective ? `
                <span><strong>👤 Khách hàng:</strong> ${escapeHtml(booking.clientName || 'Khách hàng')} <small>(${escapeHtml(booking.clientPhone || '')})</small></span>
              ` : `
                <span><strong>📷 Thợ ảnh:</strong> ${escapeHtml(booking.photographerName || 'Chưa chọn nhiếp ảnh gia')}</span>
              `}
            </div>
            ${description ? `<p class="booking-description">${escapeHtml(description)}</p>` : ''}
            ${isClientPerspective && booking.status === 'pending' ? `
              <div class="booking-flow-hint" style="background:#fffbeb; border:1px solid #fde68a; color:#92400e; padding:9px 13px; border-radius:8px; margin:10px 0; font-size:12.5px; line-height:1.5;">
                ⏳ <strong>Chờ thợ duyệt lịch:</strong> Sau khi nhiếp ảnh gia kiểm tra và xác nhận buổi chụp, nút thanh toán cọc 30% sẽ sẵn sàng để bạn chuyển khoản giữ chỗ.
              </div>
            ` : ''}
            ${isClientPerspective && booking.status === 'confirmed' && booking.paymentStatus === 'unpaid' && !booking.pendingPaymentId ? `
              <div class="booking-flow-hint" style="background:#eff6ff; border:1px solid #bfdbfe; color:#1e40af; padding:9px 13px; border-radius:8px; margin:10px 0; font-size:12.5px; line-height:1.5;">
                👉 <strong>Nhiếp ảnh gia đã duyệt lịch!</strong> Vui lòng bấm <strong>"💳 Đặt cọc 30%"</strong> bên phải để quét mã VietQR chuyển khoản cọc giữ chỗ.
              </div>
            ` : ''}
            ${isClientPerspective && booking.pendingPaymentId ? `
              <div class="booking-flow-hint" style="background:#fef3c7; border:1.5px solid #f59e0b; color:#92400e; padding:9px 13px; border-radius:8px; margin:10px 0; font-size:12.5px; line-height:1.5;">
                💰 <strong>Đã gửi xác nhận cọc: ${formatCurrency(booking.pendingPaymentAmount)}.</strong> Đang chờ nhiếp ảnh gia kiểm tra tài khoản và xác nhận.
              </div>
            ` : ''}
            ${isPhotographerPerspective && booking.pendingPaymentId ? `
              <div class="booking-flow-hint" style="background:#fef3c7; border:1.5px solid #f59e0b; color:#92400e; padding:9px 13px; border-radius:8px; margin:10px 0; font-size:13px; line-height:1.5;">
                💰 <strong>Khách đã gửi xác nhận cọc ${formatCurrency(booking.pendingPaymentAmount)} (${booking.pendingPaymentMethod === 'bank_transfer' ? 'VietQR' : (booking.pendingPaymentMethod === 'momo' ? 'MoMo' : 'Tiền mặt')}).</strong> Vui lòng kiểm tra tài khoản và bấm "Xác nhận nhận tiền" bên phải.
              </div>
            ` : ''}
            ${booking.status === 'cancelled' && cancellationReason ? `
              <div class="cancellation-reason-box"><strong>Lý do hủy:</strong> ${escapeHtml(cancellationReason)}</div>
            ` : ''}
            ${pendingReschedHtml}
          </div>
          <div class="booking-aside">
            <span class="booking-price">${formatCurrency(booking.packagePrice)}</span>
            <span class="status-chip ${escapeHtml(booking.status)}">${escapeHtml(statusLabels[booking.status] || booking.status)}</span>
            ${renderPaymentBadge(booking)}
            <div class="booking-payment-row">
              ${renderPaymentButtons(booking, isClientPerspective, isPhotographerPerspective)}
            </div>
            ${renderProofingButtons(booking, isClientPerspective, isPhotographerPerspective)}
            ${canCheckWeather ? `
              <div style="margin-top:6px; width:100%;">
                <button type="button" class="btn-pay-action" data-open-weather-reschedule="${escapeHtml(booking.bookingId)}" style="width:100%; background:#f0f9ff; color:#0369a1; border:1px solid #bae6fd; font-weight:700;">🌤️ Thời tiết & Dời lịch</button>
              </div>
            ` : ''}
            ${['confirmed', 'in_progress', 'completed'].includes(booking.status) ? `
              <div style="margin-top:4px; width:100%;">
                <a href="/pages/contract-view.html?bookingId=${escapeHtml(booking.bookingId)}" target="_blank" class="btn-pay-action" style="width:100%; background:#fff7ed; color:#c2410c; border:1px solid #fdba74; font-weight:700; text-decoration:none; display:flex; align-items:center; justify-content:center; gap:6px;">📜 Hợp đồng dịch vụ & Ký số</a>
              </div>
            ` : ''}
            <div style="margin-top:4px; width:100%;">
              <a href="/pages/moodboard-studio.html?bookingId=${escapeHtml(booking.bookingId)}" target="_blank" class="btn-pay-action" style="width:100%; background:#fdf4ff; color:#a21caf; border:1px solid #f0abfc; font-weight:700; text-decoration:none; display:flex; align-items:center; justify-content:center; gap:6px;">🎨 Moodboard & Kịch bản chụp</a>
            </div>
            <div class="booking-chat-row" style="margin-top: 6px; width: 100%;">
              <button type="button" class="btn-chat-booking" style="width: 100%;" data-open-chat="${escapeHtml(booking.bookingId)}" data-booking-code="${escapeHtml(booking.bookingCode)}" data-other-name="${escapeHtml(isPhotographerPerspective ? (booking.clientName || 'Khách hàng') : (booking.photographerName || 'Nhiếp ảnh gia'))}" data-other-role="${isPhotographerPerspective ? 'Khách hàng' : 'Nhiếp ảnh gia'}">💬 Nhắn tin</button>
            </div>
            ${isPhotographerPerspective && booking.clientPhone ? `
              <a href="tel:${escapeHtml(booking.clientPhone)}" class="quick-call-link">📞 Gọi khách</a>
            ` : ''}
            ${canCancel ? `
              <button type="button" class="btn-cancel-booking" data-booking-id="${escapeHtml(booking.bookingId)}">
                ✕ Hủy lịch
              </button>
            ` : ''}
          </div>
        </article>
      `;
    }).join('');
  }

  /* ==========================================================================
     VẼ BẢNG LỊCH THÁNG HIỂN THỊ TO (BIG CALENDAR VIEW)
     ========================================================================== */
  function renderCalendar() {
    const gridEl = document.getElementById('calendarDaysGrid');
    const titleEl = document.getElementById('calMonthDisplay');
    const summaryEl = document.getElementById('calTotalMonthBookings');
    if (!gridEl || !titleEl) return;

    titleEl.textContent = `Tháng ${currentMonth + 1} / ${currentYear}`;

    const visibleBookings = getFilteredBookings();

    // Nhóm lịch theo chuỗi ngày YYYY-MM-DD
    const bookingsByDate = {};
    let monthTotalBookings = 0;

    visibleBookings.forEach((b) => {
      const key = getBookingDateKey(b.bookingDate);
      if (!key) return;
      if (!bookingsByDate[key]) bookingsByDate[key] = [];
      bookingsByDate[key].push(b);

      const d = new Date(b.bookingDate);
      if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) {
        monthTotalBookings++;
      }
    });

    if (summaryEl) {
      summaryEl.textContent = `${monthTotalBookings} buổi chụp trong tháng`;
      summaryEl.classList.toggle('has-items', monthTotalBookings > 0);
    }

    const daysInCurrentMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();
    const firstDay = new Date(currentYear, currentMonth, 1).getDay();
    const startDayOffset = (firstDay + 6) % 7; // Thứ 2 = 0

    const totalCells = Math.ceil((startDayOffset + daysInCurrentMonth) / 7) * 7;
    const today = new Date();
    const todayKey = getBookingDateKey(today);

    let html = '';

    for (let i = 0; i < totalCells; i++) {
      const colIndex = i % 7;
      const rowIndex = Math.floor(i / 7);

      let cellYear = currentYear;
      let cellMonth = currentMonth;
      let cellDay = 0;
      let isCurrentMonth = true;

      if (i < startDayOffset) {
        isCurrentMonth = false;
        cellDay = daysInPrevMonth - startDayOffset + i + 1;
        cellMonth = currentMonth - 1;
        if (cellMonth < 0) {
          cellMonth = 11;
          cellYear = currentYear - 1;
        }
      } else if (i >= startDayOffset + daysInCurrentMonth) {
        isCurrentMonth = false;
        cellDay = i - (startDayOffset + daysInCurrentMonth) + 1;
        cellMonth = currentMonth + 1;
        if (cellMonth > 11) {
          cellMonth = 0;
          cellYear = currentYear + 1;
        }
      } else {
        cellDay = i - startDayOffset + 1;
      }

      const mStr = String(cellMonth + 1).padStart(2, '0');
      const dStr = String(cellDay).padStart(2, '0');
      const dateKey = `${cellYear}-${mStr}-${dStr}`;

      const isToday = dateKey === todayKey;
      const dayBookings = bookingsByDate[dateKey] || [];
      const hasBookings = dayBookings.length > 0;
      const isWeekend = colIndex >= 5;

      const alignRightClass = colIndex >= 4 ? 'popover-align-right' : '';
      const alignTopClass = rowIndex >= 3 ? 'popover-align-top' : '';

      html += `
        <div class="cal-day-cell ${!isCurrentMonth ? 'other-month' : ''} ${isToday ? 'is-today' : ''} ${hasBookings ? 'has-bookings' : ''} ${isWeekend ? 'is-weekend' : ''}" data-date="${dateKey}" tabindex="${hasBookings ? '0' : '-1'}">
          <div class="cal-day-top">
            <span class="cal-day-number">${cellDay}</span>
            ${isToday ? '<span class="today-tag">Hôm nay</span>' : ''}
            ${hasBookings ? `<span class="booking-count-badge">${dayBookings.length} lịch</span>` : ''}
          </div>

          <div class="cal-day-content">
            ${hasBookings ? `
              <div class="cal-event-pills">
                ${dayBookings.slice(0, 2).map((b) => {
        const label = isPhotographerUser && currentPerspective === 'photographer'
          ? (b.clientName || 'Khách hàng')
          : (b.photographerName || b.packageName || 'Buổi chụp');
        return `
                    <div class="cal-event-pill status-${b.status}" title="${escapeHtml(b.bookingCode)} - ${escapeHtml(label)}">
                      <span class="pill-dot"></span>
                      <span class="pill-time">${escapeHtml(String(b.startTime || '').slice(0, 5))}</span>
                      <span class="pill-name">${escapeHtml(label)}</span>
                    </div>
                  `;
      }).join('')}
                ${dayBookings.length > 2 ? `<div class="cal-event-more">+${dayBookings.length - 2} lịch khác</div>` : ''}
              </div>

              <!-- BẢNG THÔNG TIN CHI TIẾT CỦA BUỔI CHỤP KHI HOVER VÀO NGÀY NÀY -->
              <div class="day-popover-card ${alignRightClass} ${alignTopClass}">
                <div class="popover-header">
                  <div class="popover-title">
                    <span class="popover-calendar-icon">📅</span>
                    <div>
                      <strong>Lịch chụp ngày ${dStr}/${mStr}/${cellYear}</strong>
                      <small>${dayOfWeekNames[new Date(cellYear, cellMonth, cellDay).getDay()]} · ${dayBookings.length} buổi chụp</small>
                    </div>
                  </div>
                  <span class="popover-count-pill">${dayBookings.length} buổi</span>
                </div>

                <div class="popover-body">
                  ${dayBookings.map((b) => {
        const parsed = parseNotes(b.notes);
        const shootTitle = parsed.title || b.title || '';
        const desc = [parsed.description, parsed.note].filter(Boolean).join(' · ');
        const isPhotographerPerspective = isPhotographerUser && currentPerspective === 'photographer';
        const isClientPerspective = !isPhotographerUser || currentPerspective === 'client';
        const canCancel = isClientPerspective && (b.status === 'pending' || b.status === 'confirmed');
        const cancellationReason = parsed.cancellationReason || b.cancellationReason;

        return `
                      <div class="popover-booking-item status-${b.status}">
                        <div class="booking-item-header">
                          <span class="item-booking-code">🔖 ${escapeHtml(b.bookingCode)}</span>
                          <span class="item-status-badge status-${b.status}">${statusLabels[b.status] || b.status}</span>
                        </div>

                        <div class="booking-item-grid">
                          <div class="item-detail-row">
                            <span class="detail-label">⏰ Giờ chụp:</span>
                            <span class="detail-value highlight-time">${escapeHtml(String(b.startTime || '').slice(0, 5))} ${b.durationMinutes ? `<small class="duration-tag">(${b.durationMinutes} phút)</small>` : ''}</span>
                          </div>

                          ${isPhotographerUser && currentPerspective === 'photographer' ? `
                            <div class="item-detail-row">
                              <span class="detail-label">👤 Khách hàng:</span>
                              <span class="detail-value">
                                <strong>${escapeHtml(b.clientName || 'Chưa có tên')}</strong>
                                ${b.clientPhone ? `<small class="detail-sub">(${escapeHtml(b.clientPhone)})</small>` : ''}
                              </span>
                            </div>
                            ${b.clientPhone ? `
                              <div class="item-detail-row">
                                <span class="detail-label">📞 Liên hệ:</span>
                                <span class="detail-value"><a href="tel:${escapeHtml(b.clientPhone)}" class="call-btn-link">Gọi: ${escapeHtml(b.clientPhone)}</a></span>
                              </div>
                            ` : ''}
                          ` : `
                            <div class="item-detail-row">
                              <span class="detail-label">📷 Thợ chụp:</span>
                              <span class="detail-value"><strong>${escapeHtml(b.photographerName || 'Chưa phân thợ')}</strong></span>
                            </div>
                          `}

                          <div class="item-detail-row">
                            <span class="detail-label">📦 Gói chụp:</span>
                            <span class="detail-value">
                              ${escapeHtml(b.packageName)} — <strong class="price-value">${formatCurrency(b.packagePrice)}</strong>
                            </span>
                          </div>

                          <div class="item-detail-row">
                            <span class="detail-label">📍 Địa điểm:</span>
                            <span class="detail-value">${escapeHtml(b.location || 'Chưa cập nhật')}</span>
                          </div>

                          ${shootTitle ? `
                            <div class="item-detail-row">
                              <span class="detail-label">🎯 Tiêu đề:</span>
                              <span class="detail-value"><strong>${escapeHtml(shootTitle)}</strong></span>
                            </div>
                          ` : ''}

                          ${desc ? `
                            <div class="item-detail-row full-width">
                              <span class="detail-label">📝 Chi tiết:</span>
                              <span class="detail-value notes-text">${escapeHtml(desc)}</span>
                            </div>
                          ` : ''}

                          ${b.status === 'cancelled' && cancellationReason ? `
                            <div class="item-detail-row full-width">
                              <div class="cancellation-reason-box"><strong>Lý do hủy:</strong> ${escapeHtml(cancellationReason)}</div>
                            </div>
                          ` : ''}

                          <div class="item-detail-row full-width" style="margin-top:6px;">
                            ${renderPaymentBadge(b)}
                          </div>

                          <div class="item-detail-row full-width popover-action-row" style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">
                            ${renderPaymentButtons(b, isClientPerspective, isPhotographerPerspective)}
                            <button type="button" class="btn-chat-booking btn-chat-booking-sm" data-open-chat="${escapeHtml(b.bookingId)}" data-booking-code="${escapeHtml(b.bookingCode)}" data-other-name="${escapeHtml(isPhotographerUser && currentPerspective === 'photographer' ? (b.clientName || 'Khách hàng') : (b.photographerName || 'Nhiếp ảnh gia'))}" data-other-role="${isPhotographerUser && currentPerspective === 'photographer' ? 'Khách hàng' : 'Nhiếp ảnh gia'}">💬 Nhắn tin</button>
                            ${canCancel ? `
                              <button type="button" class="btn-cancel-booking btn-cancel-booking-sm" data-booking-id="${escapeHtml(b.bookingId)}">
                                ✕ Hủy lịch
                              </button>
                            ` : ''}
                          </div>
                        </div>
                      </div>
                    `;
      }).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }

    gridEl.innerHTML = html;
  }

  function renderView() {
    listStatus.textContent = bookings.length ? `${bookings.length} buổi chụp` : '';
    renderCalendar();
    renderBookingsList();
  }

  function setViewMode(mode) {
    currentViewMode = mode;
    const isCal = mode === 'calendar';
    document.querySelectorAll('.view-mode-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });
    if (calendarContainer) calendarContainer.hidden = !isCal;
    if (bookingList) bookingList.hidden = isCal;
  }

  /* ==========================================================================
     LOGIC MODAL HỦY ĐƠN ĐẶT LỊCH (CLIENT CANCEL BOOKING)
     ========================================================================== */
  function openCancelModal(bookingId) {
    if (isCancelling) return;
    const targetBooking = bookings.find((b) => String(b.bookingId) === String(bookingId));
    if (!targetBooking) return;

    activeCancelBooking = targetBooking;
    isCancelModalOpen = true;

    if (cancelModalBookingCode) {
      cancelModalBookingCode.textContent = targetBooking.bookingCode || '—';
    }
    if (cancelModalPackageName) {
      cancelModalPackageName.textContent = targetBooking.packageName || 'Buổi chụp';
    }
    if (cancelModalBookingDate) {
      const timeStr = String(targetBooking.startTime || '').slice(0, 5);
      cancelModalBookingDate.textContent = `${formatDate(targetBooking.bookingDate)}${timeStr ? ` · ${timeStr}` : ''}`;
    }

    if (cancelBookingReasonInput) {
      cancelBookingReasonInput.value = '';
      cancelBookingReasonInput.disabled = false;
    }

    if (cancelReasonCharCount) {
      cancelReasonCharCount.textContent = '0/500 ký tự';
    }

    if (cancelReasonError) {
      cancelReasonError.hidden = true;
      cancelReasonError.textContent = '';
    }

    if (cancelModalConfirmBtn) {
      cancelModalConfirmBtn.disabled = true;
      cancelModalConfirmBtn.innerHTML = '<span class="btn-text">Xác nhận hủy</span>';
    }

    if (cancelModalCloseBtn) cancelModalCloseBtn.disabled = false;
    if (cancelModalCancelBtn) cancelModalCancelBtn.disabled = false;

    if (cancelBookingModal) {
      cancelBookingModal.hidden = false;
      cancelBookingModal.setAttribute('aria-hidden', 'false');
    }

    setTimeout(() => {
      if (cancelBookingReasonInput) cancelBookingReasonInput.focus();
    }, 100);
  }

  function closeCancelModal() {
    if (isCancelling) return;
    if (cancelBookingModal) {
      cancelBookingModal.hidden = true;
      cancelBookingModal.setAttribute('aria-hidden', 'true');
    }
    activeCancelBooking = null;
    isCancelModalOpen = false;
  }

  function validateCancelReason() {
    if (!cancelBookingReasonInput) return false;
    const rawVal = cancelBookingReasonInput.value;
    const trimmed = rawVal.trim();
    const len = rawVal.length;

    if (cancelReasonCharCount) {
      cancelReasonCharCount.textContent = `${len}/500 ký tự`;
    }

    if (trimmed.length === 0) {
      if (cancelReasonError) {
        cancelReasonError.hidden = true;
        cancelReasonError.textContent = '';
      }
      if (cancelModalConfirmBtn) cancelModalConfirmBtn.disabled = true;
      return false;
    }

    if (trimmed.length < 5) {
      if (cancelReasonError) {
        cancelReasonError.hidden = false;
        cancelReasonError.textContent = 'Lý do hủy phải có từ 5 đến 500 ký tự.';
      }
      if (cancelModalConfirmBtn) cancelModalConfirmBtn.disabled = true;
      return false;
    }

    if (cancelReasonError) {
      cancelReasonError.hidden = true;
      cancelReasonError.textContent = '';
    }
    if (cancelModalConfirmBtn) cancelModalConfirmBtn.disabled = false;
    return true;
  }

  async function handleConfirmCancel() {
    if (isCancelling || !activeCancelBooking) return;
    const token = localStorage.getItem('token');
    if (!token) {
      showToast('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 'error');
      return;
    }

    const reason = cancelBookingReasonInput ? cancelBookingReasonInput.value.trim() : '';
    if (reason.length < 5 || reason.length > 500) {
      if (cancelReasonError) {
        cancelReasonError.hidden = false;
        cancelReasonError.textContent = 'Lý do hủy phải có từ 5 đến 500 ký tự.';
      }
      if (cancelModalConfirmBtn) cancelModalConfirmBtn.disabled = true;
      return;
    }

    isCancelling = true;
    if (cancelBookingReasonInput) cancelBookingReasonInput.disabled = true;
    if (cancelModalCloseBtn) cancelModalCloseBtn.disabled = true;
    if (cancelModalCancelBtn) cancelModalCancelBtn.disabled = true;
    if (cancelModalConfirmBtn) {
      cancelModalConfirmBtn.disabled = true;
      cancelModalConfirmBtn.innerHTML = '<span class="btn-text">Đang xử lý...</span>';
    }
    if (cancelReasonError) {
      cancelReasonError.hidden = true;
      cancelReasonError.textContent = '';
    }

    try {
      const response = await fetch(`/api/bookings/${activeCancelBooking.bookingId}/cancel`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ reason }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.success) {
        const errorMsg = result.message || 'Không thể hủy đơn đặt lịch lúc này. Vui lòng thử lại sau.';
        if (cancelReasonError) {
          cancelReasonError.hidden = false;
          cancelReasonError.textContent = errorMsg;
        } else {
          showToast(errorMsg, 'error');
        }

        if (cancelBookingReasonInput) cancelBookingReasonInput.disabled = false;
        if (cancelModalCloseBtn) cancelModalCloseBtn.disabled = false;
        if (cancelModalCancelBtn) cancelModalCancelBtn.disabled = false;
        if (cancelModalConfirmBtn) {
          cancelModalConfirmBtn.disabled = false;
          cancelModalConfirmBtn.innerHTML = '<span class="btn-text">Xác nhận hủy</span>';
        }
        isCancelling = false;
        return;
      }

      // Hủy thành công:
      isCancelling = false;
      closeCancelModal();
      showToast(result.message || 'Đã hủy đơn đặt lịch thành công.', 'success');
      await loadBookings();
    } catch (err) {
      console.error('Lỗi khi gửi yêu cầu hủy lịch:', err);
      const netMsg = err.message || 'Lỗi kết nối tới máy chủ. Vui lòng thử lại sau.';
      if (cancelReasonError) {
        cancelReasonError.hidden = false;
        cancelReasonError.textContent = netMsg;
      } else {
        showToast(netMsg, 'error');
      }

      if (cancelBookingReasonInput) cancelBookingReasonInput.disabled = false;
      if (cancelModalCloseBtn) cancelModalCloseBtn.disabled = false;
      if (cancelModalCancelBtn) cancelModalCancelBtn.disabled = false;
      if (cancelModalConfirmBtn) {
        cancelModalConfirmBtn.disabled = false;
        cancelModalConfirmBtn.innerHTML = '<span class="btn-text">Xác nhận hủy</span>';
      }
      isCancelling = false;
    }
  }

  /* ==========================================================================
     TẢI DỮ LIỆU TỪ MÁY CHỦ (THEO ID THỢ HOẶC TÀI KHOẢN ĐĂNG NHẬP)
     ========================================================================== */
  async function loadBookings() {
    const token = localStorage.getItem('token');
    if (!token) {
      listStatus.textContent = 'Bạn cần đăng nhập để xem lịch đặt.';
      bookingList.hidden = false;
      bookingList.innerHTML = '<div class="empty-state"><strong>Chưa đăng nhập</strong><span>Lịch đặt được lưu theo tài khoản của bạn.</span><a href="/pages/auth.html">Đăng nhập</a></div>';
      if (calendarContainer) calendarContainer.hidden = true;
      return;
    }

    listStatus.textContent = 'Đang tải dữ liệu lịch chụp...';

    const urlParams = new URLSearchParams(window.location.search);
    const queryPhotographerId = urlParams.get('photographerId');
    if (queryPhotographerId) {
      targetPhotographerId = queryPhotographerId;
    }

    // Kiểm tra thông tin tài khoản
    let role = localStorage.getItem('userRole') || '';
    let photographerId = localStorage.getItem('photographerId') || targetPhotographerId;

    try {
      // Xác thực vai trò qua API me
      const meRes = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData.user) {
          role = meData.user.role || role;
          photographerId = meData.user.photographerId || photographerId;
          if (role) localStorage.setItem('userRole', role);
          if (photographerId) localStorage.setItem('photographerId', photographerId);
        }
      }
    } catch {
    }

    if (role === 'client') {
      localStorage.removeItem('photographerId');
      photographerId = null;
      isPhotographerUser = false;
      currentPerspective = 'client';
    } else {
      isPhotographerUser = role === 'photographer';
    }

    // Quản trị viên tự động chuyển về trang quản trị
    if (role === 'admin') {
      window.location.replace('/pages/admin.html');
      return;
    }

    // Cập nhật giao diện theo vai trò thợ ảnh vs người dùng
    const eyebrowEl = document.getElementById('pageEyebrow');
    const titleEl = document.getElementById('pageTitle');
    const subtitleEl = document.getElementById('pageSubtitle');
    const roleSwitchEl = document.getElementById('photographerRoleSwitch');
    const newBookingBtn = document.getElementById('newBookingBtn');
    const headerBookingLinks = document.querySelectorAll('header nav a[href*="/pages/booking.html"], .bookings-header nav a[href*="/pages/booking.html"], #headerBookingLink');

    if (isPhotographerUser) {
      document.documentElement.setAttribute('data-user-role', 'photographer');
      // Với tài khoản của thợ: Ẩn nút đặt lịch và link đặt lịch trên header
      if (newBookingBtn) {
        newBookingBtn.style.display = 'none';
        newBookingBtn.hidden = true;
      }
      headerBookingLinks.forEach((link) => {
        link.style.display = 'none';
        link.hidden = true;
      });

      if (roleSwitchEl) roleSwitchEl.hidden = false;
      if (currentPerspective === 'photographer') {
        if (eyebrowEl) eyebrowEl.textContent = 'PDUN.FOTO / LỊCH CHỤP CỦA THỢ';
        if (titleEl) titleEl.textContent = 'Lịch chụp của tôi';
        if (subtitleEl) subtitleEl.textContent = 'Theo dõi lịch trình các buổi chụp và thông tin khách hàng đã đặt.';
      } else {
        if (eyebrowEl) eyebrowEl.textContent = 'PDUN.FOTO / TÀI KHOẢN';
        if (titleEl) titleEl.textContent = 'Lịch tôi đã đặt';
        if (subtitleEl) subtitleEl.textContent = 'Các buổi chụp bạn đã đặt với tư cách khách hàng.';
      }
    } else {
      document.documentElement.removeAttribute('data-user-role');
      // Với tài khoản người dùng: Hiển thị nút đặt lịch và link đặt lịch
      if (newBookingBtn) {
        newBookingBtn.style.removeProperty('display');
        newBookingBtn.hidden = false;
      }
      headerBookingLinks.forEach((link) => {
        link.style.removeProperty('display');
        link.hidden = false;
      });
      if (roleSwitchEl) roleSwitchEl.hidden = true;
      if (eyebrowEl) eyebrowEl.textContent = 'PDUN.FOTO / TÀI KHOẢN';
      if (titleEl) titleEl.textContent = 'Lịch đặt của tôi';
      if (subtitleEl) subtitleEl.textContent = 'Theo dõi tình trạng và thông tin các buổi chụp của bạn.';
    }

    try {
      let endpoint = '/api/bookings/mine';
      if (isPhotographerUser && currentPerspective === 'photographer') {
        endpoint = '/api/bookings/photographer/mine';
        if (targetPhotographerId) {
          endpoint += `?photographerId=${encodeURIComponent(targetPhotographerId)}`;
        }
      }

      const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        // Nếu tải theo photographer thất bại (ví dụ tài khoản không phải thợ), fallback sang mine
        if (endpoint.includes('/photographer/mine')) {
          const fallbackRes = await fetch('/api/bookings/mine', { headers: { Authorization: `Bearer ${token}` } });
          if (fallbackRes.ok) {
            const fallbackData = await fallbackRes.json();
            bookings = fallbackData.data || [];
            currentPerspective = 'client';
            renderView();
            return;
          }
        }
        const err = await response.json().catch(() => ({}));
        throw new Error(err.message || 'Không thể tải lịch đặt.');
      }

      const result = await response.json();
      bookings = result.data || [];

      // Tự động đưa lịch về tháng có buổi chụp gần nhất trong lần đầu tải
      if (!hasSetInitialMonth && bookings.length > 0) {
        const firstValidBooking = bookings.find((b) => {
          const d = new Date(b.bookingDate);
          return !Number.isNaN(d.getTime());
        });
        if (firstValidBooking) {
          const d = new Date(firstValidBooking.bookingDate);
          currentYear = d.getFullYear();
          currentMonth = d.getMonth();
          hasSetInitialMonth = true;
        }
      }

      renderView();
      if (window.WeatherReschedule) {
        window.WeatherReschedule.loadAlerts(currentPerspective).then((alertsData) => {
          weatherAlerts = alertsData.alertsByBookingId || {};
          pendingReschedules = alertsData.pendingReschedulesByBookingId || {};
          window.WeatherReschedule.renderOverviewCard(
            document.getElementById('clientWeatherOverview'),
            { alertsData, bookings },
          );
          renderBookingsList();
        });
      }
    } catch (error) {
      console.error('Lỗi tải lịch chụp:', error);
      listStatus.textContent = error.message || 'Không thể kết nối tới máy chủ.';
    }
  }

  /* ==========================================================================
     TÍNH NĂNG MODAL THANH TOÁN (PAYMENT MODAL)
     ========================================================================== */
  async function openPaymentModal(bookingId, preferredType = 'deposit') {
    if (!paymentModal) return;
    const booking = bookings.find((b) => String(b.bookingId) === String(bookingId));
    if (!booking) return;

    activePaymentBooking = booking;
    isPaymentModalOpen = true;
    paymentModal.hidden = false;
    document.body.style.overflow = 'hidden';

    // Đặt trạng thái ban đầu
    if (payModalBookingCode) payModalBookingCode.textContent = booking.bookingCode || '—';
    if (payModalPackageName) payModalPackageName.textContent = booking.packageName || '—';
    if (payModalPackagePrice) payModalPackagePrice.textContent = formatCurrency(booking.packagePrice);
    if (payModalPaidAmount) payModalPaidAmount.textContent = formatCurrency(booking.paidAmount || 0);
    const initialRemain = Math.max(0, (booking.packagePrice || 0) - (booking.paidAmount || 0));
    if (payModalRemainingAmount) payModalRemainingAmount.textContent = formatCurrency(initialRemain);

    if (payHistoryTableContainer) {
      payHistoryTableContainer.innerHTML = '<div class="pay-history-empty">Đang tải chi tiết thanh toán...</div>';
    }

    try {
      const token = localStorage.getItem('token') || '';
      const response = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/payments`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const result = await response.json();
      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || 'Không thể tải thông tin thanh toán.');
      }

      activePaymentData = result.data;
      renderPaymentModalData(preferredType);
    } catch (err) {
      console.error('Lỗi tải thông tin thanh toán:', err);
      showToast(err.message || 'Không thể tải chi tiết thanh toán.', 'error');
    }
  }

  function renderPaymentModalData(preferredType) {
    if (!activePaymentData) return;
    const {
      bookingCode,
      packageName,
      packagePrice,
      paidAmount,
      remainingAmount,
      depositAmount,
      depositPercent,
      bookingStatus,
      paymentStatus,
      paymentMethods = {},
      payments = [],
    } = activePaymentData;
    const depositRate = Number(depositPercent) || 30;
    const balanceRate = Math.max(0, 100 - depositRate);
    const bookingCanPay = ['confirmed', 'in_progress', 'completed'].includes(bookingStatus);
    const hasAvailableMethods = Object.values(paymentMethods).some(Boolean);
    const pendingPayment = payments.find((payment) => payment.status === 'pending');
    const canViewPaymentMethods = bookingCanPay && (hasAvailableMethods || Boolean(pendingPayment)) && paymentStatus !== 'fully_paid';
    const canSubmitPayment = canViewPaymentMethods && !pendingPayment;

    for (const id of ['depositMilestonePercent', 'depositOptionPercent']) {
      const element = document.getElementById(id);
      if (element) element.textContent = `${depositRate}%`;
    }
    for (const id of ['balanceMilestonePercent', 'balanceOptionPercent']) {
      const element = document.getElementById(id);
      if (element) element.textContent = `${balanceRate}%`;
    }

    if (payModalBookingCode) payModalBookingCode.textContent = bookingCode;
    if (payModalPackageName) payModalPackageName.textContent = packageName;
    if (payModalPackagePrice) payModalPackagePrice.textContent = formatCurrency(packagePrice);
    if (payModalPaidAmount) payModalPaidAmount.textContent = formatCurrency(paidAmount);
    if (payModalRemainingAmount) payModalRemainingAmount.textContent = formatCurrency(remainingAmount);

    // Tiến trình thanh toán
    const progressPercent = Math.min(100, Math.round((paidAmount / (packagePrice || 1)) * 100));
    if (payProgressBarFill) {
      payProgressBarFill.style.width = `${progressPercent}%`;
    }

    if (payMilestoneDeposit) {
      payMilestoneDeposit.classList.toggle('active', paidAmount >= depositAmount);
    }
    if (payMilestoneFinal) {
      payMilestoneFinal.classList.toggle('active', paidAmount >= packagePrice);
    }

    if (payTypeDepositAmount) payTypeDepositAmount.textContent = formatCurrency(depositAmount);
    if (payTypeBalanceAmount) payTypeBalanceAmount.textContent = formatCurrency(remainingAmount);

    // Kiểm tra trạng thái đã thanh toán đủ 100%
    if (paymentStatus === 'fully_paid') {
      if (payFullyPaidNotice) payFullyPaidNotice.hidden = false;
      if (payTypeSelectorBlock) payTypeSelectorBlock.hidden = true;
      if (paymentMethodsArea) paymentMethodsArea.hidden = true;
      if (payModalSimulateSuccessBtn) payModalSimulateSuccessBtn.hidden = true;
      if (paymentUnavailableNotice) paymentUnavailableNotice.hidden = true;
    } else {
      if (payFullyPaidNotice) payFullyPaidNotice.hidden = true;
      if (payTypeSelectorBlock) payTypeSelectorBlock.hidden = !canSubmitPayment;
      if (paymentMethodsArea) paymentMethodsArea.hidden = !canViewPaymentMethods;
      if (payModalSimulateSuccessBtn) payModalSimulateSuccessBtn.hidden = !canSubmitPayment;
      if (paymentUnavailableNotice) {
        paymentUnavailableNotice.hidden = canSubmitPayment;
        paymentUnavailableNotice.textContent = pendingPayment
          ? 'Giao dịch đang chờ xác nhận. Vui lòng thanh toán đúng số tiền và phương thức của yêu cầu này.'
          : bookingCanPay
            ? 'Nhiếp ảnh gia chưa bật phương thức thanh toán nào.'
            : 'Thông tin thanh toán sẽ hiển thị sau khi nhiếp ảnh gia xác nhận booking.';
      }

      if (pendingPayment) {
        selectedPaymentType = pendingPayment.paymentType;
        if (payTypeDepositRadio) {
          payTypeDepositRadio.checked = selectedPaymentType === 'deposit';
          payTypeDepositRadio.disabled = selectedPaymentType !== 'deposit';
        }
        if (payTypeBalanceRadio) {
          payTypeBalanceRadio.checked = selectedPaymentType === 'final_balance';
          payTypeBalanceRadio.disabled = selectedPaymentType !== 'final_balance';
        }
      } else if (paymentStatus === 'deposit_paid') {
        if (payTypeDepositOption) payTypeDepositOption.classList.add('disabled');
        if (payTypeDepositRadio) payTypeDepositRadio.disabled = true;
        if (payTypeBalanceRadio) payTypeBalanceRadio.checked = true;
        selectedPaymentType = 'final_balance';
      } else {
        if (payTypeDepositOption) payTypeDepositOption.classList.remove('disabled');
        if (payTypeDepositRadio) payTypeDepositRadio.disabled = false;
        const wantBalance = preferredType === 'final_balance';
        if (payTypeDepositRadio) payTypeDepositRadio.checked = !wantBalance;
        if (payTypeBalanceRadio) payTypeBalanceRadio.checked = wantBalance;
        selectedPaymentType = wantBalance ? 'final_balance' : 'deposit';
      }

      if (canViewPaymentMethods) {
        if (pendingPayment) selectedPaymentMethod = pendingPayment.paymentMethod;
        const methodsToShow = pendingPayment
          ? { [pendingPayment.paymentMethod]: true }
          : paymentMethods;
        configurePaymentMethodTabs(methodsToShow);
        updatePaymentMethodDisplay();
      }
    }

    // Render bảng lịch sử giao dịch
    renderPaymentHistoryTable(payments);
  }

  function renderPaymentHistoryTable(payments) {
    if (!payHistoryTableContainer) return;
    if (!payments || !payments.length) {
      payHistoryTableContainer.innerHTML = '<div class="pay-history-empty">Chưa có giao dịch thanh toán nào được ghi nhận cho đơn này.</div>';
      return;
    }

    const typeLabels = {
      deposit: 'Đặt cọc',
      final_balance: 'Tất toán phần còn lại',
    };
    const methodLabels = {
      bank_transfer: 'Chuyển khoản VietQR',
      momo: 'Ví MoMo',
      vnpay: 'VNPAY',
      cash: 'Tiền mặt',
    };
    const statusBadges = {
      success: '<span style="color:#059669; font-weight:700;">✓ Thành công</span>',
      pending: '<span style="color:#d97706; font-weight:600;">⏳ Chờ xử lý</span>',
      failed: '<span style="color:#dc2626; font-weight:600;">✕ Thất bại</span>',
    };

    payHistoryTableContainer.innerHTML = `
      <table class="pay-history-table">
        <thead>
          <tr>
            <th>Mã GD</th>
            <th>Loại</th>
            <th>Phương thức</th>
            <th>Số tiền</th>
            <th>Thời gian</th>
            <th>Trạng thái</th>
            <th style="text-align:center;">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          ${payments.map((p) => `
            <tr>
              <td><code>${escapeHtml(p.transactionCode || '—')}</code></td>
              <td>${escapeHtml(typeLabels[p.paymentType] || p.paymentType)}</td>
              <td>${escapeHtml(methodLabels[p.paymentMethod] || p.paymentMethod)}</td>
              <td><strong>${formatCurrency(p.amount)}</strong></td>
              <td>${p.paidAt ? formatDate(p.paidAt) : 'Chưa ghi nhận'}</td>
              <td>${statusBadges[p.status] || p.status}</td>
              <td style="text-align:center;">
                ${p.status === 'completed' || p.status === 'success' ? `
                  <button type="button" class="btn-pay-invoice" data-payment-invoice="${p.paymentId}" style="padding:4px 8px; font-size:11px; background:#0f172a; color:#fff; border-radius:4px; border:none; cursor:pointer;">🧾 Biên lai</button>
                ` : (p.status === 'pending' ? `
                  <button type="button" class="btn-simulate-webhook" data-simulate-payment="${p.paymentId}" style="padding:4px 8px; font-size:11px; background:#e96737; color:#fff; border-radius:4px; border:none; cursor:pointer;" title="Mô phỏng VietQR PayOS Webhook đối soát Napas247 tức thì">⚡ Đối soát</button>
                ` : '—')}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  function configurePaymentMethodTabs(paymentMethods) {
    const panelMap = {
      bank_transfer: document.getElementById('payPanelVietqr'),
      momo: document.getElementById('payPanelMomo'),
      vnpay: document.getElementById('payPanelVnpay'),
      cash: document.getElementById('payPanelCash'),
    };
    const tabs = [...document.querySelectorAll('.pay-method-tab')];
    const availableTabs = tabs.filter((tab) => Boolean(paymentMethods[tab.dataset.method]));
    tabs.forEach((tab) => {
      tab.hidden = !paymentMethods[tab.dataset.method];
    });
    if (!availableTabs.some((tab) => tab.dataset.method === selectedPaymentMethod)) {
      selectedPaymentMethod = availableTabs[0]?.dataset.method || '';
    }
    tabs.forEach((tab) => tab.classList.toggle('active', tab.dataset.method === selectedPaymentMethod));
    Object.entries(panelMap).forEach(([method, panel]) => {
      if (!panel) return;
      const isActive = method === selectedPaymentMethod;
      panel.hidden = !isActive;
      panel.classList.toggle('active', isActive);
    });
  }

  function updatePaymentMethodDisplay() {
    if (!activePaymentData) return;
    const { bookingCode, depositAmount, remainingAmount, bankInfo, momoInfo, vietqrUrl } = activePaymentData;
    const currentPayAmount = selectedPaymentType === 'deposit' ? depositAmount : remainingAmount;

    // Cập nhật VietQR Panel
    if (qrTransferAmount) qrTransferAmount.textContent = formatCurrency(currentPayAmount);
    if (qrTransferContent) qrTransferContent.textContent = bookingCode;
    if (btnCopyAmount) btnCopyAmount.dataset.copy = String(currentPayAmount);
    if (btnCopyContent) btnCopyContent.dataset.copy = bookingCode;
    if (bankNameLabel) bankNameLabel.textContent = bankInfo?.bankName || 'Chưa cấu hình';
    if (bankAccountNumberLabel) bankAccountNumberLabel.textContent = bankInfo?.accountNumber || 'Chưa cấu hình';
    if (bankAccountNameLabel) bankAccountNameLabel.textContent = bankInfo?.accountName || 'Chưa cấu hình';
    if (btnCopyBankAccount) btnCopyBankAccount.dataset.copy = bankInfo?.accountNumber || '';
    if (momoAccountNumberLabel) momoAccountNumberLabel.textContent = momoInfo?.accountNumber || 'Chưa cấu hình';
    if (momoAccountNameLabel) momoAccountNameLabel.textContent = momoInfo?.accountName || 'Chưa cấu hình';
    if (btnCopyMomoAccount) btnCopyMomoAccount.dataset.copy = momoInfo?.accountNumber || '';

    if (vietqrImage && vietqrUrl) {
      const qrUrl = new URL(vietqrUrl, window.location.origin);
      qrUrl.searchParams.set('amount', String(currentPayAmount));
      vietqrImage.src = qrUrl.href;
      vietqrImage.hidden = false;
    } else if (vietqrImage) {
      vietqrImage.removeAttribute('src');
      vietqrImage.hidden = true;
    }

    // Cập nhật MoMo
    if (momoAmount) momoAmount.textContent = formatCurrency(currentPayAmount);
    if (momoContent) momoContent.textContent = bookingCode;

    // Cập nhật VNPAY
    if (vnpayAmount) vnpayAmount.textContent = formatCurrency(currentPayAmount);

    // Cập nhật Tiền mặt
    if (cashAmount) cashAmount.textContent = formatCurrency(currentPayAmount);
  }

  function closePaymentModal() {
    if (!paymentModal) return;
    paymentModal.hidden = true;
    isPaymentModalOpen = false;
    document.body.style.overflow = '';
    activePaymentBooking = null;
    activePaymentData = null;
  }

  async function handlePaymentRequest() {
    if (!activePaymentBooking || isSubmittingPayment) return;
    const pendingPayment = (activePaymentData?.payments || []).find((payment) => payment.status === 'pending');
    if (pendingPayment) {
      showToast('Đơn đặt lịch đang có giao dịch chờ photographer hoặc quản trị viên xác nhận.', 'info');
      return;
    }

    isSubmittingPayment = true;

    if (payModalSimulateSuccessBtn) {
      payModalSimulateSuccessBtn.disabled = true;
      const textSpan = payModalSimulateSuccessBtn.querySelector('.btn-text');
      if (textSpan) textSpan.textContent = 'Đang xử lý thanh toán...';
    }

    try {
      const token = localStorage.getItem('token') || '';
      // 1. Khởi tạo giao dịch thanh toán
      const createRes = await fetch('/api/payments/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          bookingId: activePaymentBooking.bookingId,
          paymentType: selectedPaymentType,
          paymentMethod: selectedPaymentMethod,
        }),
      });

      const createResult = await createRes.json();
      if (!createRes.ok || !createResult.success) {
        throw new Error(createResult.message || 'Không thể tạo giao dịch thanh toán.');
      }

      const paymentId = createResult.data.paymentId;
      showToast(`Đã tạo yêu cầu thanh toán #${paymentId}. Giao dịch sẽ được xác nhận sau khi đối soát.`, 'success');

      // Tải lại danh sách lịch đặt và cập nhật lịch sử giao dịch
      await loadBookings();
      await openPaymentModal(activePaymentBooking.bookingId, selectedPaymentType === 'deposit' ? 'final_balance' : 'deposit');
    } catch (err) {
      console.error('Lỗi khi thanh toán:', err);
      showToast(err.message || 'Có lỗi xảy ra khi thực hiện thanh toán.', 'error');
    } finally {
      isSubmittingPayment = false;
      if (payModalSimulateSuccessBtn) {
        payModalSimulateSuccessBtn.disabled = false;
        const textSpan = payModalSimulateSuccessBtn.querySelector('.btn-text');
        if (textSpan) textSpan.textContent = 'Gửi yêu cầu xác nhận thanh toán';
      }
    }
  }

  async function handlePhotographerCollect(bookingId) {
    const booking = bookings.find((b) => String(b.bookingId) === String(bookingId));
    if (!booking) return;

    const remaining = Math.max(0, (booking.packagePrice || 0) - (booking.paidAmount || 0));
    const isDeposit = (booking.paidAmount || 0) === 0;
    const typeLabel = isDeposit ? 'đặt cọc 30%' : 'tất toán toàn bộ phần còn lại';

    const confirmed = confirm(`Bạn có chắc chắn muốn xác nhận đã thu tiền (${typeLabel}) từ khách hàng cho đơn #${booking.bookingCode}?`);
    if (!confirmed) return;

    try {
      const token = localStorage.getItem('token') || '';
      const response = await fetch('/api/payments/manual-collect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          bookingId,
          paymentType: isDeposit ? 'deposit' : 'final_balance',
          paymentMethod: 'cash',
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Không thể ghi nhận thu tiền.');
      }

      showToast('💵 Đã ghi nhận thu tiền thành công!', 'success');
      loadBookings();
    } catch (err) {
      console.error('Lỗi thu tiền:', err);
      showToast(err.message || 'Lỗi ghi nhận thu tiền.', 'error');
    }
  }

  async function handleConfirmManualPayment(paymentId) {
    if (!paymentId) return;
    if (!confirm('Xác nhận bạn đã nhận được tiền từ khách hàng cho giao dịch này?')) return;
    const token = localStorage.getItem('token') || '';
    try {
      showToast('Đang xác nhận thanh toán...', 'info');
      const res = await fetch(`/api/payments/${paymentId}/confirm-manual`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.message || 'Không thể xác nhận thanh toán.');
      }
      showToast('✓ Đã xác nhận nhận tiền thành công!', 'success');
      await loadBookings();
    } catch (err) {
      console.error('Lỗi xác nhận thanh toán:', err);
      showToast(err.message || 'Lỗi xác nhận thanh toán.', 'error');
    }
  }

  /* ==========================================================================
     TÍNH NĂNG HÓA ĐƠN ĐIỆN TỬ & ĐỐI SOÁT PAYOS WEBHOOK
     ========================================================================== */
  function displayInvoice(inv) {
    if (!invoiceModal) return;
    const paymentTypeLabels = {
      deposit: 'Đặt cọc giữ lịch (30%)',
      final_balance: 'Tất toán buổi chụp (70%)',
    };
    const paymentMethodLabels = {
      bank_transfer: 'Chuyển khoản VietQR (PayOS/Napas247)',
      momo: 'Ví điện tử MoMo',
      vnpay: 'Cổng thanh toán VNPAY',
      cash: 'Tiền mặt trực tiếp',
    };

    const invNumEl = document.getElementById('invNumber');
    const invIssuedAtEl = document.getElementById('invIssuedAt');
    const invClientNameEl = document.getElementById('invClientName');
    const invClientPhoneEl = document.getElementById('invClientPhone');
    const invClientEmailEl = document.getElementById('invClientEmail');
    const invPhotographerNameEl = document.getElementById('invPhotographerName');
    const invPhotographerPhoneEl = document.getElementById('invPhotographerPhone');
    const invBookingCodeEl = document.getElementById('invBookingCode');
    const invBookingDetailsEl = document.getElementById('invBookingDetails');
    const invPaymentTypeDescEl = document.getElementById('invPaymentTypeDesc');
    const invPaymentMethodDescEl = document.getElementById('invPaymentMethodDesc');
    const invTransactionCodeEl = document.getElementById('invTransactionCode');
    const invAmountEl = document.getElementById('invAmount');
    const invPackagePriceEl = document.getElementById('invPackagePrice');
    const invTotalPaidEl = document.getElementById('invTotalPaid');
    const invPaidAtEl = document.getElementById('invPaidAt');

    if (invNumEl) invNumEl.textContent = inv.invoiceNumber || `INV-${inv.paymentId || inv.bookingId}`;
    if (invIssuedAtEl) invIssuedAtEl.textContent = `Ngày lập: ${formatDate(inv.issuedAt || inv.paidAt || new Date())}`;
    if (invClientNameEl) invClientNameEl.textContent = inv.client?.name || 'Khách hàng';
    if (invClientPhoneEl) invClientPhoneEl.textContent = `SĐT: ${inv.client?.phone || '—'}`;
    if (invClientEmailEl) invClientEmailEl.textContent = `Email: ${inv.client?.email || '—'}`;
    if (invPhotographerNameEl) invPhotographerNameEl.textContent = inv.photographer?.name || 'Chưa phân công';
    if (invPhotographerPhoneEl) invPhotographerPhoneEl.textContent = `SĐT: ${inv.photographer?.phone || 'Chưa cập nhật'}`;
    if (invBookingCodeEl) invBookingCodeEl.textContent = `Đơn chụp: #${inv.bookingCode}`;
    if (invBookingDetailsEl) invBookingDetailsEl.textContent = `Gói chụp: ${inv.packageName} · Thời gian: ${formatDate(inv.bookingDate)} ${inv.startTime ? `· ${String(inv.startTime).slice(0, 5)}` : ''} · Địa điểm: ${inv.location || 'Chưa cập nhật'}`;
    if (invPaymentTypeDescEl) invPaymentTypeDescEl.textContent = paymentTypeLabels[inv.paymentType] || inv.paymentType;
    if (invPaymentMethodDescEl) invPaymentMethodDescEl.textContent = paymentMethodLabels[inv.paymentMethod] || inv.paymentMethod;
    if (invTransactionCodeEl) invTransactionCodeEl.textContent = inv.transactionCode || 'PAYOS-N247';
    if (invAmountEl) invAmountEl.textContent = formatCurrency(inv.amount);
    if (invPackagePriceEl) invPackagePriceEl.textContent = formatCurrency(inv.packagePrice);
    if (invTotalPaidEl) invTotalPaidEl.textContent = formatCurrency(inv.amount);
    if (invPaidAtEl) invPaidAtEl.textContent = inv.paidAt ? `${formatDate(inv.paidAt)} lúc ${new Date(inv.paidAt).toLocaleTimeString('vi-VN')}` : 'Đã xác nhận';

    invoiceModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  async function safeParseJson(res) {
    try {
      const text = await res.text();
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  async function openInvoiceModal(paymentId) {
    if (!invoiceModal) return;
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      showToast('Đang tải hóa đơn điện tử...', 'info');
      const res = await fetch(`/api/payments/${paymentId}/invoice`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await safeParseJson(res);
      if (!res.ok || !result || !result.success || !result.data) {
        throw new Error(result?.message || 'Không thể tải hóa đơn.');
      }
      displayInvoice(result.data);
    } catch (err) {
      console.error('Lỗi khi tải hóa đơn:', err);
      showToast(err.message || 'Không thể hiển thị hóa đơn.', 'error');
    }
  }

  async function openBookingInvoiceModal(bookingId) {
    const booking = bookings.find((b) => String(b.bookingId) === String(bookingId));
    const token = localStorage.getItem('token');

    try {
      if (token) {
        // 1. Thử gọi endpoint hóa đơn trực tiếp của booking trước
        try {
          const res = await fetch(`/api/bookings/${bookingId}/invoice`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const result = await safeParseJson(res);
          if (res.ok && result && result.success && result.data) {
            displayInvoice(result.data);
            return;
          }
        } catch { }

        // 2. Thử qua paymentId nếu booking có pendingPaymentId
        if (booking?.pendingPaymentId) {
          try {
            const payRes = await fetch(`/api/payments/${booking.pendingPaymentId}/invoice`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            const payResult = await safeParseJson(payRes);
            if (payRes.ok && payResult && payResult.success && payResult.data) {
              displayInvoice(payResult.data);
              return;
            }
          } catch { }
        }
      }

      // 3. Fallback mượt mà: Dựng hóa đơn trực tiếp từ thông tin booking hiện có
      if (booking) {
        const clientName = localStorage.getItem('userFullName') || (isPhotographerUser && currentPerspective === 'photographer' ? (booking.clientName || 'Khách hàng') : 'Khách hàng');
        const paidAmount = Number(booking.paidAmount) || Math.round((Number(booking.packagePrice || 0) * 0.3) / 1000) * 1000;
        const invoiceData = {
          invoiceNumber: `INV-${String(booking.bookingId).padStart(6, '0')}`,
          paymentId: booking.pendingPaymentId || booking.bookingId,
          bookingId: booking.bookingId,
          bookingCode: booking.bookingCode,
          bookingDate: booking.bookingDate,
          startTime: booking.startTime,
          location: booking.location,
          packageName: booking.packageName,
          packagePrice: Number(booking.packagePrice) || 0,
          amount: paidAmount,
          paymentType: (booking.paidAmount >= booking.packagePrice) ? 'final_balance' : 'deposit',
          paymentMethod: booking.pendingPaymentMethod || 'bank_transfer',
          transactionCode: `PAYOS-${booking.bookingCode}`,
          status: 'success',
          paidAt: booking.createdAt || new Date().toISOString(),
          issuedAt: new Date().toISOString(),
          client: {
            name: clientName,
            phone: booking.clientPhone || '—',
            email: '—',
          },
          photographer: {
            name: booking.photographerName || 'Nhiếp ảnh gia',
            phone: 'Chưa cập nhật',
          },
        };
        displayInvoice(invoiceData);
        return;
      }

      showToast('Không tìm thấy thông tin đơn đặt lịch.', 'error');
    } catch (err) {
      console.error('Lỗi tải hóa đơn:', err);
      showToast(err.message || 'Lỗi hiển thị hóa đơn.', 'error');
    }
  }

  function closeInvoiceModal() {
    if (!invoiceModal) return;
    invoiceModal.hidden = true;
    document.body.style.overflow = '';
  }

  async function handleSimulateWebhook(paymentId) {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      showToast('Đang mô phỏng Webhook PayOS đối soát tiền vào Napas247...', 'info');
      const res = await fetch(`/api/payments/${paymentId}/simulate-webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.message || 'Đối soát thất bại.');
      }
      showToast('🎉 Đối soát tự động PayOS Napas247 thành công! Đã khớp tiền giao dịch.', 'success');
      await loadBookings();
      if (activePaymentBooking) {
        await openPaymentModal(activePaymentBooking.bookingId);
      }
    } catch (err) {
      console.error('Lỗi mô phỏng Webhook:', err);
      showToast(err.message || 'Lỗi mô phỏng đối soát Webhook.', 'error');
    }
  }

  function initEvents() {
    // Điều hướng tháng
    const prevBtn = document.getElementById('calPrevMonth');
    const nextBtn = document.getElementById('calNextMonth');
    const todayBtn = document.getElementById('calTodayBtn');
    const refreshBtn = document.getElementById('refreshScheduleBtn');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        currentMonth--;
        if (currentMonth < 0) {
          currentMonth = 11;
          currentYear--;
        }
        renderCalendar();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentMonth++;
        if (currentMonth > 11) {
          currentMonth = 0;
          currentYear++;
        }
        renderCalendar();
      });
    }

    if (todayBtn) {
      todayBtn.addEventListener('click', () => {
        const t = new Date();
        currentYear = t.getFullYear();
        currentMonth = t.getMonth();
        renderCalendar();
      });
    }

    if (refreshBtn) {
      refreshBtn.addEventListener('click', loadBookings);
    }

    // Bộ lọc trạng thái
    filterButtons.forEach((button) => {
      button.addEventListener('click', () => {
        currentFilter = button.dataset.status;
        filterButtons.forEach((item) => item.classList.toggle('active', item === button));
        renderView();
      });
    });

    // Chuyển đổi chế độ xem: Bảng lịch vs Danh sách
    const toggleCalBtn = document.getElementById('toggleCalendarViewBtn');
    const toggleListBtn = document.getElementById('toggleListViewBtn');
    if (toggleCalBtn) toggleCalBtn.addEventListener('click', () => setViewMode('calendar'));
    if (toggleListBtn) toggleListBtn.addEventListener('click', () => setViewMode('list'));

    // Chuyển đổi góc nhìn cho thợ ảnh
    const viewPhotographerShootsBtn = document.getElementById('viewPhotographerShootsBtn');
    const viewClientShootsBtn = document.getElementById('viewClientShootsBtn');

    if (viewPhotographerShootsBtn) {
      viewPhotographerShootsBtn.addEventListener('click', () => {
        currentPerspective = 'photographer';
        viewPhotographerShootsBtn.classList.add('active');
        if (viewClientShootsBtn) viewClientShootsBtn.classList.remove('active');
        loadBookings();
      });
    }

    if (viewClientShootsBtn) {
      viewClientShootsBtn.addEventListener('click', () => {
        currentPerspective = 'client';
        viewClientShootsBtn.classList.add('active');
        if (viewPhotographerShootsBtn) viewPhotographerShootsBtn.classList.remove('active');
        loadBookings();
      });
    }

    // Event Delegation cho nút "✕ Hủy lịch" (.btn-cancel-booking)
    document.addEventListener('click', (e) => {
      const cancelBtn = e.target.closest('.btn-cancel-booking');
      if (cancelBtn) {
        const bookingId = cancelBtn.dataset.bookingId;
        if (bookingId) {
          openCancelModal(bookingId);
        }
      }
    });

    // Event Delegation cho các nút Thanh toán
    document.addEventListener('click', (e) => {
      const payBtn = e.target.closest('[data-pay-booking]');
      if (payBtn) {
        const bookingId = payBtn.dataset.payBooking;
        const payType = payBtn.dataset.payType || 'deposit';
        if (bookingId) {
          openPaymentModal(bookingId, payType);
        }
        return;
      }

      const viewPayBtn = e.target.closest('[data-view-payment]');
      if (viewPayBtn) {
        const bookingId = viewPayBtn.dataset.viewPayment;
        if (bookingId) {
          openPaymentModal(bookingId);
        }
        return;
      }

      const collectBtn = e.target.closest('[data-photographer-collect]');
      if (collectBtn) {
        const bookingId = collectBtn.dataset.photographerCollect;
        if (bookingId) {
          handlePhotographerCollect(bookingId);
        }
        return;
      }

      // Xác nhận thanh toán từ phía khách hàng (Thợ xác nhận cọc/tất toán)
      const confirmPaymentBtn = e.target.closest('[data-confirm-payment]');
      if (confirmPaymentBtn) {
        const paymentId = confirmPaymentBtn.dataset.confirmPayment;
        if (paymentId) {
          handleConfirmManualPayment(paymentId);
        }
        return;
      }

      // Mở hóa đơn điện tử / Phiếu thu
      const invoiceBtn = e.target.closest('[data-payment-invoice]');
      if (invoiceBtn) {
        const paymentId = invoiceBtn.dataset.paymentInvoice;
        if (paymentId) openInvoiceModal(paymentId);
        return;
      }

      const bookingInvoiceBtn = e.target.closest('[data-view-booking-invoice]');
      if (bookingInvoiceBtn) {
        const bookingId = bookingInvoiceBtn.dataset.viewBookingInvoice;
        if (bookingId) openBookingInvoiceModal(bookingId);
        return;
      }

      // Mở thư viện chọn ảnh sửa (Photo Proofing)
      const proofingBtn = e.target.closest('[data-open-proofing]');
      if (proofingBtn && window.PhotoProofing) {
        const bookingId = proofingBtn.dataset.openProofing;
        const role = proofingBtn.dataset.proofingRole || null;
        if (bookingId) window.PhotoProofing.open(bookingId, role);
        return;
      }

      // Mở modal bàn giao / tải ảnh hoàn thiện (Deliverables)
      const deliverablesBtn = e.target.closest('[data-open-deliverables]');
      if (deliverablesBtn && window.PhotoProofing) {
        const bookingId = deliverablesBtn.dataset.openDeliverables;
        const role = deliverablesBtn.dataset.deliverablesRole || 'client';
        if (bookingId) window.PhotoProofing.openDeliverables(bookingId, role);
        return;
      }

      // Mô phỏng Webhook đối soát Napas247 tức thì
      const simWebhookBtn = e.target.closest('[data-simulate-payment]');
      if (simWebhookBtn) {
        const paymentId = simWebhookBtn.dataset.simulatePayment;
        if (paymentId) handleSimulateWebhook(paymentId);
        return;
      }

      // Sao chép nội dung vào Clipboard
      const copyBtn = e.target.closest('[data-copy]');
      if (copyBtn) {
        const textToCopy = copyBtn.dataset.copy;
        if (textToCopy) {
          navigator.clipboard.writeText(textToCopy).then(() => {
            const originalText = copyBtn.textContent;
            copyBtn.textContent = 'Đã chép! ✓';
            copyBtn.classList.add('copied');
            setTimeout(() => {
              copyBtn.textContent = originalText;
              copyBtn.classList.remove('copied');
            }, 1800);
          }).catch(() => {
            showToast('Không thể sao chép tự động.', 'error');
          });
        }
      }
    });

    // Chuyển đổi phương thức thanh toán trong modal
    document.querySelectorAll('.pay-method-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.pay-method-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');

        const method = tab.dataset.method;
        selectedPaymentMethod = method;

        // Ẩn tất cả panel và hiện panel được chọn
        const panelMap = {
          bank_transfer: document.getElementById('payPanelVietqr'),
          momo: document.getElementById('payPanelMomo'),
          vnpay: document.getElementById('payPanelVnpay'),
          cash: document.getElementById('payPanelCash'),
        };

        Object.values(panelMap).forEach((p) => {
          if (p) p.classList.remove('active');
          if (p) p.hidden = true;
        });

        const activePanel = panelMap[method];
        if (activePanel) {
          activePanel.classList.add('active');
          activePanel.hidden = false;
        }
      });
    });

    // Thay đổi loại thanh toán (Cọc 30% vs Tất toán 70%)
    if (payTypeDepositRadio) {
      payTypeDepositRadio.addEventListener('change', () => {
        if (payTypeDepositRadio.checked) {
          selectedPaymentType = 'deposit';
          updatePaymentMethodDisplay();
        }
      });
    }

    if (payTypeBalanceRadio) {
      payTypeBalanceRadio.addEventListener('change', () => {
        if (payTypeBalanceRadio.checked) {
          selectedPaymentType = 'final_balance';
          updatePaymentMethodDisplay();
        }
      });
    }

    // Nút xác nhận "Tôi đã chuyển khoản thành công"
    if (payModalSimulateSuccessBtn) {
      payModalSimulateSuccessBtn.addEventListener('click', handlePaymentRequest);
    }

    // Đóng Modal thanh toán
    if (payModalCloseBtn) payModalCloseBtn.addEventListener('click', closePaymentModal);
    if (payModalCloseFooterBtn) payModalCloseFooterBtn.addEventListener('click', closePaymentModal);

    if (paymentModal) {
      paymentModal.addEventListener('click', (e) => {
        if (e.target === paymentModal) {
          closePaymentModal();
        }
      });
    }

    // Đóng modal thanh toán khi nhấn Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isPaymentModalOpen) {
        closePaymentModal();
      }
    });

    // Sự kiện trong Modal Hủy Lịch
    if (cancelBookingReasonInput) {
      cancelBookingReasonInput.addEventListener('input', validateCancelReason);
    }

    if (cancelModalConfirmBtn) {
      cancelModalConfirmBtn.addEventListener('click', handleConfirmCancel);
    }

    if (cancelModalCloseBtn) {
      cancelModalCloseBtn.addEventListener('click', closeCancelModal);
    }

    if (cancelModalCancelBtn) {
      cancelModalCancelBtn.addEventListener('click', closeCancelModal);
    }

    // Sự kiện trong Modal Hóa đơn điện tử
    if (invoiceModalCloseBtn) invoiceModalCloseBtn.addEventListener('click', closeInvoiceModal);
    if (invoiceModalCloseFooterBtn) invoiceModalCloseFooterBtn.addEventListener('click', closeInvoiceModal);
    if (invoicePrintBtn) {
      invoicePrintBtn.addEventListener('click', () => {
        const invNum = document.getElementById('invNumber')?.textContent?.trim() || 'PDUN-FOTO';
        const originalTitle = document.title;
        document.title = `Hoa-don-${invNum}`;
        window.print();
        window.addEventListener('afterprint', () => {
          document.title = originalTitle;
        }, { once: true });
      });
    }

    if (invoiceModal) {
      invoiceModal.addEventListener('click', (e) => {
        if (e.target === invoiceModal) closeInvoiceModal();
      });
    }

    // Đóng modal khi bấm vào vùng backdrop bên ngoài
    if (cancelBookingModal) {
      cancelBookingModal.addEventListener('click', (e) => {
        if (e.target === cancelBookingModal) {
          closeCancelModal();
        }
      });
    }

    // Đóng modal khi nhấn phím Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (isCancelModalOpen) closeCancelModal();
        if (invoiceModal && !invoiceModal.hidden) closeInvoiceModal();
      }
    });

    // Lắng nghe thông báo Real-time để làm mới dữ liệu
    window.addEventListener('notification_received', (e) => {
      const payload = e.detail;
      if (payload && ['payment_success', 'booking_confirmed', 'booking_cancelled', 'deliverables_ready', 'system'].includes(payload.type)) {
        loadBookings();
        if (activePaymentBooking) {
          openPaymentModal(activePaymentBooking.bookingId);
        }
      }
    });

    window.addEventListener('proofing_changed', () => {
      loadBookings();
    });

    window.addEventListener('reschedule_changed', () => {
      loadBookings();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initEvents();
    loadBookings();
  });
})();
