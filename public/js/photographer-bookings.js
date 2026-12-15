const token = localStorage.getItem('token') || '';
const userRole = localStorage.getItem('userRole') || '';

// Phân quyền bảo vệ: Chặn truy cập nếu không phải Nhiếp ảnh gia
if (!token || userRole !== 'photographer') {
  alert('Trang này chỉ dành cho tài khoản nhiếp ảnh gia!');
  window.location.replace(token ? '/pages/my-bookings.html' : '/pages/auth.html');
}

const requestList = document.getElementById('requestList');
const confirmedList = document.getElementById('confirmedList');
const editRequestsList = document.getElementById('editRequestsList');
const scheduleStatus = document.getElementById('scheduleStatus');
const scheduleState = { bookings: [], unavailableSlots: [], galleryEditRequests: [], proofingRequests: [], weatherAlerts: {}, pendingReschedules: {}, pendingCount: 0, previousPendingCount: null, calendarDate: new Date() };
const urlQueryParams = new URLSearchParams(window.location.search);
let highlightClientId = Number(urlQueryParams.get('highlightClient')) || null;
let didScrollToEditRequests = false;
const statusLabels = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', in_progress: 'Đang diễn ra', completed: 'Hoàn thành', cancelled: 'Đã hủy', rejected: 'Đã từ chối' };

function escapeHtml(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

function formatDate(value) {
  if (!value) return 'Chưa có ngày';
  const normalized = String(value).slice(0, 10);
  const [year, month, day] = normalized.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? normalized : date.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function formatTimeAgo(isoDate) {
  if (!isoDate) return '';
  const diff = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
  if (diff < 60) return 'Vừa xong';
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })} ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
}

function formatMoney(value) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function parseBudget(booking) {
  const low = Number(booking.minBudget);
  const high = Number(booking.maxBudget);
  if (!Number.isFinite(low) || !Number.isFinite(high) || low <= 0 || high < low) return '';
  return low === high ? formatMoney(low) : `${formatMoney(low)} – ${formatMoney(high)}`;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  const result = await response.json();
  if (response.status === 401) {
    localStorage.removeItem('token');
    window.location.href = '/pages/auth.html';
    throw new Error('Phiên đăng nhập đã hết hạn.');
  }
  if (!response.ok || !result.success) throw new Error(result.message || 'Không thể tải lịch chụp.');
  return result;
}

