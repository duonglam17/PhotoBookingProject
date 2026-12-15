const profilePage = document.getElementById('profilePage');
const profileContent = document.getElementById('profileContent');
const profileError = document.getElementById('profileError');
const profileErrorMessage = document.getElementById('profileErrorMessage');
const parameters = new URLSearchParams(window.location.search);
const ownProfile = parameters.get('me') === '1';
const profileState = { photographer: null, photos: [], coverUrl: null, sorting: false };

function safeImageUrl(value) {
  const imageUrl = String(value || '').trim();
  if (imageUrl.startsWith('/')) return imageUrl;

  try {
    const parsedUrl = new URL(imageUrl, window.location.origin);
    return ['http:', 'https:'].includes(parsedUrl.protocol) ? parsedUrl.href : '';
  } catch {
    return '';
  }
}

function formatCount(value) {
  return new Intl.NumberFormat('vi-VN').format(Number(value) || 0);
}

function showProfileError(message) {
  profilePage.setAttribute('aria-busy', 'false');
  document.querySelector('.profile-cover').hidden = true;
  document.querySelector('.profile-heading').hidden = true;
  profileContent.hidden = true;
  profileError.hidden = false;
  profileErrorMessage.textContent = message;
}

function setProfileImage(imageElement, imageUrl) {
  const safeUrl = safeImageUrl(imageUrl);
  if (!safeUrl) {
    imageElement.hidden = true;
    return;
  }

  imageElement.src = safeUrl;
  imageElement.hidden = false;
  imageElement.addEventListener('error', () => {
    imageElement.hidden = true;
  }, { once: true });
}

function safeExternalUrl(value) {
  try {
    const parsedUrl = new URL(String(value || ''));
    return ['http:', 'https:'].includes(parsedUrl.protocol) ? parsedUrl.href : '';
  } catch {
    return '';
  }
}

function formatReviewDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('vi-VN');
}

const starFeedbackMap = {
  1: '1/5 - Rất thất vọng',
  2: '2/5 - Chưa hài lòng',
  3: '3/5 - Bình thường',
  4: '4/5 - Rất tốt, hài lòng',
  5: '5/5 - Tuyệt vời, rất hài lòng!',
};
let currentSelectedRating = 5;
let reviewSocket = null;
let toastTimeout = null;

function createReviewCardHtml(review, isNewArrival = false) {
  const rating = Math.min(5, Math.max(1, Number(review.rating) || 5));
  const stars = `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}`;
  const dateStr = formatReviewDate(review.createdAt || new Date());
  return `
    <article class="review-card ${isNewArrival ? 'new-arrival' : ''}" data-review-id="${escapeHtml(review.reviewId || '')}">
      <div class="review-card-heading">
        <strong>${escapeHtml(review.clientName || 'Khách hàng')}</strong>
        <time>${escapeHtml(dateStr)}</time>
      </div>
      <div class="review-stars" aria-label="${rating} trên 5 sao">${stars}</div>
      <p>${escapeHtml(review.comment || 'Khách hàng chưa để lại nhận xét.')}</p>
    </article>
  `;
}

function updateReviewStats(stats) {
  const rating = Number(stats.rating) || 0;
  const reviewCount = Number(stats.reviewCount) || 0;
  const bookingCount = profileState.photographer ? Number(profileState.photographer.bookingCount) || 0 : 0;

  const ratingValEl = document.getElementById('ratingValue');
  if (ratingValEl) ratingValEl.textContent = rating.toFixed(1);

  const ratingSummaryEl = document.getElementById('ratingSummary');
  if (ratingSummaryEl) {
    ratingSummaryEl.innerHTML = `<strong>${rating.toFixed(1)}</strong><span aria-label="sao">★</span> ${formatCount(reviewCount)} đánh giá`;
  }

  const reviewCountLabel = document.getElementById('reviewCountLabel');
  if (reviewCountLabel) reviewCountLabel.textContent = formatCount(reviewCount);

  const reviewCountAside = document.getElementById('reviewCountAside');
  if (reviewCountAside) reviewCountAside.textContent = formatCount(reviewCount);

  const reviewsDesc = document.getElementById('reviewsDescription');
  if (reviewsDesc) {
    reviewsDesc.textContent = `${formatCount(reviewCount)} đánh giá · ${formatCount(bookingCount)} buổi chụp đã hoàn thành`;
  }

  const reviewsEmptyTitle = document.getElementById('reviewsEmptyTitle');
  if (reviewsEmptyTitle) {
    reviewsEmptyTitle.textContent = reviewCount
      ? 'Nội dung đánh giá đang được cập nhật'
      : 'Chưa có đánh giá';
  }

  const reviewsEmptyMsg = document.getElementById('reviewsEmptyMessage');
  if (reviewsEmptyMsg) {
    reviewsEmptyMsg.textContent = reviewCount
      ? 'Điểm đánh giá đã được ghi nhận.'
      : 'Nhận xét từ khách hàng sẽ xuất hiện tại đây sau các buổi chụp.';
  }
}

function addReviewToUi(review, isNewArrival = false) {
  if (!profileState.reviews) profileState.reviews = [];
  const existingIndex = profileState.reviews.findIndex((r) => r.reviewId && r.reviewId === review.reviewId);
  if (existingIndex !== -1) return;

  profileState.reviews.unshift(review);

  const reviewList = document.getElementById('reviewsList');
  const emptyState = document.getElementById('reviewsEmpty');
  if (emptyState) emptyState.hidden = true;
  if (reviewList) {
    reviewList.hidden = false;
    const cardHtml = createReviewCardHtml(review, isNewArrival);
    reviewList.insertAdjacentHTML('afterbegin', cardHtml);
  }

  if (review.stats) {
    updateReviewStats(review.stats);
  } else {
    const totalCount = profileState.reviews.length;
    const avg = profileState.reviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) / totalCount;
    updateReviewStats({ rating: avg, reviewCount: totalCount });
  }
}

function renderReviews(reviews) {
  profileState.reviews = Array.isArray(reviews) ? reviews.slice() : [];
  const reviewList = document.getElementById('reviewsList');
  const emptyState = document.getElementById('reviewsEmpty');
  if (!profileState.reviews.length) {
    if (emptyState) emptyState.hidden = false;
    if (reviewList) reviewList.hidden = true;
    return;
  }

  if (emptyState) emptyState.hidden = true;
  if (reviewList) {
    reviewList.hidden = false;
    reviewList.innerHTML = profileState.reviews.map((review) => createReviewCardHtml(review, false)).join('');
  }
}

function updateStarPickerVisuals(rating) {
  const buttons = document.querySelectorAll('.star-picker-btn');
  buttons.forEach((btn) => {
    const val = Number(btn.dataset.value);
    btn.classList.toggle('active', val <= rating);
  });
  const feedbackEl = document.getElementById('starFeedbackText');
  if (feedbackEl) {
    feedbackEl.textContent = starFeedbackMap[rating] || `${rating}/5 sao`;
  }
}

