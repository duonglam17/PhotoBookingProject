/**
 * public/js/client-showcase.js
 * Logic giao diện Album Khách Hàng Riêng Biệt & Mã QR Chia Sẻ (Private Client Showcase).
 */

(function () {
  'use strict';

  const state = {
    token: '',
    currentPin: '',
    showcaseData: null,
    currentPhotoIndex: 0,
    isPlayingMusic: false,
    isSlideshowActive: false,
    slideshowTimer: null,
  };

  // DOM Elements
  const pinGateOverlay = document.getElementById('pinGateOverlay');
  const pinCard = document.getElementById('pinCard');
  const pinAlbumTitle = document.getElementById('pinAlbumTitle');
  const pinInput = document.getElementById('pinInput');
  const pinErrorMsg = document.getElementById('pinErrorMsg');
  const showcaseApp = document.getElementById('showcaseApp');

  const heroAlbumTitle = document.getElementById('heroAlbumTitle');
  const heroClientName = document.getElementById('heroClientName');
  const heroPhotoCount = document.getElementById('heroPhotoCount');
  const heroViewCount = document.getElementById('heroViewCount');
  const galleryGrid = document.getElementById('galleryGrid');

  const spotlightAvatar = document.getElementById('spotlightAvatar');
  const spotlightName = document.getElementById('spotlightName');
  const spotlightMeta = document.getElementById('spotlightMeta');
  const spotlightBookBtn = document.getElementById('spotlightBookBtn');

  const qrModal = document.getElementById('qrModal');
  const qrModalImg = document.getElementById('qrModalImg');
  const qrShareUrlInput = document.getElementById('qrShareUrlInput');

  const showcaseLightbox = document.getElementById('showcaseLightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCounter = document.getElementById('lightboxCounter');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxDownloadBtn = document.getElementById('lightboxDownloadBtn');
  const bgMusicPlayer = document.getElementById('bgMusicPlayer');
  const musicIcon = document.getElementById('musicIcon');

  function escapeHtml(str) {
    return String(str || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  // 1. Khởi động: Lấy token từ URL và tải dữ liệu Album
  async function init() {
    const urlParams = new URLSearchParams(window.location.search);
    state.token = urlParams.get('token') || '';

    // Nếu đường dẫn là /album/:token
    if (!state.token) {
      const match = window.location.pathname.match(/\/album\/([a-zA-Z0-9_-]+)/);
      if (match) state.token = match[1];
    }

    if (!state.token) {
      alert('Không tìm thấy mã liên kết Album. Vui lòng kiểm tra lại đường dẫn.');
      return;
    }

    // Đọc mã PIN đã lưu trong sessionStorage nếu có
    const savedPin = sessionStorage.getItem(`showcase_pin_${state.token}`);
    if (savedPin) state.currentPin = savedPin;

    await loadShowcase();
  }

  // 2. Gọi API lấy thông tin Album Showcase
  async function loadShowcase() {
    try {
      let url = `/api/showcase/${encodeURIComponent(state.token)}`;
      if (state.currentPin) {
        url += `?pin=${encodeURIComponent(state.currentPin)}`;
      }

      const res = await fetch(url);
      const result = await res.json();

      if (!result.success) {
        // Trường hợp album yêu cầu mã PIN
        if (result.requiresPin) {
          showPinGate(result.albumTitle, result.message, result.invalidPin);
          return;
        }

        alert(result.message || 'Không thể tải album.');
        return;
      }

      // Mở khóa thành công
      hidePinGate();
      state.showcaseData = result.data;
      if (state.currentPin) {
        sessionStorage.setItem(`showcase_pin_${state.token}`, state.currentPin);
      }

      renderShowcase(result.data);
    } catch (err) {
      console.error('Lỗi nạp showcase:', err);
      alert('Lỗi kết nối máy chủ khi tải album.');
    }
  }

  // 3. Hiển thị / Ẩn Màn hình PIN Gate
  function showPinGate(albumTitle, message, isInvalid) {
    if (pinGateOverlay) pinGateOverlay.style.display = 'flex';
    if (showcaseApp) showcaseApp.style.display = 'none';

    if (pinAlbumTitle && albumTitle) {
      pinAlbumTitle.textContent = albumTitle;
    }
    if (pinErrorMsg) {
      if (isInvalid) {
        pinErrorMsg.textContent = message || 'Mã PIN không chính xác.';
        pinErrorMsg.style.display = 'block';
        if (pinCard) {
          pinCard.classList.remove('shake');
          void pinCard.offsetWidth; // trigger reflow
          pinCard.classList.add('shake');
        }
      } else {
        pinErrorMsg.style.display = 'none';
      }
    }
    if (pinInput) {
      pinInput.value = '';
      pinInput.focus();
    }
  }

  function hidePinGate() {
    if (pinGateOverlay) pinGateOverlay.style.display = 'none';
    if (showcaseApp) showcaseApp.style.display = 'flex';
  }

  // Submit PIN
  async function submitPin() {
    if (!pinInput) return;
    const pin = pinInput.value.trim();
    if (!pin) {
      if (pinErrorMsg) {
        pinErrorMsg.textContent = 'Vui lòng nhập mã PIN.';
        pinErrorMsg.style.display = 'block';
      }
      return;
    }

    state.currentPin = pin;
    await loadShowcase();
  }

  // 4. Render toàn bộ dữ liệu lên giao diện Tạp chí thời trang
  function renderShowcase(data) {
    document.title = `${data.albumTitle} | Pdun.Foto Showcase`;

    if (heroAlbumTitle) heroAlbumTitle.textContent = data.albumTitle;
    if (heroClientName) {
      heroClientName.innerHTML = `Khách hàng: <strong>${escapeHtml(data.clientName)}</strong>`;
    }
    if (heroPhotoCount) {
      heroPhotoCount.textContent = `📸 ${data.photos.length} bức ảnh`;
    }
    if (heroViewCount) {
      heroViewCount.textContent = `👁️ ${data.viewCount || 1} lượt xem`;
    }

    // Render danh sách ảnh Magazine Grid
    if (galleryGrid) {
      if (data.photos.length === 0) {
        galleryGrid.innerHTML = `
          <div style="grid-column: 1/-1; text-align:center; padding: 60px 20px; color:#94a3b8;">
            <p style="font-size:16px;">Bộ ảnh đang được nhiếp ảnh gia cập nhật...</p>
          </div>
        `;
      } else {
        galleryGrid.innerHTML = data.photos.map((p, idx) => {
          const downloadBtn = data.allowDownload
            ? `<a href="${escapeHtml(p.photoUrl)}" download="${escapeHtml(p.fileName)}" class="photo-dl-btn" onclick="event.stopPropagation()">⬇️ Tải</a>`
            : '';

          return `
            <article class="magazine-photo-item" onclick="window.ClientShowcase.openLightbox(${idx})">
              <img class="magazine-photo-img" src="${escapeHtml(p.photoUrl)}" alt="${escapeHtml(p.caption || data.albumTitle)}" loading="lazy" />
              <div class="magazine-photo-overlay">
                ${p.caption ? `<p class="photo-caption">${escapeHtml(p.caption)}</p>` : ''}
                <div class="photo-quick-actions">
                  <span class="photo-zoom-hint">🔍 Phóng to</span>
                  ${downloadBtn}
                </div>
              </div>
            </article>
          `;
        }).join('');
      }
    }

    // Render Spotlight Nhiếp ảnh gia
    if (data.photographer) {
      const photog = data.photographer;
      if (spotlightAvatar) spotlightAvatar.src = photog.avatar;
      if (spotlightName) spotlightName.textContent = photog.fullName;
      if (spotlightMeta) {
        spotlightMeta.textContent = `📍 ${photog.location} • ★ ${photog.rating} (${photog.experience})`;
      }
      if (spotlightBookBtn) {
        spotlightBookBtn.href = `/pages/booking.html?photographerId=${photog.photographerId}&location=${encodeURIComponent(data.albumTitle)}`;
      }
    }

    // Chuẩn bị modal QR
    if (qrModalImg) qrModalImg.src = data.qrDataUrl;
    if (qrShareUrlInput) qrShareUrlInput.value = data.shortUrl;
  }

  // 5. Lightbox & Trình chiếu ảnh
  function openLightbox(index) {
    if (!state.showcaseData || !state.showcaseData.photos.length) return;
    state.currentPhotoIndex = index;
    updateLightbox();
    if (showcaseLightbox) showcaseLightbox.style.display = 'flex';
  }

  function closeLightbox() {
    if (showcaseLightbox) showcaseLightbox.style.display = 'none';
    stopSlideshow();
  }

  function updateLightbox() {
    const photos = state.showcaseData.photos;
    const current = photos[state.currentPhotoIndex];
    if (!current) return;

    if (lightboxImg) lightboxImg.src = current.photoUrl;
    if (lightboxCounter) {
      lightboxCounter.textContent = `${state.currentPhotoIndex + 1} / ${photos.length}`;
    }
    if (lightboxCaption) {
      lightboxCaption.textContent = current.caption || '';
    }
    if (lightboxDownloadBtn) {
      if (state.showcaseData.allowDownload) {
        lightboxDownloadBtn.style.display = 'inline-block';
        lightboxDownloadBtn.href = current.photoUrl;
        lightboxDownloadBtn.download = current.fileName;
      } else {
        lightboxDownloadBtn.style.display = 'none';
      }
    }
  }

  function nextPhoto() {
    if (!state.showcaseData) return;
    const count = state.showcaseData.photos.length;
    state.currentPhotoIndex = (state.currentPhotoIndex + 1) % count;
    updateLightbox();
  }

  function prevPhoto() {
    if (!state.showcaseData) return;
    const count = state.showcaseData.photos.length;
    state.currentPhotoIndex = (state.currentPhotoIndex - 1 + count) % count;
    updateLightbox();
  }

  // Chế độ Trình chiếu tự động (Slideshow)
  function startSlideshow() {
    if (!state.showcaseData || !state.showcaseData.photos.length) return;
    state.isSlideshowActive = true;
    openLightbox(0);

    // Tự động bật nhạc nhẹ nếu chưa phát
    if (!state.isPlayingMusic) toggleMusic();

    if (state.slideshowTimer) clearInterval(state.slideshowTimer);
    state.slideshowTimer = setInterval(() => {
      nextPhoto();
    }, 3800);
  }

  function stopSlideshow() {
    state.isSlideshowActive = false;
    if (state.slideshowTimer) {
      clearInterval(state.slideshowTimer);
      state.slideshowTimer = null;
    }
  }

  // 6. Nhạc nền du dương
  function toggleMusic() {
    if (!bgMusicPlayer) return;
    if (state.isPlayingMusic) {
      bgMusicPlayer.pause();
      state.isPlayingMusic = false;
      if (musicIcon) musicIcon.textContent = '🔇';
    } else {
      bgMusicPlayer.play().then(() => {
        state.isPlayingMusic = true;
        if (musicIcon) musicIcon.textContent = '🎵';
      }).catch(err => {
        console.warn('Tự động phát âm thanh bị trình duyệt chặn:', err);
      });
    }
  }

  // 7. Modal Mã QR Chia Sẻ & Tải ảnh QR
  function openQrModal() {
    if (qrModal) qrModal.style.display = 'flex';
  }

  function closeQrModal() {
    if (qrModal) qrModal.style.display = 'none';
  }

  function copyShareLink() {
    if (!state.showcaseData) return;
    const link = state.showcaseData.shortUrl;
    navigator.clipboard.writeText(link).then(() => {
      alert('Đã sao chép liên kết chia sẻ vào bộ nhớ tạm! Bạn có thể gửi cho bạn bè hoặc nhóm chat.');
    }).catch(() => {
      prompt('Vui lòng sao chép liên kết dưới đây:', link);
    });
  }

  // Tải trực tiếp file ảnh mã QR (SVG/PNG) để in ấn
  function downloadQrImage() {
    if (!state.showcaseData) return;
    const qrUrl = `/api/showcase/${encodeURIComponent(state.token)}/qr?download=true`;
    const a = document.createElement('a');
    a.href = qrUrl;
    a.download = `QRCode_${state.token}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // Bắt phím điều hướng (Esc, Mũi tên trái/phải, Phím cách)
  document.addEventListener('keydown', (e) => {
    if (showcaseLightbox && showcaseLightbox.style.display === 'flex') {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        nextPhoto();
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevPhoto();
      }
    }
  });

  // Gắn sự kiện các nút
  document.addEventListener('DOMContentLoaded', () => {
    init();

    const btnToggleMusic = document.getElementById('btnToggleMusic');
    if (btnToggleMusic) btnToggleMusic.addEventListener('click', toggleMusic);

    const btnStartSlideshow = document.getElementById('btnStartSlideshow');
    if (btnStartSlideshow) btnStartSlideshow.addEventListener('click', startSlideshow);

    const btnOpenQrModal = document.getElementById('btnOpenQrModal');
    if (btnOpenQrModal) btnOpenQrModal.addEventListener('click', openQrModal);

    const btnCopyLink = document.getElementById('btnCopyLink');
    if (btnCopyLink) btnCopyLink.addEventListener('click', copyShareLink);
  });

  // Export methods ra window
  window.ClientShowcase = {
    submitPin,
    openLightbox,
    closeLightbox,
    nextPhoto,
    prevPhoto,
    startSlideshow,
    stopSlideshow,
    openQrModal,
    closeQrModal,
    copyShareLink,
    downloadQrImage,
  };

})();