function renderBooking(booking, isRequest) {
  const title = booking.title || booking.packageName || 'Buổi chụp';
  const status = statusLabels[booking.status] || booking.status;
  const time = String(booking.startTime || '').slice(0, 5);
  const budget = parseBudget(booking);
  const description = booking.description || booking.note || '';
  const referenceImage = booking.referenceImage && /^\/images\/uploads\/[A-Za-z0-9._-]+$/.test(booking.referenceImage)
    ? `<a href="${escapeHtml(booking.referenceImage)}" target="_blank" rel="noopener noreferrer">Xem ảnh tham khảo</a>`
    : '';
  const paymentTag = booking.paymentStatus === 'fully_paid'
    ? '<span class="payment-tag fully_paid">🟢 Đã tất toán</span>'
    : (booking.paymentStatus === 'deposit_paid'
      ? `<span class="payment-tag deposit_paid">🔵 Đã cọc (${formatMoney(booking.paidAmount)})</span>`
      : '<span class="payment-tag unpaid">🟡 Chưa thanh toán</span>');

  const canCollect = !isRequest && booking.paymentStatus !== 'fully_paid' && booking.status !== 'cancelled';
  const proofCount = Number(booking.proofCount) || 0;
  const selectedProofCount = Number(booking.selectedProofCount) || 0;
  const isProofSubmitted = booking.proofingStatus === 'submitted';
  const hasDeliverables = Boolean(booking.rawPhotosLink || booking.editedPhotosLink);
  const proofingBtnLabel = isProofSubmitted
    ? `✅ Khách đã chốt ${selectedProofCount} ảnh`
    : (proofCount > 0 ? `📸 Chọn ảnh sửa (${selectedProofCount}/${proofCount})` : '📸 Tải ảnh demo chọn sửa');
  const weatherAlert = scheduleState.weatherAlerts?.[booking.bookingId];
  const pendingResched = scheduleState.pendingReschedules?.[booking.bookingId];
  const weatherPillHtml = window.WeatherReschedule && weatherAlert
    ? window.WeatherReschedule.renderBadgeHtml(weatherAlert, booking.bookingId)
    : '';
  const pendingReschedHtml = window.WeatherReschedule && pendingResched
    ? window.WeatherReschedule.renderPendingBannerHtml(pendingResched)
    : '';
  const canCheckWeather = ['pending', 'confirmed'].includes(booking.status);

  return `
    <article class="booking-card ${isRequest ? 'pending-card' : 'confirmed-card'}">
      <div class="booking-main">
        <div class="booking-title-row"><h3>${escapeHtml(title)}</h3><span class="booking-code">${escapeHtml(booking.bookingCode)}</span><span class="booking-status ${escapeHtml(booking.status)}">${escapeHtml(status)}</span>${weatherPillHtml}</div>
        <div class="booking-meta"><span>${escapeHtml(formatDate(booking.bookingDate))}</span><span>${escapeHtml(time)}</span><span>${escapeHtml(booking.location)}</span></div>
        <p class="booking-description">${escapeHtml(description || 'Khách chưa ghi thêm mô tả.')}</p>
        <div class="booking-extra"><span>Khách: <strong>${escapeHtml(booking.clientName)}</strong></span><a href="tel:${escapeHtml(booking.clientPhone)}">${escapeHtml(booking.clientPhone)}</a><span>${escapeHtml(booking.clientEmail)}</span><span>${escapeHtml(booking.packageName)} · ${Number(booking.durationMinutes) || 0} phút</span>${referenceImage}</div>
        ${pendingReschedHtml}
        ${booking.pendingPaymentId ? `
          <div class="pending-payment-notice" style="background:#fffbeb; border:1.5px solid #f59e0b; border-radius:8px; padding:10px 14px; margin-top:10px; color:#92400e;">
            <div style="font-weight:700; font-size:13.5px; display:flex; align-items:center; gap:6px;">
              <span>💰</span> Khách đã gửi xác nhận ${booking.pendingPaymentType === 'deposit' ? 'tiền cọc 30%' : 'tất toán'}: <strong style="color:#b45309;">${formatMoney(booking.pendingPaymentAmount)}</strong>
            </div>
            <div style="font-size:12px; margin-top:4px; color:#78350f;">
              Hình thức: <strong>${booking.pendingPaymentMethod === 'bank_transfer' ? 'Chuyển khoản VietQR' : (booking.pendingPaymentMethod === 'momo' ? 'Ví MoMo' : 'Tiền mặt')}</strong>
            </div>
          </div>
        ` : ''}
      </div>
      <div class="booking-side">
        ${budget ? `<span class="booking-price">${escapeHtml(budget)}</span>` : `<span class="booking-price">${escapeHtml(formatMoney(booking.packagePrice))}</span>`}
        ${paymentTag}
        <button type="button" class="btn-chat-booking" data-open-chat="${Number(booking.bookingId)}" data-booking-code="${escapeHtml(booking.bookingCode)}" data-other-name="${escapeHtml(booking.clientName)}" data-other-role="Khách hàng">💬 Nhắn tin</button>
        ${canCheckWeather ? `<button type="button" data-open-weather-reschedule="${Number(booking.bookingId)}" style="width:100%; padding:8px 12px; border-radius:6px; font-weight:700; font-size:12.5px; cursor:pointer; background:#f0f9ff; color:#0369a1; border:1px solid #bae6fd;">🌤️ Thời tiết & Dời lịch</button>` : ''}
        ${!isRequest ? `
          <a href="/pages/contract-view.html?bookingId=${Number(booking.bookingId)}" target="_blank" style="display:flex; align-items:center; justify-content:center; gap:6px; width:100%; padding:8px 12px; border-radius:6px; font-weight:700; font-size:12.5px; text-decoration:none; background:#fff7ed; color:#c2410c; border:1px solid #fdba74;">📜 Hợp đồng điện tử & Ký số</a>
          <a href="/pages/moodboard-studio.html?bookingId=${Number(booking.bookingId)}" target="_blank" style="display:flex; align-items:center; justify-content:center; gap:6px; width:100%; padding:8px 12px; border-radius:6px; font-weight:700; font-size:12.5px; text-decoration:none; background:#fdf4ff; color:#a21caf; border:1px solid #f0abfc;">🎨 Moodboard & Kịch bản chụp</a>
          <button type="button" data-open-proofing="${Number(booking.bookingId)}" style="width:100%; padding:8px 12px; border-radius:6px; font-weight:700; font-size:12.5px; cursor:pointer; background:${isProofSubmitted ? '#ecfdf5' : '#fff7ed'}; color:${isProofSubmitted ? '#047857' : '#c2410c'}; border:1px solid ${isProofSubmitted ? '#a7f3d0' : '#fdba74'};">${proofingBtnLabel}</button>
          <button type="button" data-open-deliverables="${Number(booking.bookingId)}" style="width:100%; padding:8px 12px; border-radius:6px; font-weight:600; font-size:12.5px; cursor:pointer; background:#f8fafc; color:#334155; border:1px solid #cbd5e1;">${hasDeliverables ? '🎁 Cập nhật link bàn giao' : '🎁 Bàn giao ảnh hoàn thiện'}</button>
          ${booking.clientId ? `<a href="/pages/photographer-client-gallery.html?clientId=${Number(booking.clientId)}" style="display:block; text-align:center; width:100%; padding:7px 12px; border-radius:6px; font-weight:600; font-size:12.5px; text-decoration:none; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe;">🖼️ Đẩy ảnh lên trang khách</a>` : ''}
        ` : ''}
        ${booking.pendingPaymentId ? `
          <button type="button" class="confirm-payment-btn" data-confirm-payment="${Number(booking.pendingPaymentId)}" style="background:linear-gradient(135deg, #10b981, #059669); color:#fff; border:none; padding:10px 14px; border-radius:6px; font-weight:700; font-size:13px; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px; box-shadow:0 4px 10px rgba(16,185,129,0.35); width:100%; transition:all 0.2s;">
            <span>✓</span> Xác nhận đã nhận tiền cọc (${formatMoney(booking.pendingPaymentAmount)})
          </button>
        ` : ''}
        ${isRequest ? `
          <div class="booking-actions-stack" style="display:flex; flex-direction:column; gap:8px; width:100%;">
            <button class="confirm-button" type="button" data-confirm-booking="${Number(booking.bookingId)}">Xác nhận buổi chụp</button>
            <button class="reject-button" type="button" data-reject-booking="${Number(booking.bookingId)}" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:8px 12px; border-radius:6px; font-weight:600; cursor:pointer; font-size:13px; transition:all 0.2s;">Từ chối lịch</button>
          </div>
        ` : ''}
        ${canCollect ? `<button class="collect-money-btn" type="button" data-collect-money="${Number(booking.bookingId)}">💵 Thu tiền</button>` : ''}
      </div>
    </article>
  `;
}