function showReviewStatus(msg, type) {
  const statusEl = document.getElementById('reviewFormStatus');
  if (!statusEl) return;
  statusEl.textContent = msg;
  statusEl.className = `review-status-msg ${type || ''}`;
}

function updateRealtimeBadge(isOnline) {
  const badge = document.getElementById('realtimeBadge');
  if (!badge) return;
  badge.classList.toggle('offline', !isOnline);
  const textEl = badge.querySelector('.realtime-text');
  if (textEl) textEl.textContent = isOnline ? 'Real-time' : 'Offline';
  badge.title = isOnline ? 'Kết nối trực tiếp thời gian thực' : 'Không có kết nối thời gian thực';
}

function setupReviewForm() {
  const form = document.getElementById('reviewForm');
  if (!form || form.dataset.initialized === 'true') return;
  form.dataset.initialized = 'true';

  const starButtons = document.querySelectorAll('.star-picker-btn');
  const starContainer = document.getElementById('starRatingPicker');
  const ratingInput = document.getElementById('ratingInput');
  const feedbackText = document.getElementById('starFeedbackText');

  starButtons.forEach((btn) => {
    const val = Number(btn.dataset.value);

    btn.addEventListener('mouseenter', () => {
      starButtons.forEach((b) => {
        const bVal = Number(b.dataset.value);
        b.classList.toggle('hovered', bVal <= val);
      });
      if (feedbackText) feedbackText.textContent = starFeedbackMap[val] || `${val}/5 sao`;
    });

    btn.addEventListener('click', () => {
      currentSelectedRating = val;
      if (ratingInput) ratingInput.value = String(val);
      updateStarPickerVisuals(val);
    });
  });

  if (starContainer) {
    starContainer.addEventListener('mouseleave', () => {
      starButtons.forEach((b) => b.classList.remove('hovered'));
      updateStarPickerVisuals(currentSelectedRating);
    });
  }

  updateStarPickerVisuals(currentSelectedRating);

  const token = localStorage.getItem('token');
  const userFullName = localStorage.getItem('userFullName');
  const loggedInIdentity = document.getElementById('loggedInIdentity');
  const guestIdentity = document.getElementById('guestIdentity');
  const loggedInUserName = document.getElementById('loggedInUserName');
  const userAvatarTag = document.getElementById('userAvatarTag');
  const reviewAuthLink = document.getElementById('reviewAuthLink');

  if (token && userFullName) {
    if (loggedInIdentity) loggedInIdentity.hidden = false;
    if (guestIdentity) guestIdentity.hidden = true;
    if (loggedInUserName) loggedInUserName.textContent = userFullName;
    if (userAvatarTag) userAvatarTag.textContent = userFullName.trim().charAt(0).toUpperCase();
  } else {
    if (loggedInIdentity) loggedInIdentity.hidden = true;
    if (guestIdentity) guestIdentity.hidden = false;
    if (reviewAuthLink) {
      reviewAuthLink.href = `/pages/auth.html?redirect=${encodeURIComponent(window.location.href)}`;
    }
  }

  const commentInput = document.getElementById('reviewCommentInput');
  const commentCharCount = document.getElementById('commentCharCount');
  if (commentInput && commentCharCount) {
    commentInput.addEventListener('input', () => {
      commentCharCount.textContent = `${commentInput.value.length}/1000`;
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const photographerId = profileState.photographer ? profileState.photographer.id : parameters.get('id');
    if (!photographerId) {
      showReviewStatus('Không xác định được mã nhiếp ảnh gia.', 'error');
      return;
    }

    const rating = currentSelectedRating;
    const comment = commentInput ? commentInput.value.trim() : '';
    if (!comment) {
      showReviewStatus('Vui lòng nhập nội dung đánh giá.', 'error');
      if (commentInput) commentInput.focus();
      return;
    }

    let clientName = '';
    if (token && userFullName) {
      clientName = userFullName;
    } else {
      const nameInput = document.getElementById('clientNameInput');
      clientName = nameInput ? nameInput.value.trim() : '';
      if (!clientName) {
        showReviewStatus('Vui lòng nhập họ tên của bạn trước khi gửi đánh giá.', 'error');
        if (nameInput) nameInput.focus();
        return;
      }
    }

    const submitBtn = document.getElementById('submitReviewButton');
    const spinner = document.getElementById('reviewBtnSpinner');
    const btnText = document.getElementById('submitReviewBtnText');

    try {
      if (submitBtn) submitBtn.disabled = true;
      if (spinner) spinner.hidden = false;
      if (btnText) btnText.textContent = 'Đang gửi...';
      showReviewStatus('', '');

      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`/api/photographers/${encodeURIComponent(photographerId)}/reviews`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ rating, comment, clientName }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Không thể gửi đánh giá.');
      }

      showReviewStatus(result.message || 'Cảm ơn bạn đã gửi đánh giá!', 'success');
      if (commentInput) {
        commentInput.value = '';
        if (commentCharCount) commentCharCount.textContent = '0/1000';
      }

      addReviewToUi(result.data, true);
    } catch (err) {
      showReviewStatus(err.message || 'Lỗi gửi đánh giá. Vui lòng thử lại.', 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      if (spinner) spinner.hidden = true;
      if (btnText) btnText.textContent = 'Gửi đánh giá';
    }
  });
}

function setupRealtimeReviews(photographerId) {
  if (typeof io !== 'function') {
    updateRealtimeBadge(false);
    return;
  }

  try {
    if (reviewSocket) {
      reviewSocket.disconnect();
    }

    reviewSocket = io();

    reviewSocket.on('connect', () => {
      updateRealtimeBadge(true);
      reviewSocket.emit('join_photographer', photographerId);
    });

    reviewSocket.on('disconnect', () => {
      updateRealtimeBadge(false);
    });

    reviewSocket.on('new_review', (newReview) => {
      if (!newReview) return;
      if (String(newReview.photographerId) !== String(photographerId)) return;

      const toastEl = document.getElementById('realtimeLiveToast');
      const msgEl = document.getElementById('realtimeLiveMessage');
      if (toastEl && msgEl) {
        msgEl.textContent = `Vừa có đánh giá mới từ ${escapeHtml(newReview.clientName || 'Khách hàng')} (★ ${newReview.rating})!`;
        toastEl.hidden = false;
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
          toastEl.hidden = true;
        }, 4500);
      }

      addReviewToUi(newReview, true);
    });
  } catch (err) {
    console.warn('Lỗi kết nối Socket.IO:', err);
    updateRealtimeBadge(false);
  }
}

