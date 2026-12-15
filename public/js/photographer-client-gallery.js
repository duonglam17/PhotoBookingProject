/**
 * Pdun.Foto - Trang Thợ ảnh đẩy ảnh lên trang cá nhân từng Khách hàng
 */
(() => {
  const token = localStorage.getItem("token") || "";
  const userRole = localStorage.getItem("userRole") || "";

  if (!token || !["photographer", "admin"].includes(userRole)) {
    alert("Trang này chỉ dành cho tài khoản nhiếp ảnh gia!");
    window.location.replace(token ? "/pages/my-bookings.html" : "/pages/auth.html");
    return;
  }

  const state = {
    clients: [],
    selectedClientId: null,
    clientGallery: null,
    pendingFiles: [], // [{ file, previewUrl }]
    activeAlbumFilter: "all",
    activeSelectionFilter: "all", // 'all' | 'favorites' | 'noted'
  };

  function escapeHtml(val) {
    return String(val ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body && !(options.body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/pages/auth.html";
      throw new Error("Phiên đăng nhập đã hết hạn.");
    }
    if (!res.ok || data.success === false) {
      throw new Error(data.message || data.error || "Thao tác thất bại.");
    }
    return data;
  }

  function getInitial(name) {
    const clean = String(name || "K").trim();
    return clean ? clean.charAt(0).toUpperCase() : "K";
  }

  async function loadClients(search = "") {
    const container = document.getElementById("clientListContainer");
    try {
      const qs = search ? `?search=${encodeURIComponent(search)}` : "";
      const res = await api(`/api/client-gallery/photographer/clients${qs}`);
      state.clients = res.data || [];
      document.getElementById("clientTotalCount").textContent = String(state.clients.length);
      renderClientList();

      // Auto select client from URL or client with pending edit request or first client
      const urlParams = new URLSearchParams(window.location.search);
      const paramClientId = Number(urlParams.get("clientId"));
      const paramAlbum = urlParams.get("album");
      const paramFilter = urlParams.get("filter");
      if (paramClientId && state.clients.some((c) => c.userId === paramClientId)) {
        if (state.selectedClientId !== paramClientId) {
          await selectClient(paramClientId, {
            albumFilter: paramAlbum || "all",
            selectionFilter: ["all", "favorites", "noted"].includes(paramFilter) ? paramFilter : null,
          });
        }
      } else if (!state.selectedClientId && state.clients.length > 0) {
        const preferred = state.clients.find((c) => c.submittedByMeCount > 0)
          || state.clients.find((c) => c.favoriteByMeCount > 0 || c.notedByMeCount > 0)
          || state.clients[0];
        await selectClient(preferred.userId);
      } else if (state.clients.length === 0) {
        renderEmptyWorkspace();
      }
    } catch (err) {
      container.innerHTML = `<div class="pcg-empty-state" style="border:none;"><strong>Lỗi tải danh sách</strong><span>${escapeHtml(err.message)}</span></div>`;
    }
  }

  function renderClientList() {
    const container = document.getElementById("clientListContainer");
    if (!state.clients.length) {
      container.innerHTML = `
        <div class="pcg-empty-state" style="border:none; padding: 24px 12px;">
          <strong>Chưa tìm thấy khách hàng</strong>
          <span>Chỉ các khách hàng từng đặt lịch với bạn mới xuất hiện tại đây.</span>
        </div>
      `;
      return;
    }

    container.innerHTML = state.clients.map((client) => {
      const isActive = Number(client.userId) === Number(state.selectedClientId);
      return `
        <button type="button" class="pcg-client-item ${isActive ? "active" : ""}" data-select-client="${client.userId}">
          <span class="pcg-client-avatar">${escapeHtml(getInitial(client.fullName))}</span>
          <span class="pcg-client-info">
            <strong>${escapeHtml(client.fullName)}</strong>
            <span>${escapeHtml(client.phone || client.email || "")} · ${client.bookingCount} buổi</span>
          </span>
          <span style="display:flex; flex-direction:column; align-items:flex-end; gap:4px; flex-shrink:0;">
            <span class="pcg-client-badge">${client.uploadedByMeCount} ảnh</span>
            ${client.submittedByMeCount > 0
              ? `<span class="pcg-client-badge" style="background:#ecfdf5; color:#047857;">✅ Đã gửi ${client.submittedByMeCount} sửa</span>`
              : (client.favoriteByMeCount > 0
                ? `<span class="pcg-client-badge" style="background:#fef2f2; color:#dc2626;">❤️ ${client.favoriteByMeCount} đang chọn</span>`
                : (client.notedByMeCount > 0
                  ? `<span class="pcg-client-badge" style="background:#fffbeb; color:#b45309;">💬 ${client.notedByMeCount} ghi chú</span>`
                  : ""))}
          </span>
        </button>
      `;
    }).join("");
  }

  function renderEmptyWorkspace() {
    document.getElementById("workspaceContent").innerHTML = `
      <div class="pcg-card">
        <div class="pcg-empty-state">
          <strong>Bạn chưa có khách hàng đặt lịch nào</strong>
          <span>Khi có khách hàng đặt lịch chụp với bạn, hồ sơ của họ sẽ hiển thị ở cột bên trái để bạn đẩy ảnh lên trang cá nhân cho họ.</span>
        </div>
      </div>
    `;
  }

  async function selectClient(clientId, { albumFilter = "all", selectionFilter = null } = {}) {
    state.selectedClientId = Number(clientId);
    state.activeAlbumFilter = albumFilter || "all";
    if (selectionFilter) {
      state.activeSelectionFilter = selectionFilter;
    } else {
      state.activeSelectionFilter = "all";
    }
    clearPendingFiles();
    renderClientList();

    const url = new URL(window.location.href);
    url.searchParams.set("clientId", String(clientId));
    window.history.replaceState({}, "", url.toString());

    const workspace = document.getElementById("workspaceContent");
    workspace.innerHTML = '<div class="pcg-card"><div class="pcg-empty-state" style="border:none;"><strong>Đang tải không gian ảnh của khách hàng...</strong></div></div>';

    try {
      const res = await api(`/api/client-gallery/clients/${clientId}`);
      state.clientGallery = res.data;
      if (!selectionFilter) {
        const myPid = res.data?.permissions?.viewerPhotographerId;
        const photos = myPid
          ? (res.data?.photos || []).filter((p) => Number(p.photographerId) === Number(myPid))
          : (res.data?.photos || []);
        if (photos.some((p) => p.selectionStatus === "submitted" && p.isFavorite)) {
          state.activeSelectionFilter = "favorites";
        }
      }
      renderWorkspace();
    } catch (err) {
      workspace.innerHTML = `<div class="pcg-card"><div class="pcg-empty-state"><strong>Không thể tải dữ liệu khách hàng</strong><span>${escapeHtml(err.message)}</span></div></div>`;
    }
  }

  function clearPendingFiles() {
    state.pendingFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    state.pendingFiles = [];
  }

  function renderWorkspace() {
    const clientSummary = state.clients.find((c) => Number(c.userId) === Number(state.selectedClientId));
    const gallery = state.clientGallery;
    if (!gallery || !gallery.profile) return renderEmptyWorkspace();

    const profile = gallery.profile;
    const myPhotographerId = gallery.permissions?.viewerPhotographerId;
    const allPhotos = gallery.photos || [];
    const myUploadedPhotos = myPhotographerId
      ? allPhotos.filter((p) => Number(p.photographerId) === Number(myPhotographerId))
      : allPhotos;

    const albumTitles = Array.from(new Set(myUploadedPhotos.map((p) => p.albumTitle).filter(Boolean)));
    const bookingOptions = (clientSummary?.bookings || [])
      .map((b) => `<option value="${b.bookingId}">#${escapeHtml(b.bookingCode)} · ${escapeHtml(b.packageName)} (${String(b.bookingDate || "").slice(0, 10)})</option>`)
      .join("");

    const albumBasePhotos = state.activeAlbumFilter === "all"
      ? myUploadedPhotos
      : myUploadedPhotos.filter((p) => p.albumTitle === state.activeAlbumFilter);

    const favCount = albumBasePhotos.filter((p) => p.isFavorite).length;
    const notedCount = albumBasePhotos.filter((p) => Boolean(p.editNote && p.editNote.trim())).length;
    const submittedAlbums = Array.from(
      new Set(
        myUploadedPhotos
          .filter((p) => p.selectionStatus === "submitted")
          .map((p) => p.albumTitle),
      ),
    );

    let filteredPhotos = albumBasePhotos;
    if (state.activeSelectionFilter === "favorites") {
      filteredPhotos = albumBasePhotos.filter((p) => p.isFavorite);
    } else if (state.activeSelectionFilter === "noted") {
      filteredPhotos = albumBasePhotos.filter((p) => Boolean(p.editNote && p.editNote.trim()));
    }

    const workspace = document.getElementById("workspaceContent");
    workspace.innerHTML = `
      <!-- Banner thông tin khách hàng -->
      <div class="pcg-card pcg-selected-client-banner">
        <div class="pcg-banner-left">
          <div class="pcg-banner-avatar">${escapeHtml(getInitial(profile.fullName))}</div>
          <div class="pcg-banner-meta">
            <h2>${escapeHtml(profile.fullName)}</h2>
            <p>${escapeHtml(profile.email || "")} ${profile.phone ? `· 📞 ${escapeHtml(profile.phone)}` : ""} · Tổng ${allPhotos.length} ảnh trên trang cá nhân</p>
          </div>
        </div>
        <a href="/pages/client-profile.html?id=${profile.userId}" target="_blank" rel="noopener noreferrer" class="pcg-btn-outline">
          🔗 Xem trang cá nhân của khách ↗
        </a>
      </div>

      ${(submittedAlbums.length || favCount > 0 || notedCount > 0) ? `
        <div class="pcg-card" style="border-left:4px solid #ef4444; background:#fffafa;">
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px;">
            <div>
              <h3 style="margin:0; font:800 16px 'Manrope', sans-serif; color:#991b1b;">
                ❤️ Yêu cầu chỉnh sửa ảnh của ${escapeHtml(profile.fullName)}
              </h3>
              <p style="margin:4px 0 0; font-size:13px; color:#7f1d1d;">
                ${submittedAlbums.length
                  ? `Khách đã chốt ${favCount} ảnh yêu thích cần chỉnh sửa (${notedCount} ảnh có ghi chú).`
                  : `Khách đang tích chọn ${favCount} ảnh (${notedCount} ảnh có ghi chú sửa).`}
              </p>
            </div>
            <button type="button" class="pcg-btn-primary" style="padding:8px 14px; font-size:13px;" data-jump-to-requests="${favCount > 0 ? "favorites" : "noted"}">
              🔍 Xem ${favCount || notedCount} ảnh cần sửa bên dưới ↓
            </button>
          </div>
        </div>
      ` : ""}

      <!-- Studio đẩy ảnh mới lên trang cá nhân khách -->
      <div class="pcg-card">
        <h3 style="margin: 0 0 14px; font: 800 17px 'Manrope', sans-serif;">📤 Đẩy ảnh mới lên trang cá nhân của ${escapeHtml(profile.fullName)}</h3>
        <form id="pushGalleryForm">
          <div class="pcg-form-grid">
            <div class="pcg-field">
              <label for="albumTitleInput">Tên Album *</label>
              <input id="albumTitleInput" type="text" list="existingAlbumsDatalist" required maxlength="150" placeholder="VD: Kỷ niệm Đà Lạt 11/2026" value="Bộ ảnh kỷ niệm" />
              <datalist id="existingAlbumsDatalist">
                ${albumTitles.map((t) => `<option value="${escapeHtml(t)}"></option>`).join("")}
              </datalist>
            </div>
            <div class="pcg-field">
              <label for="bookingSelectInput">Gắn với đơn đặt lịch (Tùy chọn)</label>
              <select id="bookingSelectInput">
                <option value="">— Không gắn đơn cụ thể —</option>
                ${bookingOptions}
              </select>
            </div>
            <div class="pcg-field">
              <label for="visibilitySelectInput">Chế độ hiển thị ban đầu</label>
              <select id="visibilitySelectInput">
                <option value="private">🔒 Riêng tư (Chỉ khách hàng này & bạn xem)</option>
                <option value="public">🌍 Công khai (Hiển thị công khai trên trang khách)</option>
              </select>
            </div>
            <div class="pcg-field">
              <label for="captionInput">Lời nhắn / Chú thích cho bộ ảnh (Tùy chọn)</label>
              <input id="captionInput" type="text" maxlength="500" placeholder="VD: Cảm ơn bạn đã tin tưởng ekip Pdun.Foto!" />
            </div>
          </div>

          <label id="pcgDropzone" class="pcg-dropzone" for="pcgFileInput">
            <strong>🖼️ Chọn hoặc kéo thả nhiều ảnh vào đây (tối đa 50 ảnh/lần)</strong>
            <span>Hỗ trợ JPG, PNG, WEBP, GIF — tối đa 25 MB/ảnh</span>
            <input id="pcgFileInput" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" hidden />
          </label>

          <div id="pcgPreviewGrid" class="pcg-preview-grid" hidden></div>

          <div class="pcg-upload-actions">
            <span id="pcgUploadStatus" style="font-size: 13px; color: #64748b; font-weight: 600;">Chưa chọn ảnh nào để đẩy lên.</span>
            <button id="pcgSubmitPushBtn" type="submit" class="pcg-btn-primary" disabled>🚀 Đẩy ảnh lên trang khách hàng</button>
          </div>
        </form>
      </div>

      <!-- Danh sách ảnh đã đẩy cho khách hàng này -->
      <div id="pcgClientPhotosCard" class="pcg-card">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px;">
          <h3 style="margin: 0; font: 800 17px 'Manrope', sans-serif;">🖼️ Ảnh bạn đã đẩy cho ${escapeHtml(profile.fullName)} (${myUploadedPhotos.length})</h3>
          ${favCount > 0 ? `
            <button type="button" id="pcgCopySelectedBtn" class="pcg-btn-outline" style="padding:7px 12px; font-size:12.5px;">
              📋 Copy tên ${favCount} ảnh khách chọn (Lightroom)
            </button>
          ` : ""}
        </div>

        ${submittedAlbums.length ? submittedAlbums.map((albTitle) => {
          const albFavs = myUploadedPhotos.filter((p) => p.albumTitle === albTitle && p.isFavorite).length;
          return `
            <div class="pcg-selection-banner">
              <span>✅ <strong>Khách đã chốt ${albFavs} ảnh yêu thích cần chỉnh sửa</strong> trong Album <strong>"${escapeHtml(albTitle)}"</strong>!</span>
              <button type="button" class="pcg-mini-btn" style="flex:0 0 auto; background:#fff;" data-reopen-album="${escapeHtml(albTitle)}">🔓 Mở khóa cho khách chọn lại</button>
            </div>
          `;
        }).join("") : ""}

        ${albumTitles.length ? `
          <div class="pcg-album-pills">
            <button type="button" class="pcg-album-pill ${state.activeAlbumFilter === "all" ? "active" : ""}" data-album-filter="all">Tất cả Album (${myUploadedPhotos.length})</button>
            ${albumTitles.map((t) => {
              const count = myUploadedPhotos.filter((p) => p.albumTitle === t).length;
              const fCount = myUploadedPhotos.filter((p) => p.albumTitle === t && p.isFavorite).length;
              return `<button type="button" class="pcg-album-pill ${state.activeAlbumFilter === t ? "active" : ""}" data-album-filter="${escapeHtml(t)}">${escapeHtml(t)} (${count})${fCount > 0 ? ` · ❤️ ${fCount}/10` : ""}</button>`;
            }).join("")}
          </div>
        ` : ""}

        ${myUploadedPhotos.length ? `
          <div class="pcg-album-pills" style="margin-top:0;">
            <button type="button" class="pcg-album-pill ${state.activeSelectionFilter === "all" ? "active" : ""}" data-selection-filter="all">Tất cả ảnh (${albumBasePhotos.length})</button>
            <button type="button" class="pcg-album-pill ${state.activeSelectionFilter === "favorites" ? "active" : ""}" data-selection-filter="favorites" style="${state.activeSelectionFilter === "favorites" ? "background:#dc2626; border-color:#dc2626;" : ""}">❤️ Khách đã chọn sửa (${favCount})</button>
            <button type="button" class="pcg-album-pill ${state.activeSelectionFilter === "noted" ? "active" : ""}" data-selection-filter="noted">💬 Có ghi chú sửa (${notedCount})</button>
          </div>
        ` : ""}

        ${filteredPhotos.length ? `
          <div class="pcg-gallery-grid">
            ${filteredPhotos.map((photo) => `
              <article class="pcg-photo-card ${photo.isFavorite ? "is-client-favorite" : ""}">
                <div class="pcg-photo-thumb">
                  <img src="${escapeHtml(photo.photoUrl)}" alt="${escapeHtml(photo.albumTitle)}" loading="lazy" />
                  <span class="pcg-vis-badge ${photo.visibility === "public" ? "public" : ""}">
                    ${photo.visibility === "public" ? "🌍 Công khai" : "🔒 Riêng tư"}
                  </span>
                  ${photo.isFavorite ? `<span class="pcg-fav-tag">❤️ Khách chọn sửa</span>` : ""}
                </div>
                <div class="pcg-photo-body">
                  <div class="pcg-photo-album">📁 ${escapeHtml(photo.albumTitle)} · <span style="font-family:monospace; color:#475569;">${escapeHtml(photo.fileName || "")}</span></div>
                  ${photo.editNote ? `
                    <div class="pcg-client-edit-note">
                      <strong>💬 Yêu cầu sửa của khách:</strong> ${escapeHtml(photo.editNote)}
                    </div>
                  ` : ""}
                  ${photo.caption ? `<div class="pcg-photo-caption">${escapeHtml(photo.caption)}</div>` : '<div class="pcg-photo-caption" style="color:#94a3b8;">Không có chú thích thợ</div>'}
                  <div class="pcg-photo-actions">
                    <button type="button" class="pcg-mini-btn" data-toggle-visibility="${photo.photoId}" data-next-visibility="${photo.visibility === "public" ? "private" : "public"}">
                      ${photo.visibility === "public" ? "Đặt riêng tư" : "Đặt công khai"}
                    </button>
                    <button type="button" class="pcg-mini-btn danger" data-delete-gallery-photo="${photo.photoId}" title="Xóa ảnh">🗑️</button>
                  </div>
                </div>
              </article>
            `).join("")}
          </div>
        ` : `
          <div class="pcg-empty-state" style="margin-top:14px;">
            <strong>${myUploadedPhotos.length ? "Không có ảnh khớp với bộ lọc" : "Chưa có ảnh nào được đẩy lên"}</strong>
            <span>${myUploadedPhotos.length ? "Thử chuyển về bộ lọc 'Tất cả ảnh' để xem toàn bộ ảnh đã đẩy." : "Hãy chọn ảnh từ máy ở khung phía trên để gửi bộ ảnh đầu tiên vào trang cá nhân của khách hàng này."}</span>
          </div>
        `}
      </div>
    `;

    bindWorkspaceEvents();
    renderPendingPreviews();
  }

  function appendFiles(fileList) {
    const incoming = Array.from(fileList || []).filter((f) => f.type.startsWith("image/"));
    if (!incoming.length) return;
    const remainingSlots = Math.max(0, 50 - state.pendingFiles.length);
    const accepted = incoming.slice(0, remainingSlots);
    accepted.forEach((file) => {
      state.pendingFiles.push({
        file,
        previewUrl: URL.createObjectURL(file),
      });
    });
    if (incoming.length > remainingSlots) {
      alert("Mỗi lần đẩy tối đa 50 ảnh!");
    }
    renderPendingPreviews();
  }

  function renderPendingPreviews() {
    const grid = document.getElementById("pcgPreviewGrid");
    const statusEl = document.getElementById("pcgUploadStatus");
    const submitBtn = document.getElementById("pcgSubmitPushBtn");
    if (!grid || !statusEl || !submitBtn) return;

    if (!state.pendingFiles.length) {
      grid.hidden = true;
      grid.innerHTML = "";
      statusEl.textContent = "Chưa chọn ảnh nào để đẩy lên.";
      submitBtn.disabled = true;
      submitBtn.textContent = "🚀 Đẩy ảnh lên trang khách hàng";
      return;
    }

    grid.hidden = false;
    grid.innerHTML = state.pendingFiles.map((item, idx) => `
      <div class="pcg-preview-item">
        <img src="${item.previewUrl}" alt="${escapeHtml(item.file.name)}" />
        <button type="button" class="pcg-preview-remove" data-remove-pending="${idx}" title="Bỏ ảnh này">&times;</button>
      </div>
    `).join("");

    statusEl.textContent = `Đã sẵn sàng ${state.pendingFiles.length} ảnh để đẩy lên trang cá nhân khách hàng.`;
    submitBtn.disabled = false;
    submitBtn.textContent = `🚀 Đẩy ${state.pendingFiles.length} ảnh lên trang khách hàng`;
  }

  function bindWorkspaceEvents() {
    const fileInput = document.getElementById("pcgFileInput");
    const dropzone = document.getElementById("pcgDropzone");
    const form = document.getElementById("pushGalleryForm");

    fileInput?.addEventListener("change", () => {
      appendFiles(fileInput.files);
      fileInput.value = "";
    });
    dropzone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone?.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
    dropzone?.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      appendFiles(e.dataTransfer?.files);
    });

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.pendingFiles.length || !state.selectedClientId) return;

      const submitBtn = document.getElementById("pcgSubmitPushBtn");
      const statusEl = document.getElementById("pcgUploadStatus");
      const albumTitle = document.getElementById("albumTitleInput").value.trim() || "Bộ ảnh kỷ niệm";
      const bookingId = document.getElementById("bookingSelectInput").value || null;
      const visibility = document.getElementById("visibilitySelectInput").value || "private";
      const caption = document.getElementById("captionInput").value.trim();

      submitBtn.disabled = true;
      submitBtn.textContent = "Đang tải ảnh lên...";
      statusEl.textContent = `Đang tải ${state.pendingFiles.length} ảnh lên máy chủ...`;

      try {
        const fd = new FormData();
        state.pendingFiles.forEach((item) => fd.append("images", item.file));
        const uploadRes = await api("/api/upload/multiple", { method: "POST", body: fd });

        statusEl.textContent = "Đang gắn ảnh vào trang cá nhân của khách hàng...";
        const photosPayload = (uploadRes.files || []).map((f) => ({
          url: f.url,
          caption,
        }));

        const pushRes = await api(`/api/client-gallery/clients/${state.selectedClientId}/photos`, {
          method: "POST",
          body: JSON.stringify({
            albumTitle,
            bookingId: bookingId ? Number(bookingId) : null,
            visibility,
            caption,
            photos: photosPayload,
          }),
        });

        clearPendingFiles();
        alert(pushRes.message || "Đã đẩy ảnh lên trang cá nhân khách hàng thành công!");
        await loadClients(document.getElementById("clientSearchInput")?.value.trim() || "");
        await selectClient(state.selectedClientId);
      } catch (err) {
        alert(err.message || "Không thể đẩy ảnh lên trang khách hàng.");
        submitBtn.disabled = false;
        submitBtn.textContent = `🚀 Đẩy ${state.pendingFiles.length} ảnh lên trang khách hàng`;
      }
    });
  }

  // Event delegations
  document.getElementById("clientListContainer").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-select-client]");
    if (btn) selectClient(Number(btn.dataset.selectClient));
  });

  let searchDebounce = null;
  document.getElementById("clientSearchInput").addEventListener("input", (e) => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      loadClients(e.target.value.trim());
    }, 220);
  });

  document.getElementById("workspaceContent").addEventListener("click", async (e) => {
    const removeIdx = e.target.closest("[data-remove-pending]")?.dataset.removePending;
    if (removeIdx !== undefined) {
      const idx = Number(removeIdx);
      const [removed] = state.pendingFiles.splice(idx, 1);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      renderPendingPreviews();
      return;
    }

    const albumPill = e.target.closest("[data-album-filter]");
    if (albumPill) {
      state.activeAlbumFilter = albumPill.dataset.albumFilter;
      renderWorkspace();
      return;
    }

    const selPill = e.target.closest("[data-selection-filter]");
    if (selPill) {
      state.activeSelectionFilter = selPill.dataset.selectionFilter;
      renderWorkspace();
      return;
    }

    const copySelectedBtn = e.target.closest("#pcgCopySelectedBtn");
    if (copySelectedBtn && state.clientGallery) {
      const photos = state.clientGallery.photos || [];
      const selected = photos.filter((p) => p.isFavorite && (state.activeAlbumFilter === "all" || p.albumTitle === state.activeAlbumFilter));
      if (!selected.length) return alert("Khách chưa tích chọn bức ảnh nào.");
      const namesText = selected.map((p) => p.fileName || p.photoUrl).join(", ");
      navigator.clipboard?.writeText(namesText)
        .then(() => alert(`Đã copy tên ${selected.length} ảnh khách chọn:\n${namesText}`))
        .catch(() => prompt("Copy danh sách tên ảnh:", namesText));
      return;
    }

    const jumpBtn = e.target.closest("[data-jump-to-requests]");
    if (jumpBtn) {
      state.activeSelectionFilter = jumpBtn.dataset.jumpToRequests || "favorites";
      renderWorkspace();
      document.getElementById("pcgClientPhotosCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const reopenBtn = e.target.closest("[data-reopen-album]");
    if (reopenBtn && state.selectedClientId) {
      const albumTitle = reopenBtn.dataset.reopenAlbum;
      if (!confirm(`Mở khóa lại Album "${albumTitle}" để khách hàng có thể thay đổi lựa chọn ảnh?`)) return;
      try {
        await api(`/api/client-gallery/clients/${state.selectedClientId}/albums/reopen`, {
          method: "POST",
          body: JSON.stringify({ albumTitle }),
        });
        await loadClients(document.getElementById("clientSearchInput")?.value.trim() || "");
        await selectClient(state.selectedClientId);
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    const toggleVisBtn = e.target.closest("[data-toggle-visibility]");
    if (toggleVisBtn) {
      const photoId = Number(toggleVisBtn.dataset.toggleVisibility);
      const nextVis = toggleVisBtn.dataset.nextVisibility;
      try {
        await api(`/api/client-gallery/photos/${photoId}`, {
          method: "PATCH",
          body: JSON.stringify({ visibility: nextVis }),
        });
        await selectClient(state.selectedClientId);
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    const deleteBtn = e.target.closest("[data-delete-gallery-photo]");
    if (deleteBtn) {
      const photoId = Number(deleteBtn.dataset.deleteGalleryPhoto);
      if (!confirm("Bạn chắc chắn muốn xóa bức ảnh này khỏi trang cá nhân của khách hàng?")) return;
      try {
        await api(`/api/client-gallery/photos/${photoId}`, { method: "DELETE" });
        await loadClients(document.getElementById("clientSearchInput")?.value.trim() || "");
        await selectClient(state.selectedClientId);
      } catch (err) {
        alert(err.message);
      }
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
    const refreshLive = (payload) => {
      loadClients(document.getElementById("clientSearchInput")?.value.trim() || "");
      if (state.selectedClientId && (!payload?.clientUserId || Number(payload.clientUserId) === Number(state.selectedClientId))) {
        selectClient(state.selectedClientId);
      }
    };
    socket.on("client_gallery_updated", refreshLive);
    socket.on("client_gallery_selection_submitted", refreshLive);
  }

  loadClients();
})();