function renderSchedule() {
  const pending = scheduleState.bookings.filter((booking) => booking.status === 'pending');
  const confirmed = scheduleState.bookings.filter((booking) => ['confirmed', 'in_progress', 'completed'].includes(booking.status));
  const selectedDate = document.getElementById('scheduleDate').value;
  const selectedBookings = selectedDate
    ? confirmed.filter((booking) => String(booking.bookingDate).slice(0, 10) === selectedDate)
    : confirmed;
  document.getElementById('pendingCount').textContent = String(pending.length);
  document.getElementById('confirmedCount').textContent = String(confirmed.length);
  document.getElementById('upcomingCount').textContent = String(confirmed.filter((booking) => String(booking.bookingDate).slice(0, 10) >= todayIso()).length);
  document.getElementById('requestCountLabel').textContent = `${pending.length} yêu cầu`;
  requestList.innerHTML = pending.length
    ? pending.map((booking) => renderBooking(booking, true)).join('')
    : '<div class="empty-state"><strong>Chưa có yêu cầu đặt lịch mới</strong><span>Khi khách chọn bạn và gửi yêu cầu, thông tin buổi chụp sẽ xuất hiện tại đây.</span></div>';

  // Kiểm tra ngày được chọn có lịch bận hay không
  const blockedForSelectedDate = (scheduleState.unavailableSlots || []).filter(
    (slot) => String(slot.slotDate).slice(0, 10) === selectedDate
  );

  let blockedHtml = '';
  if (blockedForSelectedDate.length > 0) {
    blockedHtml = blockedForSelectedDate.map((slot) => `
      <div class="blocked-slot-card" style="background: #f8fafc; border: 1px dashed #94a3b8; border-radius: 8px; padding: 12px 16px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
        <div>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="font-size: 14px;">🔒</span>
            <strong style="color: #334155; font-size: 13.5px;">Lịch bận cá nhân / Khóa lịch</strong>
            <span style="display: inline-block; padding: 2px 8px; background: #e2e8f0; color: #475569; border-radius: 999px; font-size: 11px; font-weight: 600;">
              ${slot.isAllDay ? 'Cả ngày' : `${String(slot.startTime).slice(0, 5)} - ${String(slot.endTime).slice(0, 5)}`}
            </span>
          </div>
          <p style="margin: 4px 0 0 20px; font-size: 12.5px; color: #64748b;">${escapeHtml(slot.reason || 'Bận việc riêng')}</p>
        </div>
        <button type="button" class="btn-delete-blocked-slot" data-delete-slot-id="${slot.slotId}" style="padding: 6px 12px; background: #fee2e2; color: #dc2626; border: 1px solid #fca5a5; border-radius: 6px; font-size: 12px; font-weight: 600; cursor: pointer; transition: all 0.2s;">
          Mở lại lịch
        </button>
      </div>
    `).join('');
  }

  const bookingsHtml = selectedBookings.length
    ? selectedBookings.map((booking) => renderBooking(booking, false)).join('')
    : (blockedForSelectedDate.length ? '' : `<div class="empty-state"><strong>${selectedDate ? 'Ngày này chưa có buổi chụp đã xác nhận' : 'Chưa có buổi chụp đã xác nhận'}</strong><span>Sau khi xác nhận yêu cầu, lịch sẽ xuất hiện ở đây kèm thông tin buổi chụp.</span></div>`);

  confirmedList.innerHTML = blockedHtml + bookingsHtml;
  document.getElementById('selectedScheduleDate').textContent = formatDate(selectedDate);
  renderCalendar(confirmed, selectedDate);
  renderNotification(pending);
}

function toDateKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function renderCalendar(confirmedBookings, selectedDate) {
  const year = scheduleState.calendarDate.getFullYear();
  const month = scheduleState.calendarDate.getMonth();
  const monthLabel = scheduleState.calendarDate.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' });
  document.getElementById('calendarMonthLabel').textContent = monthLabel;

  const daysWithBookings = new Set(confirmedBookings.map((booking) => String(booking.bookingDate).slice(0, 10)));
  const daysWithBlocked = new Set((scheduleState.unavailableSlots || []).map((slot) => String(slot.slotDate).slice(0, 10)));

  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;
  const cells = [];

  for (let cellIndex = 0; cellIndex < cellCount; cellIndex += 1) {
    const day = cellIndex - firstDayOffset + 1;
    if (day < 1 || day > daysInMonth) {
      cells.push('<span class="calendar-empty" aria-hidden="true"></span>');
      continue;
    }
    const dateKey = toDateKey(year, month, day);
    const hasBooking = daysWithBookings.has(dateKey);
    const isBlocked = daysWithBlocked.has(dateKey);
    const isSelected = selectedDate === dateKey;
    const isToday = todayIso() === dateKey;
    const classes = ['calendar-day', hasBooking ? 'has-booking' : '', isBlocked ? 'is-blocked' : '', isSelected ? 'selected' : '', isToday ? 'today' : ''].filter(Boolean).join(' ');
    const bookingLabel = hasBooking ? ', có lịch đã xác nhận' : (isBlocked ? ', có lịch bận' : '');
    cells.push(`<button class="${classes}" type="button" data-schedule-date="${dateKey}" aria-pressed="${isSelected}" aria-label="${day} ${monthLabel}${bookingLabel}">${day}${hasBooking ? '<span class="calendar-booking-dot" aria-hidden="true"></span>' : ''}</button>`);
  }
  document.getElementById('scheduleCalendarDays').innerHTML = cells.join('');
}

function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function renderNotification(pending) {
  const alert = document.getElementById('newBookingAlert');
  alert.hidden = pending.length === 0;
  if (!pending.length) return;
  const title = document.getElementById('newBookingAlertTitle');
  const copy = document.getElementById('newBookingAlertCopy');
  title.textContent = pending.length === 1 ? 'Bạn có yêu cầu đặt lịch mới' : `Bạn có ${pending.length} yêu cầu đặt lịch mới`;
  copy.textContent = `${pending[0].clientName} · ${pending[0].title || pending[0].packageName} · ${formatDate(pending[0].bookingDate)}`;
  if (scheduleState.previousPendingCount !== null && pending.length > scheduleState.previousPendingCount) {
    alert.classList.remove('has-new-request');
    requestAnimationFrame(() => alert.classList.add('has-new-request'));
  }
  scheduleState.previousPendingCount = pending.length;
}