function renderProfile(photographer) {
  profileState.photographer = photographer;
  profileState.photos = Array.isArray(photographer.photos) ? photographer.photos.slice() : [];
  profileState.coverUrl = photographer.cover || profileState.photos[0] || null;
  const locations = Array.isArray(photographer.locations) ? photographer.locations : [];
  const rating = Number(photographer.rating) || 0;
  const reviewCount = Number(photographer.reviewCount) || 0;
  const bookingUrl = `/pages/booking.html?photographerId=${encodeURIComponent(photographer.id)}`;

  document.title = `${photographer.name || 'Nhiếp ảnh gia'} | Pdun.Foto`;
  document.getElementById('photographerName').textContent = photographer.name || 'Nhiếp ảnh gia';
  document.getElementById('experienceLabel').textContent = photographer.experience || 'Nhiếp ảnh gia Pdun.Foto';
  document.getElementById('locationLabel').textContent = locations.join(' · ') || 'Chưa cập nhật khu vực';
  document.getElementById('photographerEquipment').textContent = photographer.equipment || 'Chưa cập nhật thiết bị chụp.';
  document.getElementById('photographerBio').textContent = photographer.bio || 'Chưa cập nhật giới thiệu.';
  document.getElementById('experienceDetail').textContent = photographer.experience || 'Chưa cập nhật kinh nghiệm.';
  document.getElementById('bookingCount').textContent = formatCount(photographer.bookingCount);
  document.getElementById('reviewCountLabel').textContent = formatCount(reviewCount);
  document.getElementById('reviewCountAside').textContent = formatCount(reviewCount);
  document.getElementById('ratingSummary').innerHTML = `<strong>${rating.toFixed(1)}</strong><span aria-label="sao">★</span> ${formatCount(reviewCount)} đánh giá`;
  document.getElementById('ratingValue').textContent = rating.toFixed(1);
  document.getElementById('reviewsDescription').textContent = `${formatCount(reviewCount)} đánh giá · ${formatCount(photographer.bookingCount)} buổi chụp đã hoàn thành`;
  document.getElementById('reviewsEmptyTitle').textContent = reviewCount
    ? 'Nội dung đánh giá đang được cập nhật'
    : 'Chưa có đánh giá';
  document.getElementById('reviewsEmptyMessage').textContent = reviewCount
    ? 'Điểm đánh giá đã được ghi nhận; nội dung nhận xét chưa có trong dữ liệu.'
    : 'Nhận xét từ khách hàng sẽ xuất hiện tại đây sau các buổi chụp.';
  document.getElementById('locationTags').innerHTML = locations.length
    ? locations.map((location) => `<span>${escapeHtml(location)}</span>`).join('')
    : '<span>Chưa cập nhật</span>';
  document.getElementById('specialtyTags').innerHTML = renderTags(photographer.specialties);
  document.getElementById('languageTags').innerHTML = renderTags(photographer.languages);
  document.getElementById('workStyleTags').innerHTML = renderTags(photographer.workStyle);

  setProfileImage(document.getElementById('coverImage'), profileState.coverUrl);
  setProfileImage(document.getElementById('avatarImage'), profileState.photos[0] || photographer.avatar);
  if (!safeImageUrl(profileState.photos[0] || photographer.avatar)) {
    const avatarFallback = document.getElementById('avatarFallback');
    avatarFallback.textContent = (photographer.name || 'P').trim().charAt(0).toUpperCase();
    avatarFallback.hidden = false;
  }

  const portfolioUrl = safeExternalUrl(photographer.portfolioUrl);
  const portfolioLink = document.getElementById('portfolioLink');
  if (portfolioUrl) {
    portfolioLink.href = portfolioUrl;
    portfolioLink.hidden = false;
  }
  renderPortfolio();
  renderReviews(Array.isArray(photographer.reviews) ? photographer.reviews : []);

  const isPhotographerUser = localStorage.getItem('userRole') === 'photographer' || ownProfile;
  for (const buttonId of ['bookButton', 'secondaryBookButton']) {
    const button = document.getElementById(buttonId);
    if (button) {
      if (isPhotographerUser) {
        button.hidden = true;
        button.style.display = 'none';
      } else {
        button.hidden = false;
        button.style.removeProperty('display');
        button.href = bookingUrl;
        button.removeAttribute('aria-disabled');
        button.addEventListener('click', () => {
          sessionStorage.setItem('selectedPhotographerId', String(photographer.id));
        });
      }
    }
  }

  const profileNotice = document.getElementById('profileNotice');
  profileNotice.hidden = ownProfile || Boolean(photographer.isVerified);
  document.getElementById('profileNoticeText').textContent = 'Hồ sơ này đang chờ Pdun.Foto xác minh thông tin.';
  setupOwnerEditor(photographer);
  profilePage.setAttribute('aria-busy', 'false');
  profileContent.hidden = false;
}

function renderPortfolio() {
  const portfolioGrid = document.getElementById('portfolioGrid');
  const portfolioEmpty = document.getElementById('portfolioEmpty');
  const validPhotos = profileState.photos.map(safeImageUrl).filter(Boolean);
  portfolioGrid.innerHTML = validPhotos.map((photoUrl, index) => `
        <figure class="portfolio-item${profileState.sorting ? ' is-sorting' : ''}" draggable="${profileState.sorting && ownProfile}" data-photo-index="${index}" title="Nhấn để xem toàn bộ ảnh độ phân giải cao">
      <img class="portfolio-photo" src="${escapeHtml(photoUrl)}" alt="Ảnh ${index + 1} của ${escapeHtml(profileState.photographer.name || 'nhiếp ảnh gia')}" loading="lazy" />
      <div class="portfolio-hover-overlay" aria-hidden="true">
        <span class="hover-zoom-badge">⤢ Xem ảnh nét</span>
      </div>
      ${ownProfile ? `<label class="photo-select"><input type="checkbox" value="${index}" aria-label="Chọn ảnh ${index + 1}" /><span></span></label>` : ''}
      ${profileState.sorting && ownProfile ? '<span class="drag-hint" aria-hidden="true">↕</span>' : ''}
    </figure>
  `).join('');
  portfolioEmpty.hidden = validPhotos.length > 0;
  document.getElementById('avatarImage').src = safeImageUrl(validPhotos[0]) || '';
  document.getElementById('avatarImage').hidden = !validPhotos.length;
  document.getElementById('avatarFallback').hidden = validPhotos.length > 0;
  if (validPhotos.length) {
    document.getElementById('coverImage').src = safeImageUrl(profileState.coverUrl || validPhotos[0]);
    document.getElementById('coverImage').hidden = false;
  }
  if (profileState.sorting && ownProfile) setupPhotoDragSort(portfolioGrid);
}

function renderTags(value) {
  const tags = String(value || '').split(/[,;|]/).map((tag) => tag.trim()).filter(Boolean);
  return tags.length
    ? tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join('')
    : '<span>Chưa cập nhật</span>';
}

