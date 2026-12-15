let packages = [];

const packageImages = {
  'cá nhân': 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=80',
  'cặp đôi': 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=900&q=80',
  'gia đình': 'https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=80',
  'trẻ em': 'https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=900&q=80',
  'sự kiện': 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=900&q=80',
  studio: 'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=900&q=80',
};

const timeSlots = [
  '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'
];

const urlParams = new URLSearchParams(window.location.search);
const urlPhotographerId = urlParams.get('photographerId');
const storedPhotographerId = sessionStorage.getItem('selectedPhotographerId');
const initialPhotographerId = urlPhotographerId
  ? Number(urlPhotographerId)
  : (storedPhotographerId ? Number(storedPhotographerId) : null);

// Chặn tài khoản thợ và admin đặt lịch
const currentUserRole = localStorage.getItem('userRole');
if (currentUserRole === 'photographer') {
  alert('Tài khoản nhiếp ảnh gia không thể đặt lịch chụp hình. Đang chuyển hướng về lịch chụp của bạn.');
  window.location.replace('/pages/my-bookings.html');
} else if (currentUserRole === 'admin') {
  alert('Tài khoản quản trị viên không thể tạo đơn đặt lịch.');
  window.location.replace('/pages/admin.html');
}

// Bắt buộc: "Chỉ khi chọn được thợ nhấn đặt lịch mới chuyển qua tab đặt lịch hiện tại"
if (!initialPhotographerId || Number.isNaN(initialPhotographerId) || initialPhotographerId <= 0) {
  sessionStorage.removeItem('selectedPhotographerId');
  sessionStorage.setItem('bookingNotice', 'Vui lòng chọn nhiếp ảnh gia trước khi đặt lịch chụp hình!');
  window.location.replace('/pages/photographers.html');
} else {
  sessionStorage.setItem('selectedPhotographerId', String(initialPhotographerId));
}

const state = {
  selectedPackageId: null,
  selectedDate: '',
  selectedTime: '',
  calendarMonth: new Date().getMonth(),
  calendarYear: new Date().getFullYear(),
  photographerId: initialPhotographerId,
  selectedPhotographer: null,
};

const packageGrid = document.getElementById('packageGrid');
const calendarDays = document.getElementById('calendarDays');
const monthLabel = document.getElementById('monthLabel');
const timeGrid = document.getElementById('timeGrid');
const locationInput = document.getElementById('location');
const notesInput = document.getElementById('notes');
const shootTitleInput = document.getElementById('shootTitle');
const shootDescriptionInput = document.getElementById('shootDescription');
const minBudgetInput = document.getElementById('minBudget');
const maxBudgetInput = document.getElementById('maxBudget');
const addOnInputs = document.querySelectorAll('.add-on');
const submitBtn = document.getElementById('submitBookingBtn');
const validationText = document.getElementById('validationText');
const toast = document.getElementById('toast');

const selectedPhotographerBanner = document.getElementById('selectedPhotographerBanner');
const selectedPhotographerAvatar = document.getElementById('selectedPhotographerAvatar');
const selectedPhotographerName = document.getElementById('selectedPhotographerName');
const deselectPhotographerBtn = document.getElementById('deselectPhotographerBtn');
const summaryPhotographerSummary = document.getElementById('selectedPhotographerSummary');
const summaryPhotographerAvatar = document.getElementById('summaryPhotographerAvatar');

const fieldPackageName = document.getElementById('selectedPackageName');
const fieldPackagePrice = document.getElementById('selectedPackagePrice');
const fieldDate = document.getElementById('selectedDate');
const fieldTime = document.getElementById('selectedTime');
const fieldLocation = document.getElementById('selectedLocation');
const currentUserId = Number(localStorage.getItem('userId'));
const sampleImageInput = document.getElementById('sampleImage');
let referenceImageUrl = '';

function formatCurrency(value) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value);
}

function showToast(message, type = 'success') {
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.className = 'toast';
  }, 2800);
}

function getCurrentMonthDays(year, month) {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startDay = firstDay.getDay();
  const totalDays = lastDay.getDate();

  const days = [];

  for (let i = 0; i < startDay; i += 1) {
    days.push({ date: null, muted: true });
  }

  for (let d = 1; d <= totalDays; d += 1) {
    days.push({ date: new Date(year, month, d), muted: false });
  }

  return days;
}