async function loadChatInbox() {
  const inboxList = document.getElementById('chatInboxList');
  const countLabel = document.getElementById('chatInboxCountLabel');
  const unreadBadge = document.getElementById('unreadChatCount');
  if (!inboxList) return;

  try {
    const res = await api('/api/bookings/photographer/chat-inbox');
    const items = res.data || [];
    const totalUnread = Number(res.totalUnread) || 0;

    if (unreadBadge) {
      unreadBadge.textContent = totalUnread > 0 ? `${totalUnread} tin mới` : '0 tin mới';
      if (totalUnread > 0) {
        unreadBadge.style.color = '#ef4444';
      } else {
        unreadBadge.style.color = '';
      }
    }

    if (countLabel) {
      countLabel.textContent = `${items.length} cuộc trò chuyện`;
    }

    if (!items.length) {
      inboxList.innerHTML = '<div class="chat-inbox-empty">Chưa có cuộc trò chuyện nào từ khách hàng.</div>';
      return;
    }

    const currentUserId = Number(localStorage.getItem('userId')) || null;

    inboxList.innerHTML = items.map((item) => {
      const initial = (item.clientName || 'K').trim().charAt(0).toUpperCase();
      const hasUnread = (Number(item.unreadCount) || 0) > 0;
      const snippet = item.lastMessage
        ? escapeHtml(item.lastMessage)
        : (item.lastAttachmentUrl ? '📷 [Hình ảnh đính kèm]' : 'Chưa có tin nhắn trao đổi');
      const senderPrefix = item.lastSenderName
        ? (Number(item.lastSenderId) === currentUserId ? 'Bạn: ' : `${escapeHtml(item.lastSenderName)}: `)
        : '';
      const timeStr = item.lastMessageTime ? formatTimeAgo(item.lastMessageTime) : formatDate(item.bookingDate);

      return `
        <article class="chat-inbox-item ${hasUnread ? 'has-unread' : ''}"
                 data-open-chat="${Number(item.bookingId)}"
                 data-booking-code="${escapeHtml(item.bookingCode)}"
                 data-other-name="${escapeHtml(item.clientName)}"
                 data-other-role="Khách hàng">
          <div class="chat-inbox-main">
            <div class="chat-inbox-avatar">${escapeHtml(initial)}</div>
            <div class="chat-inbox-content">
              <div class="chat-inbox-header">
                <span class="chat-inbox-name">${escapeHtml(item.clientName)}</span>
                <span class="chat-inbox-code">${escapeHtml(item.bookingCode)}</span>
                <span class="chat-inbox-package">${escapeHtml(item.packageName || 'Gói chụp')}</span>
                <span class="booking-status ${escapeHtml(item.bookingStatus)}">${escapeHtml(statusLabels[item.bookingStatus] || item.bookingStatus)}</span>
              </div>
              <div class="chat-inbox-snippet">${senderPrefix}${snippet}</div>
            </div>
          </div>
          <div class="chat-inbox-meta">
            <span class="chat-inbox-time">${escapeHtml(timeStr)}</span>
            ${hasUnread ? `<span class="chat-inbox-unread-pill">${item.unreadCount} tin mới</span>` : ''}
            <button type="button" class="btn-chat-booking"
                    data-open-chat="${Number(item.bookingId)}"
                    data-booking-code="${escapeHtml(item.bookingCode)}"
                    data-other-name="${escapeHtml(item.clientName)}"
                    data-other-role="Khách hàng">💬 Trả lời</button>
          </div>
        </article>
      `;
    }).join('');
  } catch (err) {
    console.error('Lỗi khi tải hộp thư tin nhắn thợ ảnh:', err);
    if (inboxList) {
      inboxList.innerHTML = '<div class="chat-inbox-empty">Không thể tải hộp thư tin nhắn.</div>';
    }
  }
}

async function loadSchedule({ quiet = false } = {}) {
  if (!quiet) {
    scheduleStatus.textContent = 'Đang tải lịch chụp...';
    scheduleStatus.classList.remove('success');
  }
  try {
    loadChatInbox();
    const [result, unavailRes] = await Promise.all([
      api('/api/bookings/photographer/mine'),
      api('/api/photographers/me/unavailable-slots').catch(() => ({ data: [] })),
    ]);
    scheduleState.bookings = result.data || [];
    scheduleState.pendingCount = Number(result.pendingCount) || 0;
    scheduleState.unavailableSlots = unavailRes?.data || [];
    renderSchedule();
    renderBlockedDatesModalList();
    loadEditRequests();
    if (window.WeatherReschedule) {
      window.WeatherReschedule.loadAlerts('photographer').then((alertsData) => {
        scheduleState.weatherAlerts = alertsData.alertsByBookingId || {};
        scheduleState.pendingReschedules = alertsData.pendingReschedulesByBookingId || {};
        window.WeatherReschedule.renderOverviewCard(
          document.getElementById('weatherOverviewSection'),
          { alertsData, bookings: scheduleState.bookings },
        );
        renderSchedule();
      });
    }
    scheduleStatus.textContent = quiet ? '' : 'Lịch được cập nhật.';
    scheduleStatus.classList.add('success');
    if (!quiet) {
      setTimeout(() => {
        if (scheduleStatus && scheduleStatus.textContent === 'Lịch được cập nhật.') {
          scheduleStatus.textContent = '';
          scheduleStatus.classList.remove('success');
        }
      }, 3000);
    }
  } catch (error) {
    scheduleStatus.textContent = error.message || 'Không thể tải lịch chụp.';
    scheduleStatus.classList.remove('success');
  }
}

async function confirmBooking(button) {
  const bookingId = button.dataset.confirmBooking;
  button.disabled = true;
  button.textContent = 'Đang xác nhận...';
  try {
    const result = await api(`/api/bookings/photographer/${encodeURIComponent(bookingId)}/confirm`, { method: 'PATCH' });
    scheduleStatus.textContent = result.message || 'Đã xác nhận buổi chụp.';
    scheduleStatus.classList.add('success');
    await loadSchedule({ quiet: true });
  } catch (error) {
    scheduleStatus.textContent = error.message || 'Không thể xác nhận buổi chụp.';
    scheduleStatus.classList.remove('success');
    button.disabled = false;
    button.textContent = 'Xác nhận buổi chụp';
  }
}

async function rejectBooking(button) {
  const bookingId = button.dataset.rejectBooking;
  const booking = scheduleState.bookings.find((b) => Number(b.bookingId) === Number(bookingId));
  const reason = prompt(`Nhập lý do từ chối yêu cầu đặt lịch #${booking?.bookingCode || bookingId} (tối thiểu 5 ký tự):`);
  if (reason === null) return;
  const trimmed = reason.trim();
  if (trimmed.length < 5) {
    alert("Lý do từ chối phải có ít nhất 5 ký tự.");
    return;
  }

  button.disabled = true;
  button.textContent = "Đang từ chối...";
  try {
    const result = await api(`/api/bookings/photographer/${encodeURIComponent(bookingId)}/reject`, {
      method: "PATCH",
      body: JSON.stringify({ reason: trimmed }),
    });
    scheduleStatus.textContent = result.message || "Đã từ chối đơn đặt lịch.";
    scheduleStatus.classList.add("success");
    await loadSchedule({ quiet: true });
  } catch (error) {
    scheduleStatus.textContent = error.message || "Không thể từ chối lịch chụp.";
    scheduleStatus.classList.remove("success");
    button.disabled = false;
    button.textContent = "Từ chối lịch";
  }
}