function setupOwnerEditor(photographer) {
  if (!ownProfile) return;
  document.getElementById('editProfileButton').hidden = false;
  document.getElementById('photographerScheduleLink').hidden = false;
  document.getElementById('galleryActions').hidden = false;
  document.getElementById('galleryGuidance').hidden = false;
  document.getElementById('changeCoverButton').hidden = false;
  document.getElementById('changeAvatarButton').hidden = false;
  document.getElementById('secondaryBookButton').hidden = true;

  // Hiển thị nút "Cài đặt thanh toán" và Tab "Cấu hình thanh toán"
  const openPaymentBtn = document.getElementById('openPaymentConfigButton');
  if (openPaymentBtn) {
    openPaymentBtn.hidden = false;
    openPaymentBtn.addEventListener('click', () => {
      switchProfileTab('paymentPanel');
    });
  }
  const paymentTab = document.getElementById('paymentTab');
  if (paymentTab) {
    paymentTab.hidden = false;
  }

  // Khởi tạo bảng điều khiển cấu hình thanh toán độc lập
  setupStandalonePaymentConfig(photographer);

  // Tự động chuyển sang tab thanh toán nếu URL có hash #payment hoặc tham số ?tab=payment
  if (window.location.hash === '#payment' || parameters.get('tab') === 'payment') {
    switchProfileTab('paymentPanel');
  }
  document.getElementById('editBio').value = photographer.bio || '';
  document.getElementById('editEquipment').value = photographer.equipment || '';
  document.getElementById('editLocation').value = (photographer.locations || []).join(', ');
  document.getElementById('editExperience').value = photographer.experience || 'Dưới 1 năm';
  document.getElementById('editSpecialties').value = photographer.specialties || '';
  document.getElementById('editLanguages').value = photographer.languages || '';
  document.getElementById('editWorkStyle').value = photographer.workStyle || '';
  document.getElementById('editDepositPercent').value = photographer.depositPercent ?? 30;
  document.getElementById('editBankTransferEnabled').checked = Boolean(photographer.bankTransferEnabled);
  document.getElementById('editBankCode').value = photographer.bankCode || '';
  document.getElementById('editBankName').value = photographer.bankName || '';
  document.getElementById('editBankAccountNumber').value = photographer.bankAccountNumber || '';
  document.getElementById('editBankAccountName').value = photographer.bankAccountName || '';
  document.getElementById('editMomoEnabled').checked = Boolean(photographer.momoEnabled);
  document.getElementById('editMomoPhone').value = photographer.momoPhone || '';
  document.getElementById('editMomoAccountName').value = photographer.momoAccountName || '';
  document.getElementById('editCashEnabled').checked = Boolean(photographer.cashEnabled);

  const bankFields = document.getElementById('editBankTransferFields');
  const momoFields = document.getElementById('editMomoFields');
  const updatePaymentFieldVisibility = () => {
    const bankEnabled = document.getElementById('editBankTransferEnabled').checked;
    const momoEnabled = document.getElementById('editMomoEnabled').checked;
    bankFields.hidden = !bankEnabled;
    momoFields.hidden = !momoEnabled;
    for (const id of ['editBankCode', 'editBankName', 'editBankAccountNumber', 'editBankAccountName']) {
      document.getElementById(id).required = bankEnabled;
    }
    for (const id of ['editMomoPhone', 'editMomoAccountName']) {
      document.getElementById(id).required = momoEnabled;
    }
  };
  document.getElementById('editBankTransferEnabled').addEventListener('change', updatePaymentFieldVisibility);
  document.getElementById('editMomoEnabled').addEventListener('change', updatePaymentFieldVisibility);
  updatePaymentFieldVisibility();

  document.getElementById('editProfileButton').addEventListener('click', () => {
    const form = document.getElementById('profileEditForm');
    form.hidden = !form.hidden;
    document.getElementById('editProfileButton').textContent = form.hidden ? '✎ Chỉnh sửa hồ sơ' : '× Đóng chỉnh sửa';
    if (!form.hidden) form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  document.getElementById('galleryFileInput').addEventListener('change', uploadGalleryPhotos);
  document.getElementById('coverFileInput').addEventListener('change', uploadCoverPhoto);
  document.getElementById('saveGalleryButton').addEventListener('click', saveOwnProfile);
  document.getElementById('avatarFileInput').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const url = await uploadImage(file);
    if (url) {
      profileState.photos.unshift(url);
      if (profileState.photos.length > 12) profileState.photos.pop();
      renderPortfolio();
      markProfileDirty();
    }
    event.target.value = '';
  });
  document.getElementById('changeCoverButton').addEventListener('click', () => document.getElementById('coverFileInput').click());
  document.getElementById('changeAvatarButton').addEventListener('click', () => document.getElementById('avatarFileInput').click());
  document.getElementById('deletePhotosButton').addEventListener('click', () => {
    const selected = [...document.querySelectorAll('.photo-select input:checked')]
      .map((checkbox) => Number(checkbox.value));
    if (!selected.length) {
      document.querySelector('.portfolio-grid').classList.toggle('selecting');
      return;
    }
    profileState.photos = profileState.photos.filter((photo, index) => !selected.includes(index));
    renderPortfolio();
    markProfileDirty();
  });
  document.getElementById('sortPhotosButton').addEventListener('click', (event) => {
    profileState.sorting = !profileState.sorting;
    event.currentTarget.classList.toggle('active', profileState.sorting);
    event.currentTarget.textContent = profileState.sorting ? '✓ Xong sắp xếp' : '☷ Sắp xếp';
    renderPortfolio();
  });
  document.getElementById('profileEditForm').addEventListener('submit', saveOwnProfile);
}

function setupPhotoDragSort(grid) {
  let draggedIndex = null;
  grid.querySelectorAll('.portfolio-item').forEach((item) => {
    item.addEventListener('dragstart', () => { draggedIndex = Number(item.dataset.photoIndex); });
    item.addEventListener('dragover', (event) => event.preventDefault());
    item.addEventListener('drop', (event) => {
      event.preventDefault();
      const targetIndex = Number(item.dataset.photoIndex);
      if (draggedIndex === null || draggedIndex === targetIndex) return;
      const [photo] = profileState.photos.splice(draggedIndex, 1);
      profileState.photos.splice(targetIndex, 0, photo);
      renderPortfolio();
      markProfileDirty();
    });
  });
}

