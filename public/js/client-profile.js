/**
 * Pdun.Foto - Trang Cá Nhân & Album Ảnh Kỷ Niệm của Khách Hàng
 * Tích hợp luồng: Chọn tối đa 10 ảnh yêu thích mỗi album + Viết ghi chú chỉnh sửa từng tấm cho thợ.
 */
(() => {
  const MAX_ALBUM_FAVORITES = 10;

  const state = {
    profile: null,
    permissions: {},
    albums: [],
    photos: [],
    filteredPhotos: [],
    activeAlbum: "all",
    activeFilter: "all", // 'all' | 'favorites' | 'noted'
    lightboxIndex: -1,
    maxFavoritesPerAlbum: MAX_ALBUM_FAVORITES,
    weatherAlertsData: null,
    myBookings: [],
  };

  function escapeHtml(val) {
    return String(val ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function getToken() {
    return localStorage.getItem("token") || "";
  }

  function getInitial(name) {
    const clean = String(name || "K").trim();
    return clean ? clean.charAt(0).toUpperCase() : "K";
  }

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
  }

  async function api(url, options = {}) {
    const token = getToken();
    const headers = {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    };
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      throw new Error(data.message || "Không thể tải trang cá nhân.");
    }
    return data;
  }

  function getAlbumStats(albumTitle) {
    const albumPhotos = state.photos.filter((p) => p.albumTitle === albumTitle);
    const favCount = albumPhotos.filter((p) => p.isFavorite).length;
    const notedCount = albumPhotos.filter((p) => Boolean(p.editNote && p.editNote.trim())).length;
    const isSubmitted = albumPhotos.some((p) => p.selectionStatus === "submitted");
    return {
      total: albumPhotos.length,
      favCount,
      notedCount,
      isSubmitted,
      maxFavorites: state.maxFavoritesPerAlbum || MAX_ALBUM_FAVORITES,
    };
  }

  async function loadClientProfile() {
    const main = document.getElementById("clientProfileMain");
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get("id");
    const token = getToken();

    if (!idParam && !token) {
      main.innerHTML = `
        <div class="cp-empty-state">
          <strong>Vui lòng đăng nhập để xem trang cá nhân của bạn</strong>
          <span>Hoặc truy cập đường dẫn chia sẻ trang cá nhân của một khách hàng cụ thể.</span>
          <div style="margin-top:16px;">
            <a href="/pages/auth.html" class="cp-btn-primary">Đăng nhập ngay</a>
          </div>
        </div>
      `;
      return;
    }

    try {
      const endpoint = idParam
        ? `/api/client-gallery/clients/${encodeURIComponent(idParam)}`
        : "/api/client-gallery/me";
      const res = await api(endpoint);
      const data = res.data;
      state.profile = data.profile;
      state.permissions = data.permissions || {};
      state.albums = data.albums || [];
      state.photos = data.photos || [];
      state.maxFavoritesPerAlbum = Number(data.maxFavoritesPerAlbum) || MAX_ALBUM_FAVORITES;

      // Nếu chỉ có 1 album và đang để mặc định 'all', chọn thẳng album đó để hiện thanh tiến độ 10 ảnh ngay
      if (state.activeAlbum === "all" && state.albums.length === 1) {
        state.activeAlbum = state.albums[0].albumTitle;
      } else if (state.activeAlbum !== "all" && !state.albums.some((a) => a.albumTitle === state.activeAlbum)) {
        state.activeAlbum = state.albums.length === 1 ? state.albums[0].albumTitle : "all";
      }

      document.title = `${state.profile.fullName} - Trang cá nhân | Pdun.Foto`;
      render();
      if (state.lightboxIndex >= 0) renderLightbox();
      if (state.permissions?.isOwner && getToken()) {
        loadClientWeatherOverview();
      }
    } catch (err) {
      main.innerHTML = `
        <div class="cp-empty-state">
          <strong>Không thể tải trang cá nhân</strong>
          <span>${escapeHtml(err.message)}</span>
        </div>
      `;
    }
  }

  function render() {
    const main = document.getElementById("clientProfileMain");
    const p = state.profile;
    const perm = state.permissions;

    let basePhotos = state.activeAlbum === "all"
      ? state.photos
      : state.photos.filter((item) => item.albumTitle === state.activeAlbum);

    if (state.activeFilter === "favorites") {
      basePhotos = basePhotos.filter((item) => item.isFavorite);
    } else if (state.activeFilter === "noted") {
      basePhotos = basePhotos.filter((item) => Boolean(item.editNote && item.editNote.trim()));
    }
    state.filteredPhotos = basePhotos;

    const publicCount = state.photos.filter((x) => x.visibility === "public").length;
    const totalFavs = state.photos.filter((x) => x.isFavorite).length;

    const activeAlbumName = state.activeAlbum !== "all"
      ? state.activeAlbum
      : (state.albums.length === 1 ? state.albums[0].albumTitle : null);
    const activeAlbumStats = activeAlbumName ? getAlbumStats(activeAlbumName) : null;

    const currentAlbumBasePhotos = state.activeAlbum === "all"
      ? state.photos
      : state.photos.filter((item) => item.albumTitle === state.activeAlbum);
    const currentTabFavCount = currentAlbumBasePhotos.filter((i) => i.isFavorite).length;
    const currentTabNotedCount = currentAlbumBasePhotos.filter((i) => Boolean(i.editNote && i.editNote.trim())).length;

    main.innerHTML = `
      <!-- Hero Profile Card -->
      <section class="cp-hero-card">
        <div class="cp-cover-banner"></div>
        <div class="cp-profile-row">
          <div class="cp-identity">
            <div class="cp-avatar">${escapeHtml(getInitial(p.fullName))}</div>
            <div class="cp-identity-text">
              <h1>${escapeHtml(p.fullName)}</h1>
              <div class="cp-identity-meta">
                <span class="cp-role-pill">Khách hàng Pdun.Foto</span>
                ${p.createdAt ? `<span>Tham gia từ ${escapeHtml(formatDate(p.createdAt))}</span>` : ""}
                ${p.email ? `<span>· ${escapeHtml(p.email)}</span>` : ""}
              </div>
            </div>
          </div>
          <div class="cp-hero-actions">
            ${perm.isRelatedPhotographer ? `
              <a href="/pages/photographer-client-gallery.html?clientId=${p.userId}" class="cp-btn-primary">
                📤 Đẩy ảnh mới cho khách này
              </a>
            ` : ""}
            ${perm.isOwner ? `
              <button id="cpCopyShareLinkBtn" type="button" class="cp-btn-outline">🔗 Sao chép link trang cá nhân</button>
              <a href="/pages/my-bookings.html" class="cp-btn-primary">📅 Quản lý lịch chụp</a>
            ` : ""}
          </div>
        </div>
        <div class="cp-stats-bar">
          <span>📁 <strong>${state.albums.length}</strong> Album ảnh</span>
          <span>🖼️ <strong>${state.photos.length}</strong> Khoảnh khắc được lưu giữ</span>
          ${perm.isOwner ? `<span>❤️ <strong>${totalFavs}</strong> ảnh yêu thích đã chọn sửa</span>` : ""}
          ${perm.isOwner ? `<span>🌍 <strong>${publicCount}</strong> ảnh đang hiển thị công khai</span>` : ""}
        </div>
      </section>

      ${perm.isOwner ? `<section id="cpWeatherOverview" style="margin-bottom:24px;" aria-live="polite"></section>` : ""}

      <!-- Khu vực Album & Thư viện ảnh -->
      <section>
        <div class="cp-section-head">
          <h2>🖼️ Bộ sưu tập ảnh kỷ niệm</h2>
          <span style="font-size: 13px; color: #64748b;">
            ${perm.isOwner
              ? `Bấm vào ảnh để tích chọn tối đa ${state.maxFavoritesPerAlbum} ảnh yêu thích mỗi album & viết ghi chú sửa cho thợ`
              : (perm.isRelatedPhotographer
                ? "Xem các ảnh bạn đã đẩy lên cùng lựa chọn & ghi chú sửa từ khách hàng"
                : "Những khoảnh khắc công khai từ các buổi chụp")}
          </span>
        </div>

        ${state.albums.length ? `
          <div class="cp-album-tabs">
            ${state.albums.length > 1 ? `
              <button type="button" class="cp-album-tab ${state.activeAlbum === "all" ? "active" : ""}" data-cp-album="all">
                Tất cả (${state.photos.length})
              </button>
            ` : ""}
            ${state.albums.map((alb) => `
              <button type="button" class="cp-album-tab ${state.activeAlbum === alb.albumTitle ? "active" : ""}" data-cp-album="${escapeHtml(alb.albumTitle)}">
                📁 ${escapeHtml(alb.albumTitle)} (${alb.photoCount})${perm.isOwner && alb.favoriteCount > 0 ? ` · ❤️ ${alb.favoriteCount}/${alb.maxFavorites}` : ""}
              </button>
            `).join("")}
          </div>
        ` : ""}

        ${(perm.isOwner || perm.isRelatedPhotographer) && state.photos.length ? `
          <div class="cp-selection-bar">
            <div class="cp-selection-progress-group">
              ${activeAlbumStats ? `
                <div class="cp-selection-progress-head">
                  <span>❤️ Album <strong>"${escapeHtml(activeAlbumName)}"</strong>: Tích chọn ảnh sửa</span>
                  <span class="cp-selection-count-badge">${activeAlbumStats.favCount} / ${activeAlbumStats.maxFavorites} ảnh</span>
                </div>
                <div class="cp-progress-track">
                  <div class="cp-progress-fill" style="width: ${Math.min(100, Math.round((activeAlbumStats.favCount / activeAlbumStats.maxFavorites) * 100))}%;"></div>
                </div>
              ` : `
                <div class="cp-selection-progress-head">
                  <span>❤️ Chọn một Album cụ thể ở trên để chốt danh sách tối đa ${state.maxFavoritesPerAlbum} ảnh gửi thợ sửa</span>
                </div>
              `}
              <div class="cp-filter-pills" style="margin-top:4px;">
                <button type="button" class="cp-filter-pill ${state.activeFilter === "all" ? "active" : ""}" data-cp-filter="all">Tất cả (${currentAlbumBasePhotos.length})</button>
                <button type="button" class="cp-filter-pill ${state.activeFilter === "favorites" ? "active" : ""}" data-cp-filter="favorites">Đã chọn ❤️ (${currentTabFavCount})</button>
                <button type="button" class="cp-filter-pill ${state.activeFilter === "noted" ? "active" : ""}" data-cp-filter="noted">Có ghi chú sửa 💬 (${currentTabNotedCount})</button>
              </div>
            </div>

            <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
              ${activeAlbumName ? `
                <button type="button" class="cp-btn-showcase-share" data-open-showcase="${escapeHtml(activeAlbumName)}" title="Tạo link tạp chí & mã QR để chia sẻ cho bạn bè">
                  📱 Chia sẻ Album & Mã QR
                </button>
              ` : ""}
              ${perm.isOwner && activeAlbumStats ? (
                activeAlbumStats.isSubmitted
                  ? `<span class="cp-submitted-badge">🔒 Đã gửi ${activeAlbumStats.favCount} ảnh cho thợ ảnh chỉnh sửa</span>`
                  : `<button type="button" id="cpSubmitAlbumBtn" class="cp-btn-primary" data-submit-album="${escapeHtml(activeAlbumName)}" ${activeAlbumStats.favCount === 0 ? "disabled" : ""}>
                      ✅ Gửi ${activeAlbumStats.favCount} ảnh đã chọn cho thợ sửa
                    </button>`
              ) : ""}
            </div>
          </div>
        ` : ""}

        ${state.filteredPhotos.length ? `
          <div class="cp-gallery-grid">
            ${state.filteredPhotos.map((photo, idx) => {
              const canEditSelection = perm.isOwner && photo.selectionStatus !== "submitted";
              const showFavBadge = perm.isOwner || (perm.isRelatedPhotographer && Number(photo.photographerId) === Number(perm.viewerPhotographerId));
              const hasNote = Boolean(photo.editNote && photo.editNote.trim());
              return `
                <article class="cp-photo-card ${photo.isFavorite ? "is-favorite" : ""}">
                  <div class="cp-photo-thumb" data-cp-open-lb="${idx}">
                    <img src="${escapeHtml(photo.photoUrl)}" alt="${escapeHtml(photo.albumTitle)}" loading="lazy" />
                    ${showFavBadge ? `
                      <span class="cp-vis-pill ${photo.visibility === "public" ? "public" : ""}">
                        ${photo.visibility === "public" ? "🌍 Công khai" : "🔒 Riêng tư"}
                      </span>
                      <button
                        type="button"
                        class="cp-fav-btn ${photo.isFavorite ? "active" : ""}"
                        data-cp-toggle-fav="${photo.photoId}"
                        ${!canEditSelection ? "disabled" : ""}
                        title="${canEditSelection ? (photo.isFavorite ? "Bỏ tích chọn yêu thích" : "Tích chọn ảnh yêu thích (tối đa 10 ảnh/album)") : (photo.isFavorite ? "Ảnh đã chọn sửa" : "Chưa được chọn")}"
                      >
                        ${photo.isFavorite ? "❤️" : "🤍"}
                      </button>
                    ` : ""}
                  </div>
                  <div class="cp-photo-meta">
                    <div class="cp-photo-album-label">📁 ${escapeHtml(photo.albumTitle)}</div>
                    ${photo.caption ? `<p class="cp-photo-caption">${escapeHtml(photo.caption)}</p>` : ""}
                    ${showFavBadge && hasNote ? `
                      <div class="cp-photo-edit-note">
                        <strong>💬 Ghi chú sửa:</strong> ${escapeHtml(photo.editNote)}
                      </div>
                    ` : ""}
                    <div class="cp-photo-credit">📷 Chụp bởi <strong>${escapeHtml(photo.photographerName)}</strong> · ${escapeHtml(formatDate(photo.createdAt))}</div>
                    ${perm.isOwner ? `
                      <div class="cp-photo-controls">
                        <button type="button" class="cp-mini-btn note-btn" data-cp-open-lb="${idx}">
                          ${hasNote ? "✏️ Sửa ghi chú" : (photo.selectionStatus === "submitted" ? "👁️ Xem ảnh" : "+ Ghi chú sửa")}
                        </button>
                        <button type="button" class="cp-mini-btn" data-cp-toggle-vis="${photo.photoId}" data-next-vis="${photo.visibility === "public" ? "private" : "public"}">
                          ${photo.visibility === "public" ? "Ẩn riêng tư" : "Công khai"}
                        </button>
                        <a href="${escapeHtml(photo.photoUrl)}" download class="cp-mini-btn">⬇️ Tải</a>
                        <button type="button" class="cp-mini-btn danger" data-cp-delete="${photo.photoId}" title="Xóa ảnh">🗑️</button>
                      </div>
                    ` : `
                      <div class="cp-photo-controls">
                        <button type="button" class="cp-mini-btn" data-cp-open-lb="${idx}">🔍 Phóng to</button>
                        <a href="${escapeHtml(photo.photoUrl)}" download class="cp-mini-btn">⬇️ Tải ảnh</a>
                      </div>
                    `}
                  </div>
                </article>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="cp-empty-state">
            <strong>Chưa có ảnh nào khớp với bộ lọc này</strong>
            <span>${perm.isOwner
              ? (state.photos.length ? "Thử chuyển về bộ lọc 'Tất cả' để xem lại toàn bộ ảnh trong album." : "Sau khi hoàn tất buổi chụp, nhiếp ảnh gia sẽ đẩy những bức ảnh đẹp nhất vào trang cá nhân của bạn tại đây!")
              : "Khách hàng hiện chưa công khai bức ảnh nào trên trang cá nhân."}</span>
          </div>
        `}
      </section>
    `;

    if (perm.isOwner && state.weatherAlertsData && window.WeatherReschedule) {
      window.WeatherReschedule.renderOverviewCard(
        document.getElementById("cpWeatherOverview"),
        { alertsData: state.weatherAlertsData, bookings: state.myBookings },
      );
    }
  }

  async function loadClientWeatherOverview() {
    if (!window.WeatherReschedule || !state.permissions?.isOwner) return;
    try {
      const [alertsData, bookingsRes] = await Promise.all([
        window.WeatherReschedule.loadAlerts("client"),
        api("/api/bookings/mine").catch(() => ({ data: [] })),
      ]);
      state.weatherAlertsData = alertsData;
      state.myBookings = bookingsRes?.data || [];
      window.WeatherReschedule.renderOverviewCard(
        document.getElementById("cpWeatherOverview"),
        { alertsData, bookings: state.myBookings },
      );
    } catch {
      // Ignore silent background load issues
    }
  }

  async function toggleFavoritePhoto(photoId) {
    const target = state.photos.find((p) => Number(p.photoId) === Number(photoId));
    if (!target || !state.permissions.isOwner) return;
    if (target.selectionStatus === "submitted") {
      return alert("Album này đã gửi danh sách cho thợ ảnh. Liên hệ nhiếp ảnh gia để mở khóa nếu cần chọn lại.");
    }

    const nextFav = !target.isFavorite;
    if (nextFav) {
      const albStats = getAlbumStats(target.albumTitle);
      if (albStats.favCount >= albStats.maxFavorites) {
        return alert(`Bạn chỉ được tích chọn tối đa ${albStats.maxFavorites} ảnh yêu thích trong album "${target.albumTitle}"! Hãy bỏ chọn một ảnh khác trước khi thêm.`);
      }
    }

    try {
      const payload = { isFavorite: nextFav };
      const lb = document.getElementById("cpLightbox");
      const noteInput = document.getElementById("cpLbNoteInput");
      const currentLbPhoto = state.filteredPhotos[state.lightboxIndex];
      if (lb && !lb.hidden && noteInput && currentLbPhoto && Number(currentLbPhoto.photoId) === Number(photoId)) {
        const draftNote = noteInput.value.trim();
        if (draftNote !== (target.editNote || "").trim()) {
          payload.editNote = draftNote;
        }
      }
      await api(`/api/client-gallery/photos/${photoId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      await loadClientProfile();
    } catch (err) {
      alert(err.message);
    }
  }

  function openLightbox(idx) {
    if (idx < 0 || idx >= state.filteredPhotos.length) return;
    state.lightboxIndex = idx;
    const lb = document.getElementById("cpLightbox");
    lb.hidden = false;
    lb.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    renderLightbox();
  }

  function closeLightbox() {
    state.lightboxIndex = -1;
    const lb = document.getElementById("cpLightbox");
    lb.hidden = true;
    lb.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function renderLightbox() {
    const photo = state.filteredPhotos[state.lightboxIndex];
    if (!photo) return closeLightbox();

    const perm = state.permissions;
    const isOwner = Boolean(perm.isOwner);
    const isPhotogUploader = Boolean(perm.isRelatedPhotographer && Number(photo.photographerId) === Number(perm.viewerPhotographerId));
    const isSubmitted = photo.selectionStatus === "submitted";
    const albStats = getAlbumStats(photo.albumTitle);

    document.getElementById("cpLbCounter").textContent = `${state.lightboxIndex + 1} / ${state.filteredPhotos.length}`;
    document.getElementById("cpLbImg").src = photo.photoUrl;
    document.getElementById("cpLbDownload").href = photo.photoUrl;
    document.getElementById("cpLbAlbumTitle").textContent = `📁 ${photo.albumTitle}`;
    document.getElementById("cpLbFileName").textContent = photo.fileName || `IMG_${photo.photoId}`;
    document.getElementById("cpLbCredit").textContent = `📷 Chụp bởi ${photo.photographerName} · ${formatDate(photo.createdAt)}`;

    const quotaPill = document.getElementById("cpLbQuotaPill");
    const quotaVal = document.getElementById("cpLbQuotaValue");
    const favBtn = document.getElementById("cpLbFavBtn");
    const favIcon = document.getElementById("cpLbFavIcon");
    const favText = document.getElementById("cpLbFavText");
    const noteEditor = document.getElementById("cpLbNoteEditor");
    const noteInput = document.getElementById("cpLbNoteInput");
    const noteStatus = document.getElementById("cpLbNoteStatus");
    const readonlyNote = document.getElementById("cpLbReadonlyNote");
    const readonlyNoteText = document.getElementById("cpLbReadonlyNoteText");
    const captionBox = document.getElementById("cpLbCaptionBox");

    if (isOwner || isPhotogUploader) {
      quotaPill.hidden = false;
      quotaVal.textContent = `${albStats.favCount} / ${albStats.maxFavorites} ảnh`;
      favBtn.hidden = false;
      favBtn.classList.toggle("active", photo.isFavorite);
      favBtn.disabled = !isOwner || isSubmitted;
      favIcon.textContent = photo.isFavorite ? "❤️" : "🤍";
      if (!isOwner) {
        favText.textContent = photo.isFavorite ? "Khách đã tích chọn ảnh này để sửa" : "Khách chưa tích chọn ảnh này";
      } else if (isSubmitted) {
        favText.textContent = photo.isFavorite ? "Đã chốt trong danh sách sửa" : "Album đã khóa chọn";
      } else {
        favText.textContent = photo.isFavorite
          ? "Đã tích chọn yêu thích (Bấm để bỏ)"
          : `Tích chọn ảnh yêu thích (còn ${Math.max(0, albStats.maxFavorites - albStats.favCount)}/${albStats.maxFavorites})`;
      }
    } else {
      quotaPill.hidden = true;
      favBtn.hidden = true;
    }

    if (isOwner && !isSubmitted) {
      noteEditor.hidden = false;
      readonlyNote.hidden = true;
      noteInput.value = photo.editNote || "";
      noteStatus.hidden = true;
    } else if (isOwner || isPhotogUploader) {
      noteEditor.hidden = true;
      readonlyNote.hidden = false;
      readonlyNoteText.textContent = photo.editNote && photo.editNote.trim()
        ? photo.editNote
        : "Không có ghi chú chỉnh sửa nào cho bức ảnh này.";
    } else {
      noteEditor.hidden = true;
      readonlyNote.hidden = true;
    }

    if (photo.caption) {
      captionBox.hidden = false;
      captionBox.innerHTML = `<strong>Lời nhắn từ thợ ảnh:</strong> ${escapeHtml(photo.caption)}`;
    } else {
      captionBox.hidden = true;
    }
  }

  // Event delegation on Main
  document.getElementById("clientProfileMain").addEventListener("click", async (e) => {
    const shareBtn = e.target.closest("#cpCopyShareLinkBtn");
    if (shareBtn && state.profile) {
      const shareUrl = `${window.location.origin}/pages/client-profile.html?id=${state.profile.userId}`;
      navigator.clipboard?.writeText(shareUrl)
        .then(() => alert(`Đã sao chép link trang cá nhân:\n${shareUrl}\n\n(Lưu ý: Chỉ những ảnh đặt ở chế độ Công khai mới hiển thị với người khác)`))
        .catch(() => prompt("Link trang cá nhân của bạn:", shareUrl));
      return;
    }

    const albumBtn = e.target.closest("[data-cp-album]");
    if (albumBtn) {
      state.activeAlbum = albumBtn.dataset.cpAlbum;
      render();
      return;
    }

    const filterBtn = e.target.closest("[data-cp-filter]");
    if (filterBtn) {
      state.activeFilter = filterBtn.dataset.cpFilter;
      render();
      return;
    }

    const showcaseBtn = e.target.closest("[data-open-showcase]");
    if (showcaseBtn) {
      const albumTitle = showcaseBtn.dataset.openShowcase;
      await openShowcaseModal(albumTitle);
      return;
    }

    const favBtn = e.target.closest("[data-cp-toggle-fav]");
    if (favBtn) {
      e.stopPropagation();
      await toggleFavoritePhoto(Number(favBtn.dataset.cpToggleFav));
      return;
    }

    const submitAlbumBtn = e.target.closest("#cpSubmitAlbumBtn");
    if (submitAlbumBtn && state.profile) {
      const albumTitle = submitAlbumBtn.dataset.submitAlbum;
      const albStats = getAlbumStats(albumTitle);
      if (albStats.favCount === 0) return alert("Vui lòng tích chọn ít nhất 1 ảnh yêu thích!");
      if (!confirm(`Bạn xác nhận gửi ${albStats.favCount} ảnh yêu thích cùng các ghi chú chỉnh sửa trong album "${albumTitle}" cho thợ ảnh?\n\nSau khi gửi, danh sách sẽ được khóa để thợ tiến hành hậu kỳ.`)) {
        return;
      }
      submitAlbumBtn.disabled = true;
      submitAlbumBtn.textContent = "Đang gửi...";
      try {
        const res = await api(`/api/client-gallery/clients/${state.profile.userId}/albums/submit`, {
          method: "POST",
          body: JSON.stringify({ albumTitle }),
        });
        alert(res.message || "Đã gửi danh sách ảnh yêu thích cho thợ sửa!");
        await loadClientProfile();
      } catch (err) {
        alert(err.message);
        submitAlbumBtn.disabled = false;
        render();
      }
      return;
    }

    const lbTrigger = e.target.closest("[data-cp-open-lb]");
    if (lbTrigger) {
      openLightbox(Number(lbTrigger.dataset.cpOpenLb));
      return;
    }

    const visBtn = e.target.closest("[data-cp-toggle-vis]");
    if (visBtn) {
      const photoId = Number(visBtn.dataset.cpToggleVis);
      const nextVis = visBtn.dataset.nextVis;
      try {
        await api(`/api/client-gallery/photos/${photoId}`, {
          method: "PATCH",
          body: JSON.stringify({ visibility: nextVis }),
        });
        await loadClientProfile();
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    const delBtn = e.target.closest("[data-cp-delete]");
    if (delBtn) {
      const photoId = Number(delBtn.dataset.cpDelete);
      if (!confirm("Bạn chắc chắn muốn xóa bức ảnh này khỏi trang cá nhân của mình?")) return;
      try {
        await api(`/api/client-gallery/photos/${photoId}`, { method: "DELETE" });
        await loadClientProfile();
      } catch (err) {
        alert(err.message);
      }
    }
  });

  // Lightbox controls
  document.getElementById("cpLbFavBtn").addEventListener("click", async () => {
    const photo = state.filteredPhotos[state.lightboxIndex];
    if (photo) await toggleFavoritePhoto(photo.photoId);
  });

  document.getElementById("cpLbSaveNoteBtn").addEventListener("click", async () => {
    const photo = state.filteredPhotos[state.lightboxIndex];
    if (!photo) return;
    const note = document.getElementById("cpLbNoteInput").value.trim();
    const saveBtn = document.getElementById("cpLbSaveNoteBtn");
    const statusEl = document.getElementById("cpLbNoteStatus");
    saveBtn.disabled = true;
    saveBtn.textContent = "Đang lưu...";
    try {
      await api(`/api/client-gallery/photos/${photo.photoId}`, {
        method: "PATCH",
        body: JSON.stringify({ editNote: note }),
      });
      await loadClientProfile();
      if (statusEl) {
        const latestPhoto = state.photos.find((item) => Number(item.photoId) === Number(photo.photoId));
        statusEl.textContent = latestPhoto?.isFavorite
          ? "✓ Đã lưu ghi chú chỉnh sửa cho thợ ảnh!"
          : "✓ Đã lưu ghi chú! Bấm ❤️ Tích chọn nếu muốn đưa ảnh vào danh sách chốt gửi thợ.";
        statusEl.hidden = false;
      }
    } catch (err) {
      alert(err.message);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "💾 Lưu ghi chú chỉnh sửa";
    }
  });

  document.getElementById("cpLbClose").addEventListener("click", closeLightbox);
  document.getElementById("cpLbPrev").addEventListener("click", () => {
    if (!state.filteredPhotos.length) return;
    state.lightboxIndex = (state.lightboxIndex - 1 + state.filteredPhotos.length) % state.filteredPhotos.length;
    renderLightbox();
  });
  document.getElementById("cpLbNext").addEventListener("click", () => {
    if (!state.filteredPhotos.length) return;
    state.lightboxIndex = (state.lightboxIndex + 1) % state.filteredPhotos.length;
    renderLightbox();
  });
  document.addEventListener("keydown", (e) => {
    const lb = document.getElementById("cpLightbox");
    if (!lb || lb.hidden) return;
    if (e.key === "Escape") closeLightbox();
    else if (e.key === "ArrowLeft" && document.activeElement?.tagName !== "TEXTAREA") {
      document.getElementById("cpLbPrev").click();
    } else if (e.key === "ArrowRight" && document.activeElement?.tagName !== "TEXTAREA") {
      document.getElementById("cpLbNext").click();
    }
  });

  if (typeof window.io === "function") {
    const socket = window.io({ auth: { token: localStorage.getItem("token") || "" } });
    socket.on("connect", () => {
      const uid = localStorage.getItem("userId");
      if (uid) socket.emit("join_user", Number(uid));
      const pid = localStorage.getItem("photographerId");
      if (pid) socket.emit("join_photographer", Number(pid));
    });
    socket.on("client_gallery_updated", () => {
      loadClientProfile();
    });
    socket.on("reschedule_updated", () => {
      loadClientWeatherOverview();
    });
  }

  window.addEventListener("reschedule_changed", () => {
    loadClientWeatherOverview();
  });

  // Quản lý Modal Chia Sẻ Album & Mã QR (Showcase Modal)
  let activeShowcaseToken = null;

  async function openShowcaseModal(albumTitle) {
    const modal = document.getElementById("cpShowcaseModal");
    if (!modal) return;
    try {
      const res = await api("/api/showcase/create-or-get", {
        method: "POST",
        body: JSON.stringify({
          albumTitle,
          clientId: state.profile?.userId,
        }),
      });

      if (!res.success) {
        alert(res.message || "Không thể tạo liên kết chia sẻ.");
        return;
      }

      const d = res.data;
      activeShowcaseToken = d.shareToken;

      document.getElementById("cpScModalAlbumTitle").textContent = `📁 ${d.albumTitle}`;
      document.getElementById("cpScQrImg").src = d.qrDataUrl;
      document.getElementById("cpScLinkInput").value = d.shortUrl;
      document.getElementById("cpScPinInput").value = d.pinCode || "";
      document.getElementById("cpScPinStatus").style.display = "none";
      document.getElementById("cpScOpenWebBtn").href = d.shortUrl;

      modal.hidden = false;
    } catch (err) {
      alert(err.message || "Lỗi tạo liên kết chia sẻ.");
    }
  }

  function closeShowcaseModal() {
    const modal = document.getElementById("cpShowcaseModal");
    if (modal) modal.hidden = true;
  }

  async function saveShowcasePin() {
    if (!activeShowcaseToken) return;
    const pinInput = document.getElementById("cpScPinInput");
    const statusSpan = document.getElementById("cpScPinStatus");
    const saveBtn = document.getElementById("cpScSavePinBtn");

    const pinCode = pinInput ? pinInput.value.trim() : "";
    saveBtn.disabled = true;
    saveBtn.textContent = "Đang lưu...";

    try {
      await api(`/api/showcase/${activeShowcaseToken}/settings`, {
        method: "PATCH",
        body: JSON.stringify({ pinCode }),
      });
      if (statusSpan) {
        statusSpan.textContent = pinCode ? `✓ Đã cài mã PIN: ${pinCode}` : "✓ Đã mở khóa tự do (không cần PIN)";
        statusSpan.style.display = "block";
      }
    } catch (err) {
      alert(err.message || "Lỗi lưu mã PIN.");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Lưu mã PIN";
    }
  }

  function copyShowcaseLink() {
    const linkInput = document.getElementById("cpScLinkInput");
    if (!linkInput || !linkInput.value) return;
    navigator.clipboard.writeText(linkInput.value).then(() => {
      alert("Đã sao chép liên kết Album! Bạn có thể dán vào Zalo, Messenger để chia sẻ.");
    }).catch(() => {
      prompt("Sao chép liên kết:", linkInput.value);
    });
  }

  function downloadShowcaseQr() {
    if (!activeShowcaseToken) return;
    const a = document.createElement("a");
    a.href = `/api/showcase/${activeShowcaseToken}/qr?download=true`;
    a.download = `QRCode_${activeShowcaseToken}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  document.getElementById("cpScModalClose")?.addEventListener("click", closeShowcaseModal);
  document.getElementById("cpScSavePinBtn")?.addEventListener("click", saveShowcasePin);
  document.getElementById("cpScCopyLinkBtn")?.addEventListener("click", copyShowcaseLink);
  document.getElementById("cpScDownloadQrBtn")?.addEventListener("click", downloadShowcaseQr);

  loadClientProfile();
})();