async function confirmPayment(button) {
  const paymentId = button.dataset.confirmPayment;
  if (!paymentId) return;

  if (!confirm('Xác nhận bạn đã nhận được số tiền thanh toán này từ khách hàng?')) return;

  button.disabled = true;
  button.textContent = 'Đang xác nhận...';
  try {
    const result = await api(`/api/payments/${encodeURIComponent(paymentId)}/confirm-manual`, {
      method: 'PATCH',
    });
    scheduleStatus.textContent = result.message || 'Đã xác nhận thanh toán thành công!';
    scheduleStatus.classList.add('success');
    await loadSchedule({ quiet: true });
  } catch (error) {
    scheduleStatus.textContent = error.message || 'Không thể xác nhận thanh toán.';
    scheduleStatus.classList.remove('success');
    button.disabled = false;
    button.textContent = 'Xác nhận đã nhận tiền cọc';
  }
}

requestList.addEventListener('click', (event) => {
  const confirmBtn = event.target.closest('[data-confirm-booking]');
  if (confirmBtn) confirmBooking(confirmBtn);
  const rejectBtn = event.target.closest('[data-reject-booking]');
  if (rejectBtn) rejectBooking(rejectBtn);
  const confirmPayBtn = event.target.closest('[data-confirm-payment]');
  if (confirmPayBtn) confirmPayment(confirmPayBtn);
});

confirmedList.addEventListener('click', async (event) => {
  const confirmPayBtn = event.target.closest('[data-confirm-payment]');
  if (confirmPayBtn) {
    confirmPayment(confirmPayBtn);
    return;
  }
  const button = event.target.closest('[data-collect-money]');
  if (!button) return;
  const bookingId = button.dataset.collectMoney;
  const booking = scheduleState.bookings.find((b) => Number(b.bookingId) === Number(bookingId));
  if (!booking) return;

  const isDeposit = (Number(booking.paidAmount) || 0) === 0;
  const promptType = isDeposit ? 'đặt cọc (30%)' : 'tất toán toàn bộ (70%)';
  if (!confirm(`Xác nhận bạn đã nhận tiền mặt (${promptType}) từ khách hàng cho đơn #${booking.bookingCode}?`)) return;

  button.disabled = true;
  button.textContent = 'Đang xử lý...';
  try {
    const res = await api('/api/payments/manual-collect', {
      method: 'POST',
      body: JSON.stringify({
        bookingId: Number(bookingId),
        paymentType: isDeposit ? 'deposit' : 'final_balance',
        paymentMethod: 'cash',
      }),
    });
    scheduleStatus.textContent = res.message || 'Đã ghi nhận thu tiền thành công!';
    scheduleStatus.classList.add('success');
    await loadSchedule({ quiet: true });
  } catch (err) {
    scheduleStatus.textContent = err.message || 'Không thể ghi nhận thu tiền.';
    scheduleStatus.classList.remove('success');
    button.disabled = false;
    button.textContent = '💵 Thu tiền';
  }
});
document.getElementById('refreshSchedule').addEventListener('click', () => {
  loadSchedule();
  loadChatInbox();
  loadEditRequests();
});