async function uploadImage(file) {
  const status = document.getElementById('profileSaveStatus');
  if (!/^image\/(jpeg|png|gif|webp)$/.test(file.type) || file.size > 25 * 1024 * 1024) {
    status.textContent = 'Chỉ hỗ trợ JPG, PNG, GIF hoặc WEBP tối đa 25 MB.';
    return null;
  }
  const formData = new FormData();
  formData.append('image', file);
  try {
    const token = localStorage.getItem('token') || '';
    const response = await fetch('/api/upload', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const result = await response.json();
    if (!response.ok || !result.url) throw new Error(result.error || 'Không thể tải ảnh lên.');
    status.textContent = 'Ảnh đã tải lên. Nhấn Lưu hồ sơ để áp dụng thay đổi.';
    return result.url;
  } catch (error) {
    status.textContent = error.message || 'Không thể tải ảnh lên.';
    return null;
  }
}

async function uploadGalleryPhotos(event) {
  const selectedFiles = Array.from(event.target.files);
  const remaining = 12 - profileState.photos.length;
  if (selectedFiles.length > remaining) {
    document.getElementById('profileSaveStatus').textContent = `Bộ sưu tập chỉ chứa tối đa 12 ảnh; hiện còn thêm được ${remaining} ảnh.`;
    event.target.value = '';
    return;
  }
  for (const file of selectedFiles) {
    const url = await uploadImage(file);
    if (url) profileState.photos.push(url);
  }
  renderPortfolio();
  event.target.value = '';
}

async function uploadCoverPhoto(event) {
  const file = event.target.files[0];
  if (file) {
    const url = await uploadImage(file);
    if (url) {
      profileState.coverUrl = url;
      setProfileImage(document.getElementById('coverImage'), url);
      markProfileDirty();
    }
  }
  event.target.value = '';
}

function markProfileDirty() {
  document.getElementById('saveGalleryButton').hidden = false;
}

async function saveOwnProfile(event) {
  event?.preventDefault();
  const button = document.getElementById('saveProfileButton');
  const galleryButton = document.getElementById('saveGalleryButton');
  const status = document.getElementById('profileSaveStatus');
  button.disabled = true;
  galleryButton.disabled = true;
  status.textContent = 'Đang lưu hồ sơ...';
  try {
    const response = await fetch('/api/photographers/me', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
      },
      body: JSON.stringify({
        location: document.getElementById('editLocation').value.trim(),
        experience: document.getElementById('editExperience').value,
        equipment: document.getElementById('editEquipment').value.trim(),
        bio: document.getElementById('editBio').value.trim(),
        specialties: document.getElementById('editSpecialties').value.trim(),
        languages: document.getElementById('editLanguages').value.trim(),
        workStyle: document.getElementById('editWorkStyle').value.trim(),
        coverUrl: profileState.coverUrl,
        photoUrls: profileState.photos,
        depositPercent: Number(document.getElementById('editDepositPercent').value),
        bankTransferEnabled: document.getElementById('editBankTransferEnabled').checked,
        bankCode: document.getElementById('editBankCode').value.trim(),
        bankName: document.getElementById('editBankName').value.trim(),
        bankAccountNumber: document.getElementById('editBankAccountNumber').value.trim(),
        bankAccountName: document.getElementById('editBankAccountName').value.trim(),
        momoEnabled: document.getElementById('editMomoEnabled').checked,
        momoPhone: document.getElementById('editMomoPhone').value.trim(),
        momoAccountName: document.getElementById('editMomoAccountName').value.trim(),
        cashEnabled: document.getElementById('editCashEnabled').checked,
      }),
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Không thể lưu hồ sơ.');
    status.textContent = 'Đã lưu hồ sơ.';
    galleryButton.hidden = true;
    profileState.photographer = {
      ...profileState.photographer,
      bio: document.getElementById('editBio').value.trim(),
      equipment: document.getElementById('editEquipment').value.trim(),
      locations: document.getElementById('editLocation').value.split(',').map((item) => item.trim()).filter(Boolean),
      experience: document.getElementById('editExperience').value,
      specialties: document.getElementById('editSpecialties').value.trim(),
      languages: document.getElementById('editLanguages').value.trim(),
      workStyle: document.getElementById('editWorkStyle').value.trim(),
      depositPercent: Number(document.getElementById('editDepositPercent').value),
      bankTransferEnabled: document.getElementById('editBankTransferEnabled').checked,
      momoEnabled: document.getElementById('editMomoEnabled').checked,
      cashEnabled: document.getElementById('editCashEnabled').checked,
    };
    document.getElementById('photographerBio').textContent = profileState.photographer.bio || 'Chưa cập nhật giới thiệu.';
    document.getElementById('photographerEquipment').textContent = profileState.photographer.equipment;
    document.getElementById('experienceDetail').textContent = profileState.photographer.experience;
    document.getElementById('locationLabel').textContent = profileState.photographer.locations.join(' · ');
    document.getElementById('locationTags').innerHTML = profileState.photographer.locations.map((location) => `<span>${escapeHtml(location)}</span>`).join('');
    document.getElementById('specialtyTags').innerHTML = renderTags(profileState.photographer.specialties);
    document.getElementById('languageTags').innerHTML = renderTags(profileState.photographer.languages);
    document.getElementById('workStyleTags').innerHTML = renderTags(profileState.photographer.workStyle);
    renderPortfolio();
    setupStandalonePaymentConfig(profileState.photographer);
  } catch (error) {
    status.textContent = error.message || 'Không thể lưu hồ sơ.';
  } finally {
    button.disabled = false;
    galleryButton.disabled = false;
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

function switchProfileTab(panelId) {
  document.querySelectorAll('.profile-tab').forEach((tab) => {
    const isTarget = tab.dataset.panel === panelId;
    tab.classList.toggle('active', isTarget);
    tab.setAttribute('aria-selected', String(isTarget));
  });

  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.hidden = panel.id !== panelId;
  });

  if (panelId === 'paymentPanel') {
    const panel = document.getElementById('paymentPanel');
    if (panel) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

function setupTabs() {
  document.querySelectorAll('.profile-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      switchProfileTab(tab.dataset.panel);
    });
  });

  window.addEventListener('hashchange', () => {
    if (window.location.hash === '#payment' && ownProfile) {
      switchProfileTab('paymentPanel');
    }
  });
}

