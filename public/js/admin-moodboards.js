/**
 * public/js/admin-moodboards.js
 * Quản trị Moodboard Pinterest: dán link để lọc ảnh + nội dung, chấm điểm độ phù hợp (thang 10),
 * viết nhận xét và đẩy lên Trang chủ chính cho khách tham khảo.
 */
(function () {
  "use strict";

  const form = document.getElementById("adminMoodboardForm");
  if (!form) return;

  const state = {
    items: [],
    extractedImageUrl: "",
    extractedTitle: "",
    extractedTags: [],
    pinterestAuthor: "",
    scoreReason: "",
  };

  const catLabels = {
    wedding: "Ảnh Cưới",
    graduation: "Kỷ Yếu",
    couple: "Cặp Đôi",
    portrait: "Chân Dung",
    concept: "Concept",
  };

  function getAuthToken() {
    return localStorage.getItem("token") || "";
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function setStatus(msg, isError = false) {
    const el = document.getElementById("mbAdminStatus");
    if (!el) return;
    el.textContent = msg || "";
    el.style.color = isError ? "#b91c1c" : "#15803d";
  }

  async function adminFetch(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${getAuthToken()}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Lỗi thao tác dữ liệu moodboard.");
    }
    return json;
  }

  function updatePreviewUI({
    imageUrl = "",
    title = "",
    tags = [],
    score = 9.0,
    reason = "",
  }) {
    const img = document.getElementById("mbPreviewImg");
    const empty = document.getElementById("mbPreviewEmpty");
    const badge = document.getElementById("mbPreviewScoreBadge");
    const titleEl = document.getElementById("mbPreviewTitle");
    const reasonEl = document.getElementById("mbPreviewScoreReason");
    const tagsEl = document.getElementById("mbPreviewTags");

    if (imageUrl) {
      img.src = imageUrl;
      img.hidden = false;
      empty.hidden = true;
    } else {
      img.hidden = true;
      empty.hidden = false;
    }

    badge.textContent = `⭐ ${Number(score || 0).toFixed(1)} / 10`;
    titleEl.textContent = title || "Chưa có tiêu đề lọc";
    reasonEl.textContent = reason || "";
    tagsEl.innerHTML = (tags || [])
      .map((t) => `<span class="mb-preview-tag-chip">#${escapeHtml(t)}</span>`)
      .join("");
  }

  async function handleExtractPinterest() {
    const pinterestUrl = document.getElementById("mbPinterestUrl").value.trim();
    const themeName = document.getElementById("mbThemeName").value.trim();
    const category = document.getElementById("mbCategory").value;

    if (!pinterestUrl) {
      setStatus("Vui lòng dán đường dẫn link Pinterest trước khi lọc.", true);
      return;
    }

    setStatus("🤖 AI đang lọc ảnh, nội dung từ Pinterest và chấm điểm phù hợp...");
    try {
      const json = await adminFetch("/api/admin/moodboards/preview-pinterest", {
        method: "POST",
        body: JSON.stringify({ pinterestUrl, themeName, category }),
      });

      const d = json.data;
      state.extractedImageUrl = d.extractedImageUrl || "";
      state.extractedTitle = d.extractedTitle || "";
      state.extractedTags = Array.isArray(d.extractedTags) ? d.extractedTags : [];
      state.pinterestAuthor = d.pinterestAuthor || "";
      state.scoreReason = d.scoreReason || "";

      if (!themeName && d.extractedTitle) {
        document.getElementById("mbThemeName").value = d.extractedTitle;
      }
      document.getElementById("mbExtractedContent").value = d.extractedContent || "";
      document.getElementById("mbSuitabilityScore").value = d.suitabilityScore ?? 8.5;

      const commentInput = document.getElementById("mbAdminComment");
      if (commentInput && !commentInput.value.trim() && d.aiComment) {
        commentInput.value = d.aiComment;
      }

      updatePreviewUI({
        imageUrl: state.extractedImageUrl,
        title: state.extractedTitle,
        tags: state.extractedTags,
        score: d.suitabilityScore,
        reason: state.scoreReason,
      });

      const engineLabel = d.scoringEngine === "gemini-vision" ? "Gemini AI Vision" : "AI Phân tích đa chiều";
      setStatus(
        d.extractionSucceeded
          ? `✓ Đã lọc ảnh từ Pinterest & chấm điểm bằng ${engineLabel}!`
          : "⚠ Đã dùng ảnh tham khảo dự phòng và chấm điểm bằng AI.",
        false
      );
    } catch (err) {
      setStatus(err.message, true);
    }
  }

  function resetForm() {
    document.getElementById("mbFeaturedId").value = "";
    document.getElementById("mbThemeName").value = "";
    document.getElementById("mbCategory").value = "concept";
    document.getElementById("mbPinterestUrl").value = "";
    document.getElementById("mbSuitabilityScore").value = "9.0";
    document.getElementById("mbIsPublished").value = "1";
    document.getElementById("mbAdminComment").value = "";
    document.getElementById("mbExtractedContent").value = "";
    document.getElementById("saveMoodboardBtn").textContent = "Lưu & Đẩy lên Trang Chủ";

    state.extractedImageUrl = "";
    state.extractedTitle = "";
    state.extractedTags = [];
    state.pinterestAuthor = "";
    state.scoreReason = "";
    updatePreviewUI({});
    setStatus("");
  }

  function fillFormForEdit(id) {
    const item = state.items.find((x) => Number(x.featuredId) === Number(id));
    if (!item) return;

    document.getElementById("mbFeaturedId").value = item.featuredId;
    document.getElementById("mbThemeName").value = item.themeName || "";
    document.getElementById("mbCategory").value = item.category || "concept";
    document.getElementById("mbPinterestUrl").value = item.pinterestUrl || "";
    document.getElementById("mbSuitabilityScore").value = item.suitabilityScore ?? 8.5;
    document.getElementById("mbIsPublished").value = item.isPublished ? "1" : "0";
    document.getElementById("mbAdminComment").value = item.adminComment || "";
    document.getElementById("mbExtractedContent").value = item.extractedContent || "";
    document.getElementById("saveMoodboardBtn").textContent = "Cập nhật Moodboard";

    state.extractedImageUrl = item.extractedImageUrl || "";
    state.extractedTitle = item.extractedTitle || "";
    state.extractedTags = item.extractedTags || [];
    state.pinterestAuthor = item.pinterestAuthor || "";
    state.scoreReason = item.scoreReason || "";

    updatePreviewUI({
      imageUrl: item.extractedImageUrl,
      title: item.extractedTitle || item.themeName,
      tags: item.extractedTags,
      score: item.suitabilityScore,
      reason: item.scoreReason,
    });
    setStatus(`Đang chỉnh sửa: "${item.themeName}"`);
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderAdminMoodboards() {
    const grid = document.getElementById("adminMoodboardsGrid");
    const empty = document.getElementById("adminMoodboardsEmpty");

    if (!state.items.length) {
      grid.innerHTML = "";
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    grid.innerHTML = state.items
      .map(
        (m) => `
      <article class="mb-admin-card ${m.isPublished ? "published" : "draft"}">
        <div class="mb-admin-card-media">
          <img src="${escapeHtml(m.extractedImageUrl)}" alt="${escapeHtml(m.themeName)}" loading="lazy" />
          <span class="mb-admin-score-pill">⭐ ${Number(m.suitabilityScore || 0).toFixed(1)}/10</span>
          <span class="mb-admin-pub-pill ${m.isPublished ? "live" : "hidden"}">${m.isPublished ? "Đang hiện Trang chủ" : "Bản nháp"}</span>
        </div>
        <div class="mb-admin-card-body">
          <div class="mb-admin-card-cat">${escapeHtml(catLabels[m.category] || m.category)}</div>
          <h3>${escapeHtml(m.themeName)}</h3>
          ${m.adminComment ? `<p class="mb-admin-card-comment">“${escapeHtml(m.adminComment)}”</p>` : ""}
          ${m.extractedContent ? `<p class="mb-admin-card-content"><strong>Lọc từ Pinterest:</strong> ${escapeHtml(m.extractedContent)}</p>` : ""}
          <div class="mb-admin-card-actions">
            <button type="button" class="button-secondary" data-action="edit" data-id="${m.featuredId}">Sửa</button>
            <button type="button" class="button-secondary" data-action="toggle" data-id="${m.featuredId}">
              ${m.isPublished ? "Ẩn khỏi Trang chủ" : "Đẩy lên Trang chủ"}
            </button>
            <button type="button" class="button-danger" data-action="delete" data-id="${m.featuredId}">Xóa</button>
          </div>
        </div>
      </article>
    `
      )
      .join("");
  }

  async function loadAdminMoodboards() {
    try {
      const json = await adminFetch("/api/admin/moodboards");
      state.items = json.data || [];
      renderAdminMoodboards();
    } catch (err) {
      setStatus(err.message, true);
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const featuredId = document.getElementById("mbFeaturedId").value.trim();
    const payload = {
      themeName: document.getElementById("mbThemeName").value.trim(),
      category: document.getElementById("mbCategory").value,
      pinterestUrl: document.getElementById("mbPinterestUrl").value.trim(),
      suitabilityScore: Number(document.getElementById("mbSuitabilityScore").value),
      isPublished: document.getElementById("mbIsPublished").value === "1",
      adminComment: document.getElementById("mbAdminComment").value.trim(),
      extractedContent: document.getElementById("mbExtractedContent").value.trim(),
      extractedImageUrl: state.extractedImageUrl,
      extractedTitle: state.extractedTitle,
      extractedTags: state.extractedTags,
      pinterestAuthor: state.pinterestAuthor,
      scoreReason: state.scoreReason,
    };

    try {
      setStatus("Đang lưu moodboard...");
      if (featuredId) {
        const res = await adminFetch(`/api/admin/moodboards/${featuredId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setStatus(res.message || "Đã cập nhật moodboard.");
      } else {
        const res = await adminFetch("/api/admin/moodboards", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setStatus(res.message || "Đã đẩy moodboard lên trang chủ!");
      }
      resetForm();
      await loadAdminMoodboards();
    } catch (err) {
      setStatus(err.message, true);
    }
  });

  document.getElementById("mbExtractBtn")?.addEventListener("click", handleExtractPinterest);
  document.getElementById("resetMoodboardFormBtn")?.addEventListener("click", resetForm);
  document.getElementById("mbSuitabilityScore")?.addEventListener("input", (e) => {
    document.getElementById("mbPreviewScoreBadge").textContent = `⭐ ${Number(e.target.value || 0).toFixed(1)} / 10`;
  });

  document.getElementById("adminMoodboardsGrid")?.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const action = btn.dataset.action;

    if (action === "edit") {
      fillFormForEdit(id);
    } else if (action === "toggle") {
      try {
        const res = await adminFetch(`/api/admin/moodboards/${id}/publish`, { method: "PATCH" });
        setStatus(res.message);
        await loadAdminMoodboards();
      } catch (err) {
        setStatus(err.message, true);
      }
    } else if (action === "delete") {
      if (!confirm("Bạn chắc chắn muốn xóa moodboard này?")) return;
      try {
        const res = await adminFetch(`/api/admin/moodboards/${id}`, { method: "DELETE" });
        setStatus(res.message);
        await loadAdminMoodboards();
      } catch (err) {
        setStatus(err.message, true);
      }
    }
  });

  // Tải dữ liệu khi bấm tab Moodboard Trang Chủ hoặc lúc khởi động
  document.querySelector('[data-view="moodboardsView"]')?.addEventListener("click", loadAdminMoodboards);
  document.getElementById("refreshButton")?.addEventListener("click", loadAdminMoodboards);
  loadAdminMoodboards();
})();