function renderPackages() {
  if (!packages.length) {
    packageGrid.innerHTML = '<p class="empty-packages">Chưa có gói chụp đang hoạt động.</p>';
    return;
  }

  if (!packages.some((pkg) => pkg.id === state.selectedPackageId)) {
    state.selectedPackageId = packages[0].id;
  }

  packageGrid.innerHTML = packages
    .map(
      (pkg) => `
        <button type="button" class="package-item ${pkg.id === state.selectedPackageId ? 'active' : ''}" data-package-id="${pkg.id}">
          <div class="package-thumb">
            <img src="${packageImages[String(pkg.name).toLocaleLowerCase('vi-VN')] || packageImages.studio}" alt="${escapeHtml(pkg.name)}" />
          </div>
          <div class="package-name">${escapeHtml(pkg.name)}</div>
          <div class="package-price">${formatCurrency(pkg.price)}</div>
        </button>
      `
    )
    .join('');

  document.querySelectorAll('.package-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedPackageId = Number(btn.dataset.packageId);
      renderPackages();
      fetchAndRenderTimeSlots();
      updateSummary();
      scheduleWeatherPreview();
    });
  });
}

async function loadPackages() {
  packageGrid.innerHTML = '<p class="empty-packages">Đang tải gói chụp...</p>';
  try {
    const response = await fetch('/api/packages');
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Không thể tải gói chụp.');
    packages = result.data.map((pkg) => ({ ...pkg, id: Number(pkg.id), price: Number(pkg.price) }));
    renderPackages();
    fetchAndRenderTimeSlots();
    updateSummary();
  } catch (error) {
    packageGrid.innerHTML = `<p class="empty-packages">${escapeHtml(error.message || 'Không thể tải gói chụp.')}</p>`;
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function renderCalendar() {
  const year = state.calendarYear;
  const month = state.calendarMonth;
  const monthName = new Date(year, month).toLocaleDateString('vi-VN', {
    month: 'long',
    year: 'numeric',
  });

  monthLabel.textContent = monthName;
  const days = getCurrentMonthDays(year, month);

  calendarDays.innerHTML = days
    .map((item) => {
      if (item.muted) {
        return `<div class="day muted"></div>`;
      }

      const date = item.date.getDate();
      const fullDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
      const isSelected = state.selectedDate === fullDate;

      return `
        <button type="button" class="day ${isSelected ? 'selected' : ''}" data-date="${fullDate}">${date}</button>
      `;
    })
    .join('');

  document.querySelectorAll('.day[data-date]').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedDate = button.dataset.date;
      renderCalendar();
      fetchAndRenderTimeSlots();
      updateSummary();
      scheduleWeatherPreview();
    });
  });
}

async function fetchAndRenderTimeSlots() {
  if (!state.photographerId || !state.selectedDate) {
    renderTimeSlots();
    return;
  }

  try {
    const pkgId = state.selectedPackageId || '';
    const res = await fetch(`/api/photographers/${state.photographerId}/available-slots?date=${state.selectedDate}&packageId=${pkgId}`);
    const data = await res.json();
    if (data.success && Array.isArray(data.slots) && data.slots.length) {
      renderDynamicTimeSlots(data.slots);
      return;
    }
  } catch (err) {
    console.warn("Không thể tải khung giờ khả dụng, dùng danh sách mặc định:", err);
  }
  renderTimeSlots();
}