function setupStandalonePaymentConfig(photographer) {
  if (!photographer) return;

  const form = document.getElementById('standalonePaymentForm');
  if (!form) return;

  const depositInput = document.getElementById('mainDepositPercent');
  const ratePills = document.querySelectorAll('.rate-pill');
  const bankToggle = document.getElementById('mainBankTransferEnabled');
  const bankFields = document.getElementById('mainBankFields');
  const bankSelect = document.getElementById('mainBankSelect');
  const customBankGroup = document.getElementById('mainCustomBankCodeGroup');
  const bankCodeInput = document.getElementById('mainBankCode');
  const bankNameInput = document.getElementById('mainBankName');
  const bankAccountInput = document.getElementById('mainBankAccountNumber');
  const bankAccountNameInput = document.getElementById('mainBankAccountName');
  const momoToggle = document.getElementById('mainMomoEnabled');
  const momoFields = document.getElementById('mainMomoFields');
  const momoPhoneInput = document.getElementById('mainMomoPhone');
  const momoAccountNameInput = document.getElementById('mainMomoAccountName');
  const cashToggle = document.getElementById('mainCashEnabled');
  const saveBtn = document.getElementById('savePaymentSettingsBtn');
  const notice = document.getElementById('paymentSaveNotice');
  const statusBadge = document.getElementById('paymentConfigStatusBadge');

  const previewBankName = document.getElementById('previewBankNameLabel');
  const previewAccountNum = document.getElementById('previewAccountNumberLabel');
  const previewAccountName = document.getElementById('previewAccountNameLabel');
  const previewQrImage = document.getElementById('mainVietQrLiveImage');
  const previewQrPlaceholder = document.getElementById('mainVietQrPlaceholder');

  // 1. Khởi tạo dữ liệu từ hồ sơ
  const initialDeposit = photographer.depositPercent ?? 30;
  if (depositInput) depositInput.value = initialDeposit;
  ratePills.forEach((pill) => {
    pill.classList.toggle('active', Number(pill.dataset.rate) === Number(initialDeposit));
  });

  if (bankToggle) bankToggle.checked = Boolean(photographer.bankTransferEnabled);
  if (bankFields) bankFields.hidden = !Boolean(photographer.bankTransferEnabled);
  if (bankCodeInput) bankCodeInput.value = photographer.bankCode || '';
  if (bankNameInput) bankNameInput.value = photographer.bankName || '';
  if (bankAccountInput) bankAccountInput.value = photographer.bankAccountNumber || '';
  if (bankAccountNameInput) bankAccountNameInput.value = (photographer.bankAccountName || '').toUpperCase();

  // Khớp với select ngân hàng
  if (bankSelect) {
    const curCode = (photographer.bankCode || '').toUpperCase();
    let found = false;
    for (const opt of bankSelect.options) {
      if (opt.value && opt.value.toUpperCase() === curCode) {
        bankSelect.value = opt.value;
        found = true;
        break;
      }
    }
    if (!found && curCode) {
      bankSelect.value = 'OTHER';
      if (customBankGroup) customBankGroup.hidden = false;
    } else {
      if (customBankGroup) customBankGroup.hidden = true;
    }
  }

  if (momoToggle) momoToggle.checked = Boolean(photographer.momoEnabled);
  if (momoFields) momoFields.hidden = !Boolean(photographer.momoEnabled);
  if (momoPhoneInput) momoPhoneInput.value = photographer.momoPhone || '';
  if (momoAccountNameInput) momoAccountNameInput.value = (photographer.momoAccountName || '').toUpperCase();

  if (cashToggle) cashToggle.checked = Boolean(photographer.cashEnabled);

  // Cập nhật trạng thái cấu hình
  function updateConfigStatus() {
    if (!statusBadge) return;
    const hasBank = bankToggle && bankToggle.checked && bankAccountInput.value.trim() && bankCodeInput.value.trim();
    const hasMomo = momoToggle && momoToggle.checked && momoPhoneInput.value.trim();
    const hasCash = cashToggle && cashToggle.checked;

    if (hasBank || hasMomo || hasCash) {
      statusBadge.textContent = '✓ Đã sẵn sàng nhận thanh toán';
      statusBadge.className = 'config-status-badge is-configured';
    } else {
      statusBadge.textContent = '⚠️ Chưa cấu hình nhận tiền';
      statusBadge.className = 'config-status-badge is-pending';
    }
  }

  // 2. Cập nhật mã VietQR Live Preview
  function updateVietQrPreview() {
    const bCode = bankCodeInput ? bankCodeInput.value.trim().toUpperCase() : '';
    const bName = bankNameInput ? bankNameInput.value.trim() : '';
    const accNum = bankAccountInput ? bankAccountInput.value.trim().replace(/\s+/g, '') : '';
    const accName = bankAccountNameInput ? bankAccountNameInput.value.trim().toUpperCase() : '';

    if (previewBankName) previewBankName.textContent = bName || bCode || '—';
    if (previewAccountNum) previewAccountNum.textContent = accNum || '—';
    if (previewAccountName) previewAccountName.textContent = accName || '—';

    if (bankToggle && bankToggle.checked && bCode && accNum) {
      const qrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bCode)}-${encodeURIComponent(accNum)}-compact2.png?amount=0&addInfo=DAT%20COC&accountName=${encodeURIComponent(accName)}`;
      if (previewQrImage) {
        previewQrImage.src = qrUrl;
        previewQrImage.hidden = false;
        previewQrImage.onerror = () => {
          previewQrImage.hidden = true;
          if (previewQrPlaceholder) previewQrPlaceholder.hidden = false;
        };
      }
      if (previewQrPlaceholder) previewQrPlaceholder.hidden = true;
    } else {
      if (previewQrImage) previewQrImage.hidden = true;
      if (previewQrPlaceholder) previewQrPlaceholder.hidden = false;
    }

    updateConfigStatus();
  }

  // Gắn sự kiện pill tỷ lệ cọc nhanh
  ratePills.forEach((pill) => {
    pill.addEventListener('click', () => {
      ratePills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      if (depositInput) depositInput.value = pill.dataset.rate;
    });
  });

  if (depositInput) {
    depositInput.addEventListener('input', () => {
      const val = Number(depositInput.value);
      ratePills.forEach((pill) => {
        pill.classList.toggle('active', Number(pill.dataset.rate) === val);
      });
    });
  }

  // Gắn sự kiện ngân hàng
  if (bankToggle) {
    bankToggle.addEventListener('change', () => {
      if (bankFields) bankFields.hidden = !bankToggle.checked;
      updateVietQrPreview();
    });
  }

  if (bankSelect) {
    bankSelect.addEventListener('change', () => {
      const val = bankSelect.value;
      if (val === 'OTHER') {
        if (customBankGroup) customBankGroup.hidden = false;
        if (bankCodeInput) {
          bankCodeInput.value = '';
          bankCodeInput.focus();
        }
      } else if (val) {
        if (customBankGroup) customBankGroup.hidden = true;
        if (bankCodeInput) bankCodeInput.value = val;
        const selectedOpt = bankSelect.selectedOptions[0];
        if (bankNameInput) bankNameInput.value = selectedOpt.dataset.name || selectedOpt.text.split(' - ')[0];
      }
      updateVietQrPreview();
    });
  }

  if (bankCodeInput) {
    bankCodeInput.addEventListener('input', () => {
      bankCodeInput.value = bankCodeInput.value.toUpperCase();
      updateVietQrPreview();
    });
  }
  if (bankNameInput) bankNameInput.addEventListener('input', updateVietQrPreview);
  if (bankAccountInput) bankAccountInput.addEventListener('input', updateVietQrPreview);
  if (bankAccountNameInput) {
    bankAccountNameInput.addEventListener('input', () => {
      bankAccountNameInput.value = bankAccountNameInput.value.toUpperCase();
      updateVietQrPreview();
    });
  }

  // Gắn sự kiện MoMo & Tiền mặt
  if (momoToggle) {
    momoToggle.addEventListener('change', () => {
      if (momoFields) momoFields.hidden = !momoToggle.checked;
      updateConfigStatus();
    });
  }
  if (momoPhoneInput) momoPhoneInput.addEventListener('input', updateConfigStatus);
  if (momoAccountNameInput) {
    momoAccountNameInput.addEventListener('input', () => {
      momoAccountNameInput.value = momoAccountNameInput.value.toUpperCase();
    });
  }
  if (cashToggle) cashToggle.addEventListener('change', updateConfigStatus);

  // Hiển thị preview ban đầu
  updateVietQrPreview();

  // 3. Xử lý submit form cấu hình thanh toán độc lập
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (notice) {
      notice.hidden = true;
      notice.textContent = '';
      notice.className = 'save-notice';
    }

    const depositVal = Number(depositInput ? depositInput.value : 30);
    if (isNaN(depositVal) || depositVal < 1 || depositVal > 100) {
      if (notice) {
        notice.hidden = false;
        notice.className = 'save-notice is-error';
        notice.textContent = 'Tỷ lệ cọc phải từ 1% đến 100%.';
      }
      return;
    }

    if (bankToggle && bankToggle.checked) {
      const bCode = bankCodeInput ? bankCodeInput.value.trim() : '';
      const bAcc = bankAccountInput ? bankAccountInput.value.trim() : '';
      const bName = bankAccountNameInput ? bankAccountNameInput.value.trim() : '';
      if (!bCode || !bAcc || !bName) {
        if (notice) {
          notice.hidden = false;
          notice.className = 'save-notice is-error';
          notice.textContent = 'Vui lòng điền đầy đủ ngân hàng, số tài khoản và tên chủ tài khoản thụ hưởng.';
        }
        return;
      }
    }

    if (momoToggle && momoToggle.checked) {
      const mPhone = momoPhoneInput ? momoPhoneInput.value.trim() : '';
      const mName = momoAccountNameInput ? momoAccountNameInput.value.trim() : '';
      if (!mPhone || !mName) {
        if (notice) {
          notice.hidden = false;
          notice.className = 'save-notice is-error';
          notice.textContent = 'Vui lòng điền đầy đủ số điện thoại và tên chủ tài khoản MoMo.';
        }
        return;
      }
    }

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span>⏳</span> Đang lưu cài đặt...';
    }

    const payload = {
      depositPercent: depositVal,
      bankTransferEnabled: bankToggle ? bankToggle.checked : false,
      bankCode: bankCodeInput ? bankCodeInput.value.trim().toUpperCase() : '',
      bankName: bankNameInput ? bankNameInput.value.trim() : '',
      bankAccountNumber: bankAccountInput ? bankAccountInput.value.trim().replace(/\s+/g, '') : '',
      bankAccountName: bankAccountNameInput ? bankAccountNameInput.value.trim().toUpperCase() : '',
      momoEnabled: momoToggle ? momoToggle.checked : false,
      momoPhone: momoPhoneInput ? momoPhoneInput.value.trim() : '',
      momoAccountName: momoAccountNameInput ? momoAccountNameInput.value.trim().toUpperCase() : '',
      cashEnabled: cashToggle ? cashToggle.checked : false,
    };

    try {
      const token = localStorage.getItem('token') || '';
      const response = await fetch('/api/photographers/me/payment-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Không thể lưu cài đặt thanh toán.');
      }

      if (notice) {
        notice.hidden = false;
        notice.className = 'save-notice is-success';
        notice.textContent = '✓ Đã cập nhật cấu hình thanh toán thành công! Khách hàng sẽ nhận thông tin tài khoản này khi thanh toán đặt cọc.';
      }

      // Cập nhật profileState
      if (profileState.photographer) {
        profileState.photographer = {
          ...profileState.photographer,
          ...payload,
        };
      }

      // Đồng bộ sang form chỉnh sửa hồ sơ ở aside (nếu đang mở)
      const editDep = document.getElementById('editDepositPercent');
      if (editDep) editDep.value = payload.depositPercent;
      const editBank = document.getElementById('editBankTransferEnabled');
      if (editBank) {
        editBank.checked = payload.bankTransferEnabled;
        const bFields = document.getElementById('editBankTransferFields');
        if (bFields) bFields.hidden = !payload.bankTransferEnabled;
        document.getElementById('editBankCode').value = payload.bankCode;
        document.getElementById('editBankName').value = payload.bankName;
        document.getElementById('editBankAccountNumber').value = payload.bankAccountNumber;
        document.getElementById('editBankAccountName').value = payload.bankAccountName;
      }
      const editMo = document.getElementById('editMomoEnabled');
      if (editMo) {
        editMo.checked = payload.momoEnabled;
        const mFields = document.getElementById('editMomoFields');
        if (mFields) mFields.hidden = !payload.momoEnabled;
        document.getElementById('editMomoPhone').value = payload.momoPhone;
        document.getElementById('editMomoAccountName').value = payload.momoAccountName;
      }
      const editCa = document.getElementById('editCashEnabled');
      if (editCa) editCa.checked = payload.cashEnabled;

      updateConfigStatus();
    } catch (err) {
      if (notice) {
        notice.hidden = false;
        notice.className = 'save-notice is-error';
        notice.textContent = err.message || 'Lỗi khi lưu cài đặt thanh toán.';
      }
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<span>💾</span> Lưu cấu hình thanh toán';
      }
    }
  });
}


/* ==========================================================================
   PHOTO LIGHTBOX: XEM ẢNH FULL ĐỘ PHÂN GIẢI & CHẤT LƯỢNG CAO NHẤT
   ========================================================================== */
let currentLightboxIndex = 0;
let isLightboxZoomed = false;
let isLightboxInitialized = false;

function initPhotoLightbox() {
  if (isLightboxInitialized) return;
  isLightboxInitialized = true;

  const modal = document.getElementById('photoLightboxModal');
  const mainImg = document.getElementById('lightboxMainImage');
  const counterEl = document.getElementById('lightboxCounter');
  const resBadge = document.getElementById('lightboxResBadge');
  const zoomBtn = document.getElementById('lightboxZoomToggle');
  const zoomLabel = document.getElementById('lightboxZoomLabel');
  const origLink = document.getElementById('lightboxOpenOriginal');
  const closeBtn = document.getElementById('lightboxCloseButton');
  const prevBtn = document.getElementById('lightboxPrevButton');
  const nextBtn = document.getElementById('lightboxNextButton');
  const backdrop = document.getElementById('lightboxBackdrop');
  const spinner = document.getElementById('lightboxSpinner');
  const strip = document.getElementById('lightboxThumbnailsStrip');
  const viewport = document.getElementById('lightboxViewport');

  if (!modal || !mainImg) return;

  function getValidPhotos() {
    return (profileState.photos || []).map(safeImageUrl).filter(Boolean);
  }

  function setZoom(zoomed) {
    isLightboxZoomed = Boolean(zoomed);
    if (!viewport) return;
    viewport.classList.toggle('is-zoomed', isLightboxZoomed);
    if (zoomLabel) {
      zoomLabel.textContent = isLightboxZoomed ? 'Vừa màn hình' : 'Phóng to 100%';
    }
    if (!isLightboxZoomed) {
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
    }
  }

  function toggleZoom() {
    setZoom(!isLightboxZoomed);
  }

  function renderThumbnails(photos, activeIndex) {
    if (!strip) return;
    strip.innerHTML = photos.map((url, i) => `
      <img class="lightbox-thumb ${i === activeIndex ? 'is-active' : ''}" src="${escapeHtml(url)}" alt="Thumb ${i + 1}" data-thumb-index="${i}" loading="lazy" />
    `).join('');

    const activeThumb = strip.querySelector('.lightbox-thumb.is-active');
    if (activeThumb) {
      activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }

  function updateLightboxPhoto(index) {
    const photos = getValidPhotos();
    if (!photos.length) return;

    if (index < 0) index = photos.length - 1;
    if (index >= photos.length) index = 0;
    currentLightboxIndex = index;

    setZoom(false);

    const photoUrl = photos[index];
    if (counterEl) counterEl.textContent = `Ảnh ${index + 1} / ${photos.length}`;
    if (resBadge) resBadge.textContent = 'Đang tải độ phân giải gốc...';
    if (origLink) origLink.href = photoUrl;

    if (spinner) spinner.hidden = false;
    mainImg.style.opacity = '0.35';

    // Tải ảnh để phát hiện độ phân giải thực tế (Natural Resolution)
    const probe = new Image();
    probe.src = photoUrl;
    probe.onload = () => {
      mainImg.src = photoUrl;
      mainImg.style.opacity = '1';
      if (spinner) spinner.hidden = true;
      const w = probe.naturalWidth;
      const h = probe.naturalHeight;
      let tag = 'Chuẩn HD';
      if (w >= 3840 || h >= 3840) tag = '4K Ultra HD';
      else if (w >= 1920 || h >= 1920) tag = 'Full HD';
      else if (w >= 1280 || h >= 1280) tag = 'HD';
      if (resBadge) resBadge.textContent = `${w} × ${h} px • ${tag}`;
    };
    probe.onerror = () => {
      mainImg.src = photoUrl;
      mainImg.style.opacity = '1';
      if (spinner) spinner.hidden = true;
      if (resBadge) resBadge.textContent = 'Ảnh chất lượng cao';
    };

    renderThumbnails(photos, index);
  }

  function openLightbox(index) {
    const photos = getValidPhotos();
    if (!photos.length) return;

    modal.hidden = false;
    void modal.offsetWidth; // Force reflow
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';

    updateLightboxPhoto(index);
    document.addEventListener('keydown', handleKeydown);
  }

  function closeLightbox() {
    modal.classList.remove('is-open');
    setZoom(false);
    setTimeout(() => {
      modal.hidden = true;
      document.body.style.overflow = '';
      if (mainImg) mainImg.src = '';
    }, 220);
    document.removeEventListener('keydown', handleKeydown);
  }

  function handleKeydown(e) {
    if (modal.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeLightbox();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      updateLightboxPhoto(currentLightboxIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      updateLightboxPhoto(currentLightboxIndex - 1);
    } else if (e.key === ' ' || e.key === 'Spacebar' || e.key.toLowerCase() === 'z') {
      e.preventDefault();
      toggleZoom();
    }
  }

  // Gắn sự kiện nút điều khiển
  if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
  if (backdrop) backdrop.addEventListener('click', closeLightbox);
  if (prevBtn) prevBtn.addEventListener('click', () => updateLightboxPhoto(currentLightboxIndex - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => updateLightboxPhoto(currentLightboxIndex + 1));
  if (zoomBtn) zoomBtn.addEventListener('click', toggleZoom);
  if (mainImg) mainImg.addEventListener('click', toggleZoom);

  // Nhấn vào thumbnail dải dưới
  if (strip) {
    strip.addEventListener('click', (e) => {
      const thumb = e.target.closest('.lightbox-thumb');
      if (!thumb) return;
      const idx = parseInt(thumb.dataset.thumbIndex, 10);
      if (Number.isInteger(idx)) updateLightboxPhoto(idx);
    });
  }

  // Pan ảnh khi kéo thả ở chế độ Zoom
  if (viewport) {
    let isPanning = false;
    let startX = 0, startY = 0;
    let scrollLeft = 0, scrollTop = 0;

    viewport.addEventListener('mousedown', (e) => {
      if (!isLightboxZoomed) return;
      isPanning = true;
      viewport.classList.add('is-panning');
      startX = e.pageX - viewport.offsetLeft;
      startY = e.pageY - viewport.offsetTop;
      scrollLeft = viewport.scrollLeft;
      scrollTop = viewport.scrollTop;
    });

    window.addEventListener('mousemove', (e) => {
      if (!isPanning || !isLightboxZoomed) return;
      e.preventDefault();
      const x = e.pageX - viewport.offsetLeft;
      const y = e.pageY - viewport.offsetTop;
      viewport.scrollLeft = scrollLeft - (x - startX) * 1.5;
      viewport.scrollTop = scrollTop - (y - startY) * 1.5;
    });

    window.addEventListener('mouseup', () => {
      if (isPanning) {
        isPanning = false;
        viewport.classList.remove('is-panning');
      }
    });
  }

  // Lắng nghe click từ Portfolio Grid
  const portfolioGrid = document.getElementById('portfolioGrid');
  if (portfolioGrid) {
    portfolioGrid.addEventListener('click', (event) => {
      if (profileState.sorting) return;
      if (event.target.closest('.photo-select')) return;
      if (portfolioGrid.classList.contains('selecting')) return;

      const item = event.target.closest('.portfolio-item');
      if (!item) return;
      const index = parseInt(item.dataset.photoIndex, 10);
      if (Number.isInteger(index) && index >= 0) {
        openLightbox(index);
      }
    });
  }
}

async function loadProfile() {
  setupTabs();
  initPhotoLightbox();
  const photographerId = parameters.get('id');
  if (!ownProfile && (!photographerId || !/^\d+$/.test(photographerId))) {
    showProfileError('Hãy mở hồ sơ từ danh sách nhiếp ảnh gia để xem thông tin chi tiết.');
    return;
  }

  try {
    const headers = ownProfile ? { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } : {};
    const endpoint = ownProfile
      ? '/api/photographers/me'
      : `/api/photographers/${encodeURIComponent(photographerId)}`;
    const response = await fetch(endpoint, { headers });
    const result = await response.json();
    if (!response.ok || !result.success || !result.data) {
      throw new Error(result.message || 'Không tìm thấy hồ sơ nhiếp ảnh gia này.');
    }
    renderProfile(result.data);
    setupReviewForm();
    setupRealtimeReviews(result.data.id);
  } catch (error) {
    showProfileError(error.message || 'Không thể kết nối tới máy chủ. Vui lòng thử lại.');
  }
}

loadProfile();
