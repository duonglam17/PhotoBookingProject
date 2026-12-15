/**
 * Pdun.Foto - Interactive Photo Proofing & Deliverables Module
 * Cho phép thợ upload bộ ảnh demo, khách thả tim chọn ảnh sửa & để lại ghi chú từng tấm,
 * chốt danh sách gửi thợ và bàn giao link ảnh hoàn thiện.
 */
(() => {
  const state = {
    bookingId: null,
    viewerRole: "client",
    booking: null,
    session: null,
    photos: [],
    stats: { totalPhotos: 0, selectedCount: 0, remainingQuota: null },
    filter: "all", // 'all' | 'selected' | 'unselected' | 'noted'
    lightboxIndex: -1,
    filteredPhotos: [],
    initialized: false,
    socketBound: false,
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

  async function apiFetch(url, options = {}) {
    const token = getToken();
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
    if (!res.ok || data.success === false) {
      throw new Error(data.message || data.error || "Thao tác thất bại.");
    }
    return data;
  }

  function notifyHost(detail = {}) {
    window.dispatchEvent(new CustomEvent("proofing_changed", { detail }));
  }

  function ensureDom() {
    if (state.initialized) return;
    state.initialized = true;

    const container = document.createElement("div");
    container.innerHTML = `
      <!-- MODAL PHOTO PROOFING -->
      <div id="proofingModalBackdrop" class="proofing-backdrop" hidden aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="proofingModalTitle">
        <div class="proofing-dialog">
          <header class="proofing-header">
            <div class="proofing-title-group">
              <div class="proofing-title-row">
                <h2 id="proofingModalTitle">📸 Thư viện chọn ảnh chỉnh sửa</h2>
                <span id="proofingBookingPill" class="proofing-booking-pill">#—</span>
                <span id="proofingStatusPill" class="proofing-status-pill is-open">Đang mở chọn ảnh</span>
              </div>
              <p id="proofingSubline" class="proofing-subline">Đang tải thông tin buổi chụp...</p>
            </div>
            <div class="proofing-quota-box">
              <div class="proofing-quota-text">
                <div class="proofing-quota-numbers">
                  <span>Đã chọn sửa</span>
                  <span class="count-highlight" id="proofingQuotaLabel">0 ảnh</span>
                </div>
                <div class="proofing-quota-track">
                  <div id="proofingQuotaFill" class="proofing-quota-fill" style="width: 0%;"></div>
                </div>
              </div>
            </div>
            <button id="proofingCloseBtn" type="button" class="proofing-close-btn" aria-label="Đóng thư viện">&times;</button>
          </header>

          <div class="proofing-body">
            <!-- Bảng điều khiển dành cho Nhiếp ảnh gia -->
            <section id="proofingAdminPanel" class="proofing-admin-panel" hidden>
              <div class="proofing-admin-grid">
                <label id="proofingDropzone" class="proofing-dropzone" for="proofingFilesInput">
                  <strong>📤 Tải ảnh demo lên cho khách chọn</strong>
                  <span>Kéo thả hoặc bấm để chọn tối đa 50 ảnh (JPG, PNG, WEBP)</span>
                  <input id="proofingFilesInput" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" hidden />
                  <div id="proofingUploadProgress" class="proofing-upload-progress" hidden></div>
                </label>

                <div class="proofing-settings-card">
                  <div>
                    <div style="font-size: 12.5px; font-weight: 700; color: #334155; margin-bottom: 6px;">
                      Hạn mức chọn sửa của khách
                    </div>
                    <div class="proofing-settings-row">
                      <input id="proofingMaxSelectInput" type="number" min="0" max="1000" value="0" />
                      <button id="proofingSaveMaxBtn" type="button" class="proofing-btn-secondary">Lưu hạn mức</button>
                    </div>
                    <div style="font-size: 11px; color: #64748b; margin-top: 4px;">0 = không giới hạn số lượng chọn</div>
                  </div>
                  <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                    <button id="proofingCopyNamesBtn" type="button" class="proofing-btn-secondary">📋 Copy tên ảnh đã chọn</button>
                    <button id="proofingOpenDeliverablesBtn" type="button" class="proofing-btn-secondary">🎁 Bàn giao ảnh hoàn thiện</button>
                  </div>
                </div>
              </div>
            </section>

            <!-- Banner trạng thái khi đã chốt -->
            <div id="proofingSubmittedBanner" class="proofing-submitted-banner" hidden>
              <div id="proofingSubmittedText"></div>
              <div class="proofing-banner-actions">
                <button id="proofingBannerCopyBtn" type="button" class="proofing-btn-secondary" hidden>📋 Copy tên ảnh (Lightroom)</button>
                <button id="proofingReopenBtn" type="button" class="proofing-btn-secondary" hidden>🔓 Mở khóa cho khách chọn lại</button>
              </div>
            </div>

            <!-- Bộ lọc ảnh -->
            <div class="proofing-toolbar">
              <div class="proofing-filter-tabs" role="tablist">
                <button type="button" class="proofing-filter-tab active" data-proofing-filter="all">Tất cả (<span id="filterCountAll">0</span>)</button>
                <button type="button" class="proofing-filter-tab" data-proofing-filter="selected">Đã thả tim ❤️ (<span id="filterCountSelected">0</span>)</button>
                <button type="button" class="proofing-filter-tab" data-proofing-filter="unselected">Chưa chọn (<span id="filterCountUnselected">0</span>)</button>
                <button type="button" class="proofing-filter-tab" data-proofing-filter="noted">Có ghi chú 💬 (<span id="filterCountNoted">0</span>)</button>
              </div>
              <div style="font-size: 12px; color: #64748b;">Bấm vào ảnh để phóng to & viết ghi chú chỉnh sửa chi tiết</div>
            </div>

            <!-- Lưới ảnh -->
            <div id="proofingGrid" class="proofing-grid"></div>
          </div>

          <footer class="proofing-footer">
            <div class="proofing-summary-input-wrap" id="proofingSummaryInputWrap">
              <input id="proofingSummaryNoteInput" type="text" class="proofing-summary-input" maxlength="500" placeholder="Lời nhắn chung cho nhiếp ảnh gia (VD: Tone màu nhẹ nhàng, làm mịn da tự nhiên...)" />
            </div>
            <div class="proofing-footer-actions">
              <button id="proofingCloseFooterBtn" type="button" class="proofing-btn-secondary">Đóng</button>
              <button id="proofingSubmitBtn" type="button" class="proofing-btn-primary">✅ Chốt danh sách ảnh sửa</button>
            </div>
          </footer>
        </div>
      </div>

      <!-- LIGHTBOX XEM ẢNH PHÓNG TO & GHI CHÚ -->
      <div id="proofingLightbox" class="proofing-lightbox" hidden aria-hidden="true" role="dialog" aria-modal="true">
        <div class="lightbox-stage">
          <button id="lightboxPrevBtn" type="button" class="lightbox-nav-btn lightbox-prev" aria-label="Ảnh trước">‹</button>
          <img id="lightboxImage" src="" alt="Xem trước ảnh" />
          <button id="lightboxNextBtn" type="button" class="lightbox-nav-btn lightbox-next" aria-label="Ảnh tiếp theo">›</button>
        </div>
        <aside class="lightbox-sidebar">
          <div class="lightbox-sidebar-top">
            <span id="lightboxCounter" class="lightbox-counter">Ảnh 1 / 1</span>
            <button id="lightboxCloseBtn" type="button" class="proofing-close-btn" aria-label="Đóng xem ảnh">&times;</button>
          </div>
          <h3 id="lightboxPhotoName" class="lightbox-photo-name">IMG_001.jpg</h3>

          <button id="lightboxHeartBtn" type="button" class="lightbox-heart-toggle">
            <span id="lightboxHeartIcon">🤍</span>
            <span id="lightboxHeartText">Thả tim chọn ảnh này</span>
          </button>

          <div id="lightboxClientNoteEditor" class="lightbox-note-group">
            <label for="lightboxNoteTextarea">Ghi chú chỉnh sửa riêng cho tấm ảnh này</label>
            <textarea id="lightboxNoteTextarea" maxlength="500" placeholder="VD: Xóa người phía sau bên trái, bóp gọn bắp tay, giữ màu trời xanh..."></textarea>
            <button id="lightboxSaveNoteBtn" type="button" class="proofing-btn-primary" style="width: 100%; margin-top: 8px;">💾 Lưu ghi chú ảnh</button>
          </div>

          <div id="lightboxPhotographerNoteBox" class="lightbox-readonly-note" hidden>
            <strong>💬 Ghi chú yêu cầu của khách:</strong>
            <p id="lightboxPhotographerNoteText" style="margin: 6px 0 0;"></p>
          </div>
        </aside>
      </div>

      <!-- MODAL BÀN GIAO LINK ẢNH HOÀN THIỆN (DELIVERABLES) -->
      <div id="deliverablesModalBackdrop" class="deliverables-backdrop" hidden aria-hidden="true" role="dialog" aria-modal="true">
        <div class="deliverables-dialog">
          <header class="proofing-header" style="padding: 16px 20px;">
            <div class="proofing-title-group">
              <h2 style="margin: 0; font-size: 17px; font-weight: 800; color: #0f172a;">🎁 Bàn giao & Tải ảnh hoàn thiện</h2>
              <p id="deliverablesSubtitle" style="margin: 4px 0 0; font-size: 12.5px; color: #64748b;"></p>
            </div>
            <button id="deliverablesCloseBtn" type="button" class="proofing-close-btn">&times;</button>
          </header>
          <div id="deliverablesBody" class="deliverables-body"></div>
        </div>
      </div>
    `;
    document.body.appendChild(container);
    bindEvents();
    bindSocket();
  }

  function bindSocket() {
    if (state.socketBound || typeof window.io !== "function") return;
    state.socketBound = true;
    const socket = window.io({ auth: { token: localStorage.getItem("token") || "" } });
    socket.on("connect", () => {
      const uid = localStorage.getItem("userId");
      if (uid) socket.emit("join_user", Number(uid));
      const pid = localStorage.getItem("photographerId");
      if (pid) socket.emit("join_photographer", Number(pid));
    });
    const onProofingEvent = (payload) => {
      notifyHost(payload);
      const modal = document.getElementById("proofingModalBackdrop");
      if (modal && !modal.hidden && Number(payload?.bookingId) === Number(state.bookingId)) {
        reloadCurrentProofing();
      }
    };
    socket.on("proofing_updated", onProofingEvent);
    socket.on("proofing_submitted", onProofingEvent);
  }

  function bindEvents() {
    const backdrop = document.getElementById("proofingModalBackdrop");
    document.getElementById("proofingCloseBtn").addEventListener("click", closeProofingModal);
    document.getElementById("proofingCloseFooterBtn").addEventListener("click", closeProofingModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeProofingModal();
    });

    // Filter tabs
    document.querySelectorAll("[data-proofing-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filter = btn.dataset.proofingFilter;
        document.querySelectorAll("[data-proofing-filter]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderPhotosGrid();
      });
    });

    // Upload files (Photographer)
    const dropzone = document.getElementById("proofingDropzone");
    const filesInput = document.getElementById("proofingFilesInput");
    filesInput.addEventListener("change", () => {
      if (filesInput.files?.length) {
        uploadAndAddDemoPhotos(filesInput.files);
        filesInput.value = "";
      }
    });
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
      if (e.dataTransfer?.files?.length) {
        uploadAndAddDemoPhotos(e.dataTransfer.files);
      }
    });

    // Save maxSelect setting
    document.getElementById("proofingSaveMaxBtn").addEventListener("click", async () => {
      const val = Number(document.getElementById("proofingMaxSelectInput").value);
      try {
        const res = await apiFetch(`/api/bookings/${state.bookingId}/proofing/settings`, {
          method: "PATCH",
          body: JSON.stringify({ maxSelect: val }),
        });
        applyServerData(res.data);
        notifyHost({ bookingId: state.bookingId });
        alert(res.message || "Đã cập nhật hạn mức!");
      } catch (err) {
        alert(err.message);
      }
    });

    // Copy selected photo names for Lightroom
    const copyAction = () => copySelectedLabels();
    document.getElementById("proofingCopyNamesBtn").addEventListener("click", copyAction);
    document.getElementById("proofingBannerCopyBtn").addEventListener("click", copyAction);

    // Shortcut to Deliverables modal
    document.getElementById("proofingOpenDeliverablesBtn").addEventListener("click", () => {
      const bId = state.bookingId;
      const role = state.viewerRole;
      closeProofingModal();
      openDeliverables(bId, role);
    });

    // Reopen session (Photographer)
    document.getElementById("proofingReopenBtn").addEventListener("click", async () => {
      if (!confirm("Bạn muốn mở khóa lại để khách hàng thay đổi lựa chọn ảnh?")) return;
      try {
        const res = await apiFetch(`/api/bookings/${state.bookingId}/proofing/reopen`, { method: "POST" });
        applyServerData(res.data);
        notifyHost({ bookingId: state.bookingId });
      } catch (err) {
        alert(err.message);
      }
    });

    // Submit selection (Client)
    document.getElementById("proofingSubmitBtn").addEventListener("click", async () => {
      const selectedCount = state.stats.selectedCount || 0;
      if (selectedCount === 0) {
        return alert("Vui lòng thả tim chọn ít nhất 1 ảnh trước khi chốt danh sách!");
      }
      if (!confirm(`Bạn xác nhận chốt ${selectedCount} ảnh này để nhiếp ảnh gia tiến hành chỉnh sửa?`)) {
        return;
      }
      const summaryNote = document.getElementById("proofingSummaryNoteInput").value.trim();
      const btn = document.getElementById("proofingSubmitBtn");
      btn.disabled = true;
      btn.textContent = "Đang gửi...";
      try {
        const res = await apiFetch(`/api/bookings/${state.bookingId}/proofing/submit`, {
          method: "POST",
          body: JSON.stringify({ summaryNote }),
        });
        applyServerData(res.data);
        notifyHost({ bookingId: state.bookingId });
        alert(res.message || "Đã chốt danh sách ảnh thành công!");
      } catch (err) {
        alert(err.message);
      } finally {
        btn.disabled = false;
        renderFooter();
      }
    });

    // Grid event delegation (heart toggle, delete, open lightbox)
    document.getElementById("proofingGrid").addEventListener("click", async (e) => {
      const heartBtn = e.target.closest("[data-toggle-proof]");
      if (heartBtn) {
        e.stopPropagation();
        const proofId = Number(heartBtn.dataset.toggleProof);
        await toggleHeart(proofId);
        return;
      }

      const deleteBtn = e.target.closest("[data-delete-proof]");
      if (deleteBtn) {
        e.stopPropagation();
        const proofId = Number(deleteBtn.dataset.deleteProof);
        await deleteDemoPhoto(proofId);
        return;
      }

      const noteBtn = e.target.closest("[data-open-lightbox-index]");
      if (noteBtn) {
        openLightbox(Number(noteBtn.dataset.openLightboxIndex));
        return;
      }

      const thumb = e.target.closest("[data-thumb-index]");
      if (thumb) {
        openLightbox(Number(thumb.dataset.thumbIndex));
      }
    });

    // Lightbox events
    document.getElementById("lightboxCloseBtn").addEventListener("click", closeLightbox);
    document.getElementById("lightboxPrevBtn").addEventListener("click", () => navigateLightbox(-1));
    document.getElementById("lightboxNextBtn").addEventListener("click", () => navigateLightbox(1));
    document.getElementById("lightboxHeartBtn").addEventListener("click", async () => {
      const photo = state.filteredPhotos[state.lightboxIndex];
      if (!photo) return;
      await toggleHeart(photo.proofId);
    });
    document.getElementById("lightboxSaveNoteBtn").addEventListener("click", async () => {
      const photo = state.filteredPhotos[state.lightboxIndex];
      if (!photo) return;
      const note = document.getElementById("lightboxNoteTextarea").value.trim();
      const saveBtn = document.getElementById("lightboxSaveNoteBtn");
      saveBtn.disabled = true;
      saveBtn.textContent = "Đang lưu...";
      try {
        const res = await apiFetch(`/api/bookings/${state.bookingId}/proofing/photos/${photo.proofId}`, {
          method: "PATCH",
          body: JSON.stringify({ clientNote: note }),
        });
        applyServerData(res.data);
        notifyHost({ bookingId: state.bookingId });
        saveBtn.textContent = "✓ Đã lưu ghi chú";
        setTimeout(() => {
          if (saveBtn) saveBtn.textContent = "💾 Lưu ghi chú ảnh";
        }, 1500);
      } catch (err) {
        alert(err.message);
      } finally {
        saveBtn.disabled = false;
      }
    });

    // Keyboard navigation in Lightbox / Modal
    document.addEventListener("keydown", (e) => {
      const lightbox = document.getElementById("proofingLightbox");
      if (lightbox && !lightbox.hidden) {
        if (e.key === "Escape") closeLightbox();
        else if (e.key === "ArrowLeft") navigateLightbox(-1);
        else if (e.key === "ArrowRight") navigateLightbox(1);
        return;
      }
      const modal = document.getElementById("proofingModalBackdrop");
      if (modal && !modal.hidden && e.key === "Escape") {
        closeProofingModal();
      }
      const deliv = document.getElementById("deliverablesModalBackdrop");
      if (deliv && !deliv.hidden && e.key === "Escape") {
        closeDeliverablesModal();
      }
    });

    // Deliverables modal close
    const delivBackdrop = document.getElementById("deliverablesModalBackdrop");
    document.getElementById("deliverablesCloseBtn").addEventListener("click", closeDeliverablesModal);
    delivBackdrop.addEventListener("click", (e) => {
      if (e.target === delivBackdrop) closeDeliverablesModal();
    });
  }

  async function uploadAndAddDemoPhotos(fileList) {
    const progressEl = document.getElementById("proofingUploadProgress");
    const files = Array.from(fileList).slice(0, 50);
    if (!files.length) return;

    progressEl.hidden = false;
    progressEl.textContent = `Đang tải lên ${files.length} ảnh... Vui lòng đợi.`;

    try {
      const formData = new FormData();
      files.forEach((f) => formData.append("images", f));
      const uploadRes = await apiFetch("/api/upload/multiple", {
        method: "POST",
        body: formData,
      });

      progressEl.textContent = "Đang lưu ảnh vào thư viện buổi chụp...";
      const photosPayload = (uploadRes.files || []).map((f) => ({
        url: f.url,
        label: f.originalName || f.filename,
      }));

      const saveRes = await apiFetch(`/api/bookings/${state.bookingId}/proofing/photos`, {
        method: "POST",
        body: JSON.stringify({ photos: photosPayload }),
      });

      applyServerData(saveRes.data);
      notifyHost({ bookingId: state.bookingId });
      progressEl.textContent = `✅ Đã tải lên thành công ${photosPayload.length} ảnh!`;
      setTimeout(() => { progressEl.hidden = true; }, 2500);
    } catch (err) {
      progressEl.hidden = true;
      alert(err.message || "Không thể tải ảnh lên.");
    }
  }

  async function toggleHeart(proofId) {
    if (state.viewerRole !== "client") return;
    if (state.session?.status === "submitted") {
      return alert("Danh sách đã được chốt. Hãy nhắn tin cho thợ nếu cần mở khóa chọn lại.");
    }
    const target = state.photos.find((p) => Number(p.proofId) === Number(proofId));
    if (!target) return;

    try {
      const res = await apiFetch(`/api/bookings/${state.bookingId}/proofing/photos/${proofId}`, {
        method: "PATCH",
        body: JSON.stringify({ isSelected: !target.isSelected }),
      });
      applyServerData(res.data);
      notifyHost({ bookingId: state.bookingId });
    } catch (err) {
      alert(err.message);
    }
  }

  async function deleteDemoPhoto(proofId) {
    if (!confirm("Xóa ảnh demo này khỏi danh sách?")) return;
    try {
      const res = await apiFetch(`/api/bookings/${state.bookingId}/proofing/photos/${proofId}`, {
        method: "DELETE",
      });
      applyServerData(res.data);
      notifyHost({ bookingId: state.bookingId });
    } catch (err) {
      alert(err.message);
    }
  }

  function copySelectedLabels() {
    const selected = state.photos.filter((p) => p.isSelected);
    if (!selected.length) {
      return alert("Khách hàng chưa thả tim chọn bức ảnh nào.");
    }
    const text = selected.map((p) => p.photoLabel || `#${p.proofId}`).join(", ");
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => alert(`Đã copy tên ${selected.length} ảnh vào bộ nhớ tạm:\n${text}`))
        .catch(() => prompt("Copy danh sách tên ảnh dưới đây:", text));
    } else {
      prompt("Copy danh sách tên ảnh dưới đây:", text);
    }
  }

  function applyServerData(data) {
    if (!data) return;
    state.booking = data.booking || state.booking;
    state.session = data.session || state.session;
    state.photos = data.photos || [];
    state.stats = data.stats || { totalPhotos: 0, selectedCount: 0, remainingQuota: null };
    if (data.viewerRole) state.viewerRole = data.viewerRole;
    renderAll();
    if (state.lightboxIndex >= 0) {
      renderLightbox();
    }
  }

  function renderAll() {
    renderHeader();
    renderAdminPanel();
    renderFilterCounts();
    renderPhotosGrid();
    renderFooter();
  }

  function renderHeader() {
    const b = state.booking || {};
    const s = state.session || { status: "open", maxSelect: 0 };
    const selectedCount = state.stats.selectedCount || 0;
    const maxSelect = Number(s.maxSelect) || 0;

    document.getElementById("proofingBookingPill").textContent = b.bookingCode || "#—";
    const statusPill = document.getElementById("proofingStatusPill");
    if (s.status === "submitted") {
      statusPill.textContent = "🔒 Đã chốt danh sách";
      statusPill.className = "proofing-status-pill is-submitted";
    } else {
      statusPill.textContent = "✨ Đang mở chọn ảnh";
      statusPill.className = "proofing-status-pill is-open";
    }

    document.getElementById("proofingSubline").innerHTML = `
      <span>📦 <strong>${escapeHtml(b.packageName || "Gói chụp")}</strong></span>
      <span>· 👤 Khách: <strong>${escapeHtml(b.clientName || "—")}</strong></span>
      <span>· 📷 Thợ: <strong>${escapeHtml(b.photographerName || "—")}</strong></span>
    `;

    const quotaLabel = document.getElementById("proofingQuotaLabel");
    const quotaFill = document.getElementById("proofingQuotaFill");
    if (maxSelect > 0) {
      quotaLabel.textContent = `${selectedCount} / ${maxSelect} ảnh`;
      const pct = Math.min(100, Math.round((selectedCount / maxSelect) * 100));
      quotaFill.style.width = `${pct}%`;
      quotaFill.classList.toggle("is-full", selectedCount >= maxSelect);
    } else {
      quotaLabel.textContent = `${selectedCount} ảnh (Không giới hạn)`;
      quotaFill.style.width = selectedCount > 0 ? "100%" : "0%";
      quotaFill.classList.remove("is-full");
    }
  }

  function renderAdminPanel() {
    const isPhotog = state.viewerRole === "photographer" || state.viewerRole === "admin";
    const panel = document.getElementById("proofingAdminPanel");
    panel.hidden = !isPhotog;

    if (isPhotog) {
      document.getElementById("proofingMaxSelectInput").value = String(state.session?.maxSelect || 0);
    }

    const banner = document.getElementById("proofingSubmittedBanner");
    const bannerText = document.getElementById("proofingSubmittedText");
    const reopenBtn = document.getElementById("proofingReopenBtn");
    const copyBannerBtn = document.getElementById("proofingBannerCopyBtn");

    if (state.session?.status === "submitted") {
      banner.hidden = false;
      const summary = state.session.clientSummaryNote
        ? ` · Ghi chú chung: <em>"${escapeHtml(state.session.clientSummaryNote)}"</em>`
        : "";
      bannerText.innerHTML = `✅ <strong>Đã chốt ${state.stats.selectedCount} ảnh chỉnh sửa!</strong>${summary}`;
      reopenBtn.hidden = !isPhotog;
      copyBannerBtn.hidden = !isPhotog;
    } else {
      banner.hidden = true;
    }
  }

  function renderFilterCounts() {
    const total = state.photos.length;
    const selected = state.photos.filter((p) => p.isSelected).length;
    const noted = state.photos.filter((p) => Boolean(p.clientNote && p.clientNote.trim())).length;
    document.getElementById("filterCountAll").textContent = String(total);
    document.getElementById("filterCountSelected").textContent = String(selected);
    document.getElementById("filterCountUnselected").textContent = String(total - selected);
    document.getElementById("filterCountNoted").textContent = String(noted);
  }

  function getFilteredPhotos() {
    if (state.filter === "selected") return state.photos.filter((p) => p.isSelected);
    if (state.filter === "unselected") return state.photos.filter((p) => !p.isSelected);
    if (state.filter === "noted") return state.photos.filter((p) => Boolean(p.clientNote && p.clientNote.trim()));
    return state.photos;
  }

  function renderPhotosGrid() {
    const grid = document.getElementById("proofingGrid");
    state.filteredPhotos = getFilteredPhotos();

    const isPhotog = state.viewerRole === "photographer" || state.viewerRole === "admin";
    const isSubmitted = state.session?.status === "submitted";

    if (!state.filteredPhotos.length) {
      const emptyMsg = state.photos.length
        ? "Không có ảnh nào khớp với bộ lọc hiện tại."
        : (isPhotog
          ? "Hãy tải lên những bức ảnh demo đầu tiên để khách hàng có thể chọn lọc."
          : "Nhiếp ảnh gia chưa tải ảnh demo lên cho buổi chụp này. Vui lòng quay lại sau nhé!");
      grid.innerHTML = `
        <div class="proofing-empty" style="grid-column: 1 / -1;">
          <strong>${state.photos.length ? "Danh sách lọc trống" : "Chưa có ảnh demo"}</strong>
          <span>${emptyMsg}</span>
        </div>
      `;
      return;
    }

    grid.innerHTML = state.filteredPhotos.map((photo, idx) => {
      const hasNote = Boolean(photo.clientNote && photo.clientNote.trim());
      return `
        <article class="proofing-card ${photo.isSelected ? "is-selected" : ""}">
          <div class="proofing-thumb-wrap" data-thumb-index="${idx}">
            <img src="${escapeHtml(photo.photoUrl)}" alt="${escapeHtml(photo.photoLabel)}" loading="lazy" />
            <div class="proofing-watermark">PDUN.FOTO PROOF</div>
            <span class="proofing-label-chip" title="${escapeHtml(photo.photoLabel)}">${escapeHtml(photo.photoLabel || `#${photo.proofId}`)}</span>
            <button
              type="button"
              class="proofing-heart-btn ${photo.isSelected ? "is-active" : ""}"
              data-toggle-proof="${photo.proofId}"
              ${isPhotog || isSubmitted ? "disabled" : ""}
              title="${isPhotog ? (photo.isSelected ? "Khách đã chọn ảnh này" : "Chưa được chọn") : (photo.isSelected ? "Bỏ chọn" : "Thả tim chọn sửa")}"
            >
              ${photo.isSelected ? "❤️" : "🤍"}
            </button>
            ${isPhotog && !isSubmitted ? `
              <button type="button" class="proofing-delete-btn" data-delete-proof="${photo.proofId}" title="Xóa ảnh demo">🗑️</button>
            ` : ""}
          </div>
          <div class="proofing-card-footer">
            <span class="proofing-note-preview ${hasNote ? "has-note" : ""}" title="${escapeHtml(photo.clientNote)}">
              ${hasNote ? `💬 ${escapeHtml(photo.clientNote)}` : "Chưa có ghi chú sửa"}
            </span>
            <button type="button" class="proofing-note-trigger" data-open-lightbox-index="${idx}">
              ${isPhotog ? "Xem" : (isSubmitted ? "Xem" : (hasNote ? "Sửa chú thích" : "+ Ghi chú"))}
            </button>
          </div>
        </article>
      `;
    }).join("");
  }

  function renderFooter() {
    const isClient = state.viewerRole === "client";
    const isSubmitted = state.session?.status === "submitted";
    const summaryWrap = document.getElementById("proofingSummaryInputWrap");
    const summaryInput = document.getElementById("proofingSummaryNoteInput");
    const submitBtn = document.getElementById("proofingSubmitBtn");

    if (!isClient) {
      summaryWrap.hidden = true;
      submitBtn.hidden = true;
      return;
    }

    summaryWrap.hidden = isSubmitted || state.photos.length === 0;
    submitBtn.hidden = isSubmitted || state.photos.length === 0;
    summaryInput.value = state.session?.clientSummaryNote || summaryInput.value || "";
    submitBtn.textContent = `✅ Chốt danh sách ảnh sửa (${state.stats.selectedCount || 0} ảnh)`;
  }

  function openLightbox(index) {
    if (index < 0 || index >= state.filteredPhotos.length) return;
    state.lightboxIndex = index;
    const lightbox = document.getElementById("proofingLightbox");
    lightbox.hidden = false;
    lightbox.setAttribute("aria-hidden", "false");
    renderLightbox();
  }

  function closeLightbox() {
    state.lightboxIndex = -1;
    const lightbox = document.getElementById("proofingLightbox");
    lightbox.hidden = true;
    lightbox.setAttribute("aria-hidden", "true");
  }

  function navigateLightbox(delta) {
    if (!state.filteredPhotos.length) return;
    const next = (state.lightboxIndex + delta + state.filteredPhotos.length) % state.filteredPhotos.length;
    state.lightboxIndex = next;
    renderLightbox();
  }

  function renderLightbox() {
    const photo = state.filteredPhotos[state.lightboxIndex];
    if (!photo) return closeLightbox();

    const isClient = state.viewerRole === "client";
    const isSubmitted = state.session?.status === "submitted";

    document.getElementById("lightboxImage").src = photo.photoUrl;
    document.getElementById("lightboxCounter").textContent = `Ảnh ${state.lightboxIndex + 1} / ${state.filteredPhotos.length}`;
    document.getElementById("lightboxPhotoName").textContent = photo.photoLabel || `IMG_${photo.proofId}`;

    const heartBtn = document.getElementById("lightboxHeartBtn");
    const heartIcon = document.getElementById("lightboxHeartIcon");
    const heartText = document.getElementById("lightboxHeartText");
    heartBtn.classList.toggle("is-active", photo.isSelected);
    heartBtn.disabled = !isClient || isSubmitted;
    heartIcon.textContent = photo.isSelected ? "❤️" : "🤍";
    if (!isClient) {
      heartText.textContent = photo.isSelected ? "Khách hàng đã chọn ảnh này" : "Khách chưa chọn ảnh này";
    } else if (isSubmitted) {
      heartText.textContent = photo.isSelected ? "Đã chốt chỉnh sửa" : "Không nằm trong danh sách chốt";
    } else {
      heartText.textContent = photo.isSelected ? "Đã chọn (Bấm để bỏ chọn)" : "Thả tim chọn ảnh sửa";
    }

    const clientEditor = document.getElementById("lightboxClientNoteEditor");
    const photogBox = document.getElementById("lightboxPhotographerNoteBox");
    if (isClient && !isSubmitted) {
      clientEditor.hidden = false;
      photogBox.hidden = true;
      document.getElementById("lightboxNoteTextarea").value = photo.clientNote || "";
    } else {
      clientEditor.hidden = true;
      photogBox.hidden = false;
      document.getElementById("lightboxPhotographerNoteText").textContent =
        photo.clientNote && photo.clientNote.trim()
          ? photo.clientNote
          : "Không có ghi chú yêu cầu riêng cho bức ảnh này.";
    }
  }

  async function reloadCurrentProofing() {
    if (!state.bookingId) return;
    const res = await apiFetch(`/api/bookings/${state.bookingId}/proofing`);
    applyServerData(res.data);
  }

  async function open(bookingId, perspectiveRole = null) {
    ensureDom();
    state.bookingId = Number(bookingId);
    state.filter = "all";
    document.querySelectorAll("[data-proofing-filter]").forEach((b) => {
      b.classList.toggle("active", b.dataset.proofingFilter === "all");
    });

    const backdrop = document.getElementById("proofingModalBackdrop");
    backdrop.hidden = false;
    backdrop.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    document.getElementById("proofingGrid").innerHTML =
      '<div class="proofing-empty" style="grid-column: 1 / -1;"><strong>Đang tải thư viện ảnh...</strong></div>';

    try {
      const res = await apiFetch(`/api/bookings/${state.bookingId}/proofing`);
      if (perspectiveRole) res.data.viewerRole = perspectiveRole;
      applyServerData(res.data);
    } catch (err) {
      document.getElementById("proofingGrid").innerHTML =
        `<div class="proofing-empty" style="grid-column: 1 / -1;"><strong>Không thể tải thư viện ảnh</strong><span>${escapeHtml(err.message)}</span></div>`;
    }
  }

  function closeProofingModal() {
    closeLightbox();
    const backdrop = document.getElementById("proofingModalBackdrop");
    if (backdrop) {
      backdrop.hidden = true;
      backdrop.setAttribute("aria-hidden", "true");
    }
    document.body.style.overflow = "";
  }

  // ========================================================================
  // DELIVERABLES MODAL (Bàn giao & Xem link ảnh gốc / ảnh đã chỉnh sửa)
  // ========================================================================
  function closeDeliverablesModal() {
    const backdrop = document.getElementById("deliverablesModalBackdrop");
    if (backdrop) {
      backdrop.hidden = true;
      backdrop.setAttribute("aria-hidden", "true");
    }
  }

  async function openDeliverables(bookingId, role = "client") {
    ensureDom();
    const backdrop = document.getElementById("deliverablesModalBackdrop");
    const body = document.getElementById("deliverablesBody");
    const subtitle = document.getElementById("deliverablesSubtitle");
    backdrop.hidden = false;
    backdrop.setAttribute("aria-hidden", "false");

    subtitle.textContent = `Đơn đặt lịch #${bookingId}`;
    body.innerHTML = '<p style="font-size: 13.5px; color: #64748b;">Đang tải dữ liệu bàn giao...</p>';

    try {
      const res = await apiFetch(`/api/bookings/${bookingId}/deliverables`);
      const items = res.data || [];
      const latest = items[0] || {};
      const isPhotographer = role === "photographer" || role === "admin";

      if (isPhotographer) {
        body.innerHTML = `
          <p style="margin: 0; font-size: 13px; color: #475569; line-height: 1.5;">
            Dán đường dẫn Google Drive / Dropbox chứa ảnh gốc và ảnh đã hậu kỳ theo danh sách khách chọn. Khi bấm bàn giao, buổi chụp sẽ tự động chuyển sang trạng thái <strong>Hoàn thành</strong>.
          </p>
          <div class="deliverables-field">
            <label for="delivRawInput">Link thư mục Ảnh Gốc (RAW / Toàn bộ buổi chụp)</label>
            <input id="delivRawInput" type="url" value="${escapeHtml(latest.raw_photos_link || "")}" placeholder="https://drive.google.com/drive/folders/..." />
          </div>
          <div class="deliverables-field">
            <label for="delivEditedInput">Link thư mục Ảnh Đã Chỉnh Sửa (Retouched)</label>
            <input id="delivEditedInput" type="url" value="${escapeHtml(latest.edited_photos_link || "")}" placeholder="https://drive.google.com/drive/folders/..." />
          </div>
          <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 6px;">
            <button type="button" id="delivCancelBtn" class="proofing-btn-secondary">Đóng</button>
            <button type="button" id="delivSubmitBtn" class="proofing-btn-primary">🎁 Bàn giao & Hoàn thành đơn</button>
          </div>
        `;
        document.getElementById("delivCancelBtn").addEventListener("click", closeDeliverablesModal);
        document.getElementById("delivSubmitBtn").addEventListener("click", async () => {
          const rawPhotosLink = document.getElementById("delivRawInput").value.trim();
          const editedPhotosLink = document.getElementById("delivEditedInput").value.trim();
          if (!rawPhotosLink && !editedPhotosLink) {
            return alert("Vui lòng nhập ít nhất một đường dẫn ảnh gốc hoặc ảnh chỉnh sửa.");
          }
          const btn = document.getElementById("delivSubmitBtn");
          btn.disabled = true;
          btn.textContent = "Đang bàn giao...";
          try {
            const submitRes = await apiFetch(`/api/bookings/${bookingId}/deliverables`, {
              method: "POST",
              body: JSON.stringify({ rawPhotosLink, editedPhotosLink }),
            });
            notifyHost({ bookingId });
            closeDeliverablesModal();
            alert(submitRes.message || "Bàn giao sản phẩm thành công!");
          } catch (err) {
            alert(err.message);
            btn.disabled = false;
            btn.textContent = "🎁 Bàn giao & Hoàn thành đơn";
          }
        });
      } else {
        if (!items.length) {
          body.innerHTML = `
            <div class="proofing-empty">
              <strong>Chưa có link sản phẩm hoàn thiện</strong>
              <span>Nhiếp ảnh gia sẽ bàn giao link tải ảnh gốc và ảnh đã chỉnh sửa tại đây sau khi hậu kỳ xong.</span>
            </div>
          `;
          return;
        }
        body.innerHTML = `
          ${latest.edited_photos_link ? `
            <div class="deliverables-link-card" style="background: #ecfdf5; border-color: #a7f3d0;">
              <div>
                <strong>✨ Bộ ảnh Đã Chỉnh Sửa (Retouched)</strong>
                <span>${escapeHtml(latest.edited_photos_link)}</span>
              </div>
              <a href="${escapeHtml(latest.edited_photos_link)}" target="_blank" rel="noopener noreferrer" class="proofing-btn-primary" style="text-decoration: none; white-space: nowrap;">Mở tải ảnh ↗</a>
            </div>
          ` : ""}
          ${latest.raw_photos_link ? `
            <div class="deliverables-link-card">
              <div>
                <strong>📁 Thư mục Ảnh Gốc (Full Raw)</strong>
                <span>${escapeHtml(latest.raw_photos_link)}</span>
              </div>
              <a href="${escapeHtml(latest.raw_photos_link)}" target="_blank" rel="noopener noreferrer" class="proofing-btn-secondary" style="text-decoration: none; white-space: nowrap;">Xem ảnh gốc ↗</a>
            </div>
          ` : ""}
        `;
      }
    } catch (err) {
      body.innerHTML = `<p style="color: #dc2626; font-size: 13px;">${escapeHtml(err.message)}</p>`;
    }
  }

  window.PhotoProofing = {
    open,
    openDeliverables,
    close: closeProofingModal,
  };
})();