function renderDynamicTimeSlots(slots) {
  timeGrid.innerHTML = slots
    .map((slot) => {
      const isSelected = slot.time === state.selectedTime;
      const isDisabled = !slot.isAvailable;
      const titleAttr = slot.reason ? `title="${slot.reason}"` : '';
      const badgeText = isDisabled && slot.reason ? (slot.reason.includes('qua giờ') ? 'Hết giờ' : 'Đã bận') : '';
      return `
        <button type="button" 
          class="time-slot ${isSelected ? 'active' : ''} ${isDisabled ? 'busy' : ''}" 
          data-time="${slot.time}" 
          ${isDisabled ? 'disabled' : ''} 
          ${titleAttr}>
          ${slot.time}
          ${badgeText ? `<span class="time-slot-badge">${badgeText}</span>` : ''}
        </button>
      `;
    })
    .join('');

  // Nếu khung giờ đang chọn bị vô hiệu hóa, reset lựa chọn
  const selectedSlot = slots.find((s) => s.time === state.selectedTime);
  if (selectedSlot && !selectedSlot.isAvailable) {
    state.selectedTime = '';
    updateSummary();
  }

  document.querySelectorAll('.time-slot:not(:disabled)').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedTime = button.dataset.time;
      document.querySelectorAll('.time-slot').forEach((b) => b.classList.remove('active'));
      button.classList.add('active');
      updateSummary();
      scheduleWeatherPreview();
    });
  });
}

function renderTimeSlots() {
  timeGrid.innerHTML = timeSlots
    .map(
      (time) => `
        <button type="button" class="time-slot ${time === state.selectedTime ? 'active' : ''}" data-time="${time}">${time}</button>
      `
    )
    .join('');

  document.querySelectorAll('.time-slot').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedTime = button.dataset.time;
      renderTimeSlots();
      updateSummary();
      scheduleWeatherPreview();
    });
  });
}

function updateSummary() {
  const selectedPackage = packages.find((pkg) => pkg.id === state.selectedPackageId);
  fieldPackageName.textContent = selectedPackage?.name || 'Chưa có gói';
  fieldPackagePrice.textContent = selectedPackage ? formatCurrency(selectedPackage.price) : formatCurrency(0);

  fieldDate.textContent = state.selectedDate ? new Date(state.selectedDate).toLocaleDateString('vi-VN') : 'Chưa chọn';
  fieldTime.textContent = state.selectedTime || 'Chưa chọn';

  const location = locationInput.value.trim();
  fieldLocation.textContent = location || 'Chưa nhập';

  if (summaryPhotographerSummary) {
    summaryPhotographerSummary.textContent = state.selectedPhotographer?.name || 'Đang tải...';
  }
}

function validateBookingForm() {
  const selectedPackage = packages.find((pkg) => pkg.id === state.selectedPackageId);
  const hasLocation = locationInput.value.trim();
  const hasTitle = shootTitleInput.value.trim();
  const hasDescription = shootDescriptionInput.value.trim();
  const hasValidBudget = Number(minBudgetInput.value || 0) > 0 && Number(maxBudgetInput.value || 0) > 0;

  if (!Number.isInteger(currentUserId) || currentUserId <= 0 || !localStorage.getItem('token')) {
    validationText.textContent = 'Vui lòng đăng nhập trước khi đặt lịch.';
    return false;
  }

  if (currentUserRole !== 'client') {
    validationText.textContent = 'Chỉ tài khoản khách hàng mới có thể đặt lịch.';
    return false;
  }

  if (!selectedPackage) {
    validationText.textContent = 'Vui lòng chọn gói chụp.';
    return false;
  }

  if (!state.selectedDate) {
    validationText.textContent = 'Vui lòng chọn ngày chụp.';
    return false;
  }

  if (!state.selectedTime) {
    validationText.textContent = 'Vui lòng chọn giờ chụp.';
    return false;
  }

  if (!hasLocation) {
    validationText.textContent = 'Vui lòng nhập địa điểm chụp.';
    return false;
  }

  if (!hasTitle) {
    validationText.textContent = 'Vui lòng nhập tiêu đề buổi chụp.';
    return false;
  }

  if (!hasDescription) {
    validationText.textContent = 'Vui lòng mô tả nội dung buổi chụp.';
    return false;
  }

  if (!hasValidBudget) {
    validationText.textContent = 'Vui lòng nhập khoảng chi phí hợp lệ.';
    return false;
  }

  validationText.textContent = '';
  return true;
}