const editRequestMetricCard = document.getElementById('editRequestMetricCard');
if (editRequestMetricCard) {
  editRequestMetricCard.addEventListener('click', () => {
    const section = document.getElementById('editRequestsSection');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function renderEditRequests() {
  if (!editRequestsList) return;
  const galleryReqs = scheduleState.galleryEditRequests || [];
  const proofingReqs = scheduleState.proofingRequests || [];
  const totalRequests = galleryReqs.length + proofingReqs.length;
  const totalPhotos = galleryReqs.reduce((s, r) => s + (r.photos?.length || 0), 0)
    + proofingReqs.reduce((s, r) => s + (r.photos?.length || 0), 0);
  const submittedCount = galleryReqs.filter((r) => r.selectionStatus === 'submitted').length
    + proofingReqs.filter((r) => r.status === 'submitted').length;

  const metricEl = document.getElementById('editRequestMetricCount');
  if (metricEl) {
    metricEl.textContent = totalRequests > 0 ? `${totalRequests} (${totalPhotos} ảnh)` : '0';
  }
  const countLabel = document.getElementById('editRequestCountLabel');
  if (countLabel) {
    countLabel.textContent = totalRequests > 0 ? `${totalRequests} yêu cầu · ${totalPhotos} ảnh` : '0 yêu cầu';
  }

  const alertEl = document.getElementById('newEditRequestAlert');
  const alertTitle = document.getElementById('newEditRequestAlertTitle');
  const alertCopy = document.getElementById('newEditRequestAlertCopy');
  if (alertEl && alertTitle && alertCopy) {
    if (submittedCount > 0) {
      const firstSubmitted = galleryReqs.find((r) => r.selectionStatus === 'submitted')
        || proofingReqs.find((r) => r.status === 'submitted');
      alertEl.hidden = false;
      alertTitle.textContent = submittedCount === 1
        ? 'Bạn có 1 yêu cầu chỉnh sửa ảnh mới từ khách hàng'
        : `Bạn có ${submittedCount} yêu cầu chỉnh sửa ảnh từ khách hàng`;
      alertCopy.textContent = firstSubmitted
        ? `${firstSubmitted.clientName} · ${firstSubmitted.albumTitle || `Đơn #${firstSubmitted.bookingCode}`} · ${(firstSubmitted.photos || []).length} ảnh cần chỉnh sửa`
        : '';
    } else {
      alertEl.hidden = true;
    }
  }

  if (!totalRequests) {
    editRequestsList.innerHTML = `
      <div class="empty-state">
        <strong>Chưa có yêu cầu chỉnh sửa ảnh nào</strong>
        <span>Khi khách hàng thả tim chọn ảnh (tối đa 10 ảnh/album) kèm ghi chú sửa và bấm gửi, toàn bộ ảnh cần chỉnh sửa sẽ hiển thị trực tiếp tại đây.</span>
      </div>
    `;
    return;
  }

  const galleryHtml = galleryReqs.map((req) => {
    const isSubmitted = req.selectionStatus === 'submitted';
    const isHighlighted = highlightClientId && Number(req.clientUserId) === highlightClientId;
    const initial = String(req.clientName || 'K').trim().charAt(0).toUpperCase() || 'K';
    const photos = req.photos || [];
    const fileNamesCsv = photos.map((p) => p.fileName || p.photoUrl).join(', ');
    const galleryHref = `/pages/photographer-client-gallery.html?clientId=${Number(req.clientUserId)}&album=${encodeURIComponent(req.albumTitle)}&filter=favorites`;

    return `
      <article class="edit-request-card ${isSubmitted ? 'is-submitted' : 'is-selecting'} ${isHighlighted ? 'is-highlighted' : ''}" data-er-client="${Number(req.clientUserId)}">
        <div class="edit-request-header">
          <div class="edit-request-client-row">
            <div class="edit-request-avatar">${escapeHtml(initial)}</div>
            <div>
              <div class="edit-request-title-line">
                <h3>${escapeHtml(req.clientName)}</h3>
                <span class="edit-request-album-pill">📁 ${escapeHtml(req.albumTitle)}</span>
                <span class="edit-request-status-pill ${isSubmitted ? 'submitted' : 'selecting'}">
                  ${isSubmitted ? '✅ Đã gửi chốt sửa' : '⏳ Khách đang chọn'}
                </span>
                ${req.bookingCode ? `<span class="booking-code">${escapeHtml(req.bookingCode)}</span>` : ''}
              </div>
              <div class="edit-request-submeta">
                <span>❤️ <strong>${req.selectedCount || photos.length}</strong> ảnh cần chỉnh sửa</span>
                <span>💬 <strong>${req.notedCount || 0}</strong> ảnh có ghi chú</span>
                ${req.clientPhone ? `<span>📞 ${escapeHtml(req.clientPhone)}</span>` : ''}
                ${req.latestAt ? `<span>🕒 ${escapeHtml(formatTimeAgo(req.latestAt))}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="edit-request-actions">
            ${photos.length ? `<button type="button" class="er-btn" data-copy-edit-files="${escapeHtml(fileNamesCsv)}">📋 Copy tên file (${photos.length})</button>` : ''}
            ${isSubmitted ? `<button type="button" class="er-btn" data-reopen-client-album data-client-id="${Number(req.clientUserId)}" data-album-title="${escapeHtml(req.albumTitle)}">🔓 Mở khóa chọn lại</button>` : ''}
            <a href="${galleryHref}" class="er-btn primary">🖼️ Xem trong Đẩy ảnh ↗</a>
          </div>
        </div>
        <div class="edit-request-photos-grid">
          ${photos.map((photo, idx) => `
            <div class="edit-request-photo-item ${photo.isFavorite ? 'is-fav' : ''}">
              <a href="${escapeHtml(photo.photoUrl)}" target="_blank" rel="noopener noreferrer" class="edit-request-thumb" title="Bấm để mở ảnh gốc">
                <img src="${escapeHtml(photo.photoUrl)}" alt="${escapeHtml(photo.fileName)}" loading="lazy" />
                ${photo.isFavorite
                  ? `<span class="er-fav-badge">❤️ #${idx + 1}</span>`
                  : `<span class="er-note-badge">💬 Ghi chú</span>`}
              </a>
              <div class="edit-request-photo-body">
                <div class="er-filename">${escapeHtml(photo.fileName || `IMG_${photo.photoId}`)}</div>
                <div class="er-note ${photo.editNote ? '' : 'is-empty'}">
                  ${photo.editNote
                    ? `<strong>💬 Yêu cầu sửa:</strong> ${escapeHtml(photo.editNote)}`
                    : '<em>Khách tích chọn sửa (không có ghi chú riêng)</em>'}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </article>
    `;
  }).join('');

  const proofingHtml = proofingReqs.map((req) => {
    const isSubmitted = req.status === 'submitted';
    const initial = String(req.clientName || 'K').trim().charAt(0).toUpperCase() || 'K';
    const photos = req.photos || [];
    const fileNamesCsv = photos.map((p) => p.photoLabel || `#${p.proofId}`).join(', ');

    return `
      <article class="edit-request-card ${isSubmitted ? 'is-submitted' : 'is-selecting'}">
        <div class="edit-request-header">
          <div class="edit-request-client-row">
            <div class="edit-request-avatar">${escapeHtml(initial)}</div>
            <div>
              <div class="edit-request-title-line">
                <h3>${escapeHtml(req.clientName)}</h3>
                <span class="edit-request-album-pill">📸 Đơn #${escapeHtml(req.bookingCode)}</span>
                <span class="edit-request-status-pill ${isSubmitted ? 'submitted' : 'selecting'}">
                  ${isSubmitted ? '✅ Đã chốt danh sách ảnh sửa' : '⏳ Khách đang chọn ảnh demo'}
                </span>
              </div>
              <div class="edit-request-submeta">
                <span>❤️ <strong>${photos.length}</strong> ảnh đã chọn sửa</span>
                ${req.bookingDate ? `<span>📅 Buổi chụp: ${escapeHtml(formatDate(req.bookingDate))}</span>` : ''}
                ${req.clientSummaryNote ? `<span>📝 <strong>Ghi chú chung:</strong> ${escapeHtml(req.clientSummaryNote)}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="edit-request-actions">
            ${photos.length ? `<button type="button" class="er-btn" data-copy-edit-files="${escapeHtml(fileNamesCsv)}">📋 Copy tên file (${photos.length})</button>` : ''}
            <button type="button" class="er-btn primary" data-open-proofing="${Number(req.bookingId)}">📸 Mở chi tiết chọn ảnh</button>
            <button type="button" class="er-btn" data-open-deliverables="${Number(req.bookingId)}">🎁 Bàn giao ảnh</button>
          </div>
        </div>
        ${photos.length ? `
          <div class="edit-request-photos-grid">
            ${photos.map((photo, idx) => `
              <div class="edit-request-photo-item is-fav">
                <a href="${escapeHtml(photo.photoUrl)}" target="_blank" rel="noopener noreferrer" class="edit-request-thumb">
                  <img src="${escapeHtml(photo.photoUrl)}" alt="${escapeHtml(photo.photoLabel)}" loading="lazy" />
                  <span class="er-fav-badge">❤️ #${idx + 1}</span>
                </a>
                <div class="edit-request-photo-body">
                  <div class="er-filename">${escapeHtml(photo.photoLabel || `IMG_${photo.proofId}`)}</div>
                  <div class="er-note ${photo.clientNote ? '' : 'is-empty'}">
                    ${photo.clientNote
                      ? `<strong>💬 Yêu cầu sửa:</strong> ${escapeHtml(photo.clientNote)}`
                      : '<em>Khách tích chọn sửa (không có ghi chú riêng)</em>'}
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </article>
    `;
  }).join('');

  editRequestsList.innerHTML = galleryHtml + proofingHtml;

  if (!didScrollToEditRequests && (window.location.hash === '#editRequestsSection' || highlightClientId)) {
    didScrollToEditRequests = true;
    const targetCard = highlightClientId
      ? editRequestsList.querySelector(`[data-er-client="${highlightClientId}"]`)
      : null;
    const scrollEl = targetCard || document.getElementById('editRequestsSection');
    if (scrollEl) {
      setTimeout(() => scrollEl.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    }
  }
}

async function loadEditRequests() {
  try {
    const galleryPromise = api('/api/client-gallery/photographer/edit-requests').catch(() => ({ data: [] }));
    const proofingBookings = (scheduleState.bookings || []).filter(
      (b) => b.proofingStatus === 'submitted' || Number(b.selectedProofCount) > 0,
    );
    const proofingPromises = proofingBookings.map((b) =>
      api(`/api/bookings/${Number(b.bookingId)}/proofing`)
        .then((res) => ({ booking: b, data: res.data }))
        .catch(() => null),
    );

    const [galleryRes, ...proofingResults] = await Promise.all([galleryPromise, ...proofingPromises]);
    scheduleState.galleryEditRequests = galleryRes?.data || [];
    scheduleState.proofingRequests = proofingResults
      .filter((item) => item && item.data)
      .map(({ booking, data }) => ({
        bookingId: Number(booking.bookingId),
        bookingCode: booking.bookingCode,
        bookingDate: booking.bookingDate,
        clientName: booking.clientName,
        status: data.session?.status || booking.proofingStatus || 'open',
        clientSummaryNote: data.session?.clientSummaryNote || '',
        photos: (data.photos || []).filter((p) => p.isSelected || (p.clientNote && p.clientNote.trim())),
      }));

    renderEditRequests();
  } catch (err) {
    console.error('Lỗi tải yêu cầu chỉnh sửa ảnh:', err);
  }
}

if (editRequestsList) {
  editRequestsList.addEventListener('click', async (event) => {
    const copyBtn = event.target.closest('[data-copy-edit-files]');
    if (copyBtn) {
      const filesText = copyBtn.dataset.copyEditFiles || '';
      if (!filesText) return;
      navigator.clipboard?.writeText(filesText)
        .then(() => alert(`Đã copy danh sách tên ảnh để lọc trong Lightroom:\n${filesText}`))
        .catch(() => prompt('Copy danh sách tên ảnh:', filesText));
      return;
    }

    const reopenBtn = event.target.closest('[data-reopen-client-album]');
    if (reopenBtn) {
      const clientId = Number(reopenBtn.dataset.clientId);
      const albumTitle = reopenBtn.dataset.albumTitle;
      if (!clientId || !albumTitle) return;
      if (!confirm(`Mở khóa lại Album "${albumTitle}" để khách hàng có thể chọn lại ảnh chỉnh sửa?`)) return;
      reopenBtn.disabled = true;
      reopenBtn.textContent = 'Đang mở khóa...';
      try {
        await api(`/api/client-gallery/clients/${clientId}/albums/reopen`, {
          method: 'POST',
          body: JSON.stringify({ albumTitle }),
        });
        await loadEditRequests();
      } catch (err) {
        alert(err.message || 'Không thể mở khóa album.');
        reopenBtn.disabled = false;
        reopenBtn.textContent = '🔓 Mở khóa chọn lại';
      }
    }
  });
}

const chatMetricCard = document.getElementById('chatMetricCard');
if (chatMetricCard) {
  chatMetricCard.addEventListener('click', () => {
    const inboxSection = document.getElementById('chatInboxSection');
    if (inboxSection) {
      inboxSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
}

document.getElementById('scheduleCalendarDays').addEventListener('click', (event) => {
  const dayButton = event.target.closest('[data-schedule-date]');
  if (!dayButton) return;
  document.getElementById('scheduleDate').value = dayButton.dataset.scheduleDate;
  const [year, month] = dayButton.dataset.scheduleDate.split('-').map(Number);
  scheduleState.calendarDate = new Date(year, month - 1, 1);
  renderSchedule();
});
document.getElementById('previousCalendarMonth').addEventListener('click', () => {
  scheduleState.calendarDate = new Date(scheduleState.calendarDate.getFullYear(), scheduleState.calendarDate.getMonth() - 1, 1);
  renderSchedule();
});
document.getElementById('nextCalendarMonth').addEventListener('click', () => {
  scheduleState.calendarDate = new Date(scheduleState.calendarDate.getFullYear(), scheduleState.calendarDate.getMonth() + 1, 1);
  renderSchedule();
});
document.getElementById('scheduleDate').value = todayIso();

function renderBlockedDatesModalList() {
  const container = document.getElementById('blockedDatesList');
  if (!container) return;
  const list = scheduleState.unavailableSlots || [];
  if (!list.length) {
    container.innerHTML = '<p style="font-size: 13px; color: #94a3b8; text-align: center; margin: 10px 0;">Chưa có ngày/giờ bận nào được khóa.</p>';
    return;
  }
  container.innerHTML = list.map((slot) => `
    <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; background: #fff; border: 1px solid #e2e8f0; border-radius: 6px;">
      <div>
        <div style="font-weight: 600; font-size: 13px; color: #1e293b;">
          ${slot.slotDate} · <span style="font-weight: 500; color: #ea580c;">${slot.isAllDay ? 'Cả ngày' : `${String(slot.startTime).slice(0, 5)} - ${String(slot.endTime).slice(0, 5)}`}</span>
        </div>
        <div style="font-size: 12px; color: #64748b; margin-top: 2px;">${escapeHtml(slot.reason || 'Bận việc riêng')}</div>
      </div>
      <button type="button" class="btn-delete-blocked-slot" data-delete-slot-id="${slot.slotId}" style="padding: 4px 10px; background: #fee2e2; color: #dc2626; border: 1px solid #fca5a5; border-radius: 4px; font-size: 11.5px; font-weight: 600; cursor: pointer;">
        Mở lại
      </button>
    </div>
  `).join('');
}

// Modal control
const blockDatesModal = document.getElementById('blockDatesModal');
const openBlockDatesModalBtn = document.getElementById('openBlockDatesModalBtn');
const closeBlockDatesModalBtn = document.getElementById('closeBlockDatesModalBtn');
const blockAllDayCheckbox = document.getElementById('blockAllDayCheckbox');
const blockTimeInputs = document.getElementById('blockTimeInputs');
const addBlockDateForm = document.getElementById('addBlockDateForm');

if (openBlockDatesModalBtn && blockDatesModal) {
  openBlockDatesModalBtn.addEventListener('click', () => {
    blockDatesModal.hidden = false;
    const dateInput = document.getElementById('blockDateInput');
    if (dateInput) {
      dateInput.value = document.getElementById('scheduleDate')?.value || todayIso();
    }
    renderBlockedDatesModalList();
  });
}
if (closeBlockDatesModalBtn && blockDatesModal) {
  closeBlockDatesModalBtn.addEventListener('click', () => {
    blockDatesModal.hidden = true;
  });
}
if (blockDatesModal) {
  blockDatesModal.addEventListener('click', (e) => {
    if (e.target === blockDatesModal) blockDatesModal.hidden = true;
  });
}
if (blockAllDayCheckbox && blockTimeInputs) {
  blockAllDayCheckbox.addEventListener('change', () => {
    blockTimeInputs.style.display = blockAllDayCheckbox.checked ? 'none' : 'flex';
  });
}
if (addBlockDateForm) {
  addBlockDateForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('saveBlockDateBtn');
    const slotDate = document.getElementById('blockDateInput').value;
    const isAllDay = blockAllDayCheckbox.checked;
    const startTime = isAllDay ? null : document.getElementById('blockStartTimeInput').value;
    const endTime = isAllDay ? null : document.getElementById('blockEndTimeInput').value;
    const reason = document.getElementById('blockReasonInput').value.trim();

    if (!slotDate) return alert('Vui lòng chọn ngày!');
    if (!isAllDay && (!startTime || !endTime)) return alert('Vui lòng nhập giờ bắt đầu và kết thúc!');

    saveBtn.disabled = true;
    saveBtn.textContent = 'Đang lưu...';
    try {
      await api('/api/photographers/me/unavailable-slots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slotDate, isAllDay, startTime, endTime, reason }),
      });
      document.getElementById('blockReasonInput').value = '';
      await loadSchedule({ quiet: true });
      alert('Đã khóa thời gian thành công!');
    } catch (err) {
      alert(err.message || 'Lỗi khi khóa lịch');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = '+ Khóa thời gian này';
    }
  });
}

// Xử lý nút mở Photo Proofing, Bàn giao ảnh & xóa lịch bận (Event delegation)
document.addEventListener('click', async (e) => {
  const proofingBtn = e.target.closest('[data-open-proofing]');
  if (proofingBtn && window.PhotoProofing) {
    window.PhotoProofing.open(proofingBtn.dataset.openProofing, 'photographer');
    return;
  }

  const delivBtn = e.target.closest('[data-open-deliverables]');
  if (delivBtn && window.PhotoProofing) {
    window.PhotoProofing.openDeliverables(delivBtn.dataset.openDeliverables, 'photographer');
    return;
  }

  const btn = e.target.closest('[data-delete-slot-id]');
  if (!btn) return;
  const slotId = btn.dataset.deleteSlotId;
  if (!slotId) return;
  if (!confirm('Bạn có chắc chắn muốn mở lại khung giờ này để tiếp tục nhận khách?')) return;

  btn.disabled = true;
  btn.textContent = '...';
  try {
    await api(`/api/photographers/me/unavailable-slots/${encodeURIComponent(slotId)}`, { method: 'DELETE' });
    await loadSchedule({ quiet: true });
  } catch (err) {
    alert(err.message || 'Không thể mở lại lịch.');
    btn.disabled = false;
    btn.textContent = 'Mở lại';
  }
});

if (localStorage.getItem('userRole') !== 'photographer') {
  window.location.replace('/pages/auth.html');
} else {
  loadSchedule();
  loadChatInbox();
  loadEditRequests();
  window.setInterval(() => {
    loadSchedule({ quiet: true });
    loadChatInbox();
  }, 30000);

  if (typeof window.io === 'function') {
    const socket = window.io({ auth: { token: localStorage.getItem('token') || '' } });
    socket.on('connect', () => {
      const uId = localStorage.getItem('userId');
      if (uId) socket.emit('join_user', Number(uId));
      const pId = localStorage.getItem('photographerId');
      if (pId) socket.emit('join_photographer', Number(pId));
    });
    socket.on('payment_updated', () => {
      loadSchedule({ quiet: true });
    });
    socket.on('new_booking_message', () => {
      loadChatInbox();
    });
    socket.on('client_gallery_updated', () => {
      loadEditRequests();
    });
    socket.on('client_gallery_selection_submitted', (payload) => {
      if (payload?.clientUserId) highlightClientId = Number(payload.clientUserId);
      loadEditRequests();
    });
    socket.on('proofing_updated', () => {
      loadSchedule({ quiet: true });
    });
    socket.on('proofing_submitted', () => {
      loadSchedule({ quiet: true });
    });
    socket.on('reschedule_updated', () => {
      loadSchedule({ quiet: true });
    });
    socket.on('notification', () => {
      loadSchedule({ quiet: true });
      loadChatInbox();
    });
  }

  window.addEventListener('notification_received', () => {
    loadChatInbox();
    loadEditRequests();
  });

  window.addEventListener('chat_messages_read', () => {
    loadChatInbox();
  });

  window.addEventListener('proofing_changed', () => {
    loadSchedule({ quiet: true });
  });

  window.addEventListener('reschedule_changed', () => {
    loadSchedule({ quiet: true });
  });
}