async function submitBooking() {
  if (!validateBookingForm()) {
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang gửi...';

  try {
    const addOns = Array.from(addOnInputs)
      .filter((input) => input.checked)
      .map((input) => input.value);

    const payload = {
      packageId: state.selectedPackageId,
      bookingDate: state.selectedDate,
      startTime: state.selectedTime,
      location: locationInput.value.trim(),
      title: shootTitleInput.value.trim(),
      description: shootDescriptionInput.value.trim(),
      minBudget: Number(minBudgetInput.value || 0),
      maxBudget: Number(maxBudgetInput.value || 0),
      addOns,
      notes: notesInput.value.trim(),
      photographerId: state.photographerId,
      referenceImage: referenceImageUrl,
    };

    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('token')}`,
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || 'Không thể gửi yêu cầu đặt lịch.');
    }

    showToast('Đặt lịch thành công!', 'success');
    validationText.textContent = '';
    locationInput.value = '';
    notesInput.value = '';
    shootTitleInput.value = '';
    shootDescriptionInput.value = '';
    minBudgetInput.value = '900000';
    maxBudgetInput.value = '1700000';
    referenceImageUrl = '';
    sampleImageInput.value = '';
    state.selectedDate = '';
    state.selectedTime = '';
    sessionStorage.removeItem('selectedPhotographerId');
    renderCalendar();
    renderTimeSlots();
    updateSummary();
  } catch (error) {
    showToast(error.message || 'Có lỗi xảy ra.', 'error');
    validationText.textContent = error.message || 'Có lỗi xảy ra.';
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Xác nhận yêu cầu';
  }
}

function renderSelectedPhotographer(photographer) {
  if (!photographer) return;
  state.selectedPhotographer = photographer;

  if (selectedPhotographerBanner) {
    const avatarUrl = photographer.avatar || (Array.isArray(photographer.photos) ? photographer.photos[0] : '');
    if (selectedPhotographerAvatar) {
      if (avatarUrl) {
        selectedPhotographerAvatar.src = avatarUrl;
      } else {
        selectedPhotographerAvatar.src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80';
      }
      selectedPhotographerAvatar.alt = photographer.name || 'Nhiếp ảnh gia';
    }

    if (selectedPhotographerName) {
      selectedPhotographerName.textContent = photographer.name || 'Nhiếp ảnh gia';
      selectedPhotographerName.href = `/pages/photographer-profile.html?id=${encodeURIComponent(photographer.id)}`;
    }

    selectedPhotographerBanner.hidden = false;
  }

  if (summaryPhotographerSummary) {
    summaryPhotographerSummary.textContent = photographer.name || 'Chưa chọn';
  }
  if (summaryPhotographerAvatar) {
    const avatarUrl = photographer.avatar || (Array.isArray(photographer.photos) ? photographer.photos[0] : '');
    if (avatarUrl) {
      summaryPhotographerAvatar.src = avatarUrl;
      summaryPhotographerAvatar.hidden = false;
    }
  }
}

async function loadSelectedPhotographer() {
  if (!state.photographerId) return;
  try {
    const response = await fetch(`/api/photographers/${state.photographerId}`);
    const result = await response.json();
    if (!response.ok || !result.success || !result.data) {
      throw new Error(result.message || 'Không tìm thấy thông tin nhiếp ảnh gia.');
    }
    renderSelectedPhotographer(result.data);
    fetchAndRenderTimeSlots();
    updateSummary();
    scheduleWeatherPreview();
  } catch (error) {
    sessionStorage.removeItem('selectedPhotographerId');
    sessionStorage.setItem('bookingNotice', 'Không tìm thấy thông tin nhiếp ảnh gia hoặc hồ sơ không hợp lệ. Vui lòng chọn lại!');
    window.location.replace('/pages/photographers.html');
  }
}

function handleDeselectPhotographer() {
  sessionStorage.removeItem('selectedPhotographerId');
  state.photographerId = null;
  state.selectedPhotographer = null;
  sessionStorage.setItem('bookingNotice', 'Đã bỏ chọn nhiếp ảnh gia. Vui lòng chọn nhiếp ảnh gia bạn muốn đặt lịch!');
  window.location.replace('/pages/photographers.html');
}

if (deselectPhotographerBtn) {
  deselectPhotographerBtn.addEventListener('click', handleDeselectPhotographer);
}

document.getElementById('prevMonthBtn').addEventListener('click', () => {
  const d = new Date(state.calendarYear, state.calendarMonth - 1, 1);
  state.calendarMonth = d.getMonth();
  state.calendarYear = d.getFullYear();
  renderCalendar();
});

document.getElementById('nextMonthBtn').addEventListener('click', () => {
  const d = new Date(state.calendarYear, state.calendarMonth + 1, 1);
  state.calendarMonth = d.getMonth();
  state.calendarYear = d.getFullYear();
  renderCalendar();
});

locationInput.addEventListener('input', () => {
  updateSummary();
  scheduleWeatherPreview();
  updateLocationPinPreview();
});

let weatherPreviewTimer = null;
let demoRainActive = false;

function scheduleWeatherPreview() {
  clearTimeout(weatherPreviewTimer);
  weatherPreviewTimer = setTimeout(() => {
    refreshWeatherAdvisory();
  }, 260);
}

async function refreshWeatherAdvisory() {
  const box = document.getElementById('weatherAdvisoryBox');
  if (!box) return;

  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const previewDate = state.selectedDate || todayIso;
  const time = state.selectedTime || '09:00';
  const loc = locationInput.value.trim() || state.selectedPhotographer?.location || 'TP. Hồ Chí Minh';
  const params = new URLSearchParams({
    date: previewDate,
    time,
    location: loc,
    ...(state.selectedPackageId ? { packageId: String(state.selectedPackageId) } : {}),
    ...(state.photographerId ? { photographerId: String(state.photographerId) } : {}),
    ...(demoRainActive ? { demoRain: '1' } : {}),
  });

  try {
    const res = await fetch(`/api/bookings/weather-preview?${params.toString()}`);
    const result = await res.json();
    if (!res.ok || !result.success) {
      box.hidden = false;
      box.innerHTML = '🌤️ Chọn ngày & địa điểm chụp để xem dự báo thời tiết và Giờ Vàng tự động.';
      return;
    }
    const d = result.data;
    const w = d.weather;
    const quick = Array.isArray(d.quickSuggestions) ? d.quickSuggestions : [];
    const outlook = Array.isArray(d.outlook) ? d.outlook : [];

    box.hidden = false;
    box.className = `booking-weather-advisory risk-${d.riskLevel}`;
    box.innerHTML = `
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;">
        <div>
          <strong>${escapeHtml(w.conditionIcon)} Phân tích Thời tiết tại ${escapeHtml(d.locationResolved)} (${state.selectedDate ? `${escapeHtml(previewDate)} · ${escapeHtml(time)}` : `Hôm nay ${escapeHtml(previewDate)}`}):</strong>
          ${w.temperature}°C, ${escapeHtml(w.conditionLabel)} · Mưa <strong>${w.rainProbability}%</strong> · Điểm: <strong>${d.weatherScore}/100</strong>
          ${d.isGoldenHour ? ' · <span style="font-weight:800;">✨ Giờ Vàng ánh sáng đẹp</span>' : ''}
        </div>
        <button type="button" id="toggleDemoRainPreviewBtn" style="border:1px solid currentColor; background:rgba(255,255,255,0.75); color:inherit; border-radius:999px; padding:3px 10px; font-size:11px; font-weight:700; cursor:pointer;">
          ${demoRainActive ? '☀️ Quay lại dự báo thật' : '🌧️ Demo mưa bão'}
        </button>
      </div>
      <div style="margin-top:5px; font-size:12px;">
        ${state.selectedDate ? escapeHtml(d.riskLabel) : '👉 Chọn ngày trên lịch bên trên để phân tích chính xác cho buổi chụp của bạn.'}
        · ✨ Giờ Vàng: <strong>${escapeHtml(d.goldenHourWindows?.morning)}</strong> & <strong>${escapeHtml(d.goldenHourWindows?.evening)}</strong>
      </div>
      ${outlook.length ? `
        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">
          ${outlook.map((o) => `
            <span style="padding:3px 8px; border-radius:8px; background:rgba(255,255,255,0.75); border:1px solid rgba(15,23,42,0.1); font-size:11.5px;">
              ${escapeHtml(o.date.slice(5))}: ${escapeHtml(o.conditionIcon)} ${o.temperature}°C (${o.rainProbability}% mưa)
            </span>
          `).join('')}
        </div>
      ` : ''}
      ${quick.length ? `
        <div class="bwa-quick-picks">
          <span style="font-size:11.5px; font-weight:700; align-self:center;">Gợi ý giờ nắng đẹp:</span>
          ${quick.map((s) => `
            <button type="button" class="bwa-pick-btn" data-pick-date="${escapeHtml(s.date)}" data-pick-time="${escapeHtml(s.time)}">
              ${escapeHtml(s.conditionIcon)} ${escapeHtml(s.date.slice(5))} · ${escapeHtml(s.time)} (${s.recommendScore}đ)
            </button>
          `).join('')}
        </div>
      ` : ''}
    `;

    document.getElementById('toggleDemoRainPreviewBtn')?.addEventListener('click', () => {
      demoRainActive = !demoRainActive;
      refreshWeatherAdvisory();
    });

    box.querySelectorAll('[data-pick-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pickedDate = btn.dataset.pickDate;
        const pickedTime = btn.dataset.pickTime;
        const [py, pm] = pickedDate.split('-').map(Number);
        state.selectedDate = pickedDate;
        state.selectedTime = pickedTime;
        state.calendarYear = py;
        state.calendarMonth = pm - 1;
        demoRainActive = false;
        renderCalendar();
        fetchAndRenderTimeSlots();
        updateSummary();
        scheduleWeatherPreview();
        showToast(`Đã chọn khung giờ đẹp ${pickedTime} ngày ${pickedDate}!`, 'success');
      });
    });
  } catch {
    box.hidden = true;
  }
}
shootTitleInput.addEventListener('input', () => {
  validationText.textContent = '';
});
shootDescriptionInput.addEventListener('input', () => {
  validationText.textContent = '';
});
minBudgetInput.addEventListener('input', () => {
  validationText.textContent = '';
});
maxBudgetInput.addEventListener('input', () => {
  validationText.textContent = '';
});
submitBtn.addEventListener('click', submitBooking);

sampleImageInput.addEventListener('change', async () => {
  const file = sampleImageInput.files[0];
  if (!file) {
    referenceImageUrl = '';
    return;
  }

  const formData = new FormData();
  formData.append('image', file);
  showToast('Đang tải ảnh minh họa...');
  try {
    const token = localStorage.getItem('token') || '';
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Không thể tải ảnh lên.');
    referenceImageUrl = result.url;
    showToast('Đã tải ảnh minh họa lên.');
  } catch (error) {
    sampleImageInput.value = '';
    referenceImageUrl = '';
    showToast(error.message || 'Không thể tải ảnh lên.', 'error');
  }
});

loadPackages();
renderCalendar();
renderTimeSlots();
updateSummary();
loadSelectedPhotographer();
refreshWeatherAdvisory();

// Hỗ trợ tự động điền địa điểm từ query URL (VD khi chuyển từ photo-map.html)
const queryLocation = urlParams.get('location');
if (queryLocation && locationInput) {
  locationInput.value = queryLocation;
  updateSummary();
  scheduleWeatherPreview();
}

// Bắt sự kiện click gợi ý địa điểm nhanh
document.querySelectorAll('.quick-spot-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    if (locationInput) {
      locationInput.value = chip.dataset.spot || chip.textContent.trim();
      updateSummary();
      scheduleWeatherPreview();
      updateLocationPinPreview();
    }
  });
});

function updateLocationPinPreview() {
  const pinPreview = document.getElementById('locationPinPreview');
  const resolvedText = document.getElementById('resolvedLocationText');
  const viewOnMapLink = document.getElementById('viewOnMapLink');
  const val = locationInput ? locationInput.value.trim() : '';

  if (pinPreview && resolvedText && viewOnMapLink) {
    if (val.length >= 2) {
      resolvedText.textContent = val;
      viewOnMapLink.href = `/pages/photo-map.html?address=${encodeURIComponent(val)}`;
      pinPreview.style.display = 'flex';
    } else {
      pinPreview.style.display = 'none';
    }
  }
}

updateLocationPinPreview();
