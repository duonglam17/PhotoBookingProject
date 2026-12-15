/**
 * public/js/moodboard-studio.js
 * Logic giao diện Moodboard Cảm Hứng Pinterest & Kịch Bản Góc Chụp Thực Địa (Live Shot-List).
 * Hỗ trợ cả 2 chế độ:
 * 1. Chế độ Gắn với Đơn đặt lịch (Linked Booking Mode): lưu tiến độ thực địa, ghim ảnh riêng.
 * 2. Chế độ Khám phá Ý tưởng Pinterest (Exploration Mode): duyệt catalog cưới, kỷ yếu, concept tự do mà không cần đơn đặt lịch.
 */

(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);
  const bookingId = params.get("bookingId");
  const initialConceptKey = params.get("concept");
  const initialFeaturedId = params.get("featuredId");

  let allConcepts = [];
  let featuredAdminConcepts = [];
  let moodboardData = null;
  let activeFilter = "all";
  let activeCatalogCat = "all";

  function getToken() {
    return localStorage.getItem("token") || "";
  }

  function getAuthHeaders() {
    const token = getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function mapAdminFeaturedToConcept(m) {
    const tags = Array.isArray(m.extractedTags) && m.extractedTags.length ? m.extractedTags : ["pinterest"];
    const contentText = m.extractedContent || m.extractedTitle || "Cảm hứng ảnh được lọc từ Pinterest";
    const commentText = m.adminComment
      ? `Nhận xét Admin: ${m.adminComment}`
      : (m.scoreReason || contentText);

    return {
      key: `featured_${m.featuredId}`,
      featuredId: m.featuredId,
      isAdminFeatured: true,
      category: m.category || "concept",
      title: m.themeName,
      suitabilityScore: Number(m.suitabilityScore || 0),
      scoreReason: m.scoreReason || "",
      description: commentText,
      colorPalette: [
        { hex: "#FAF5EE", name: "Kem Sáng" },
        { hex: "#D3B89D", name: "Beige Ấm" },
        { hex: "#2C2623", name: "Nâu Trầm" },
      ],
      outfitTips: `Nội dung lọc từ Pinterest: ${contentText}`,
      pinterestPhotos: [
        {
          url: m.extractedImageUrl,
          caption: m.extractedTitle || m.themeName,
          tags,
        },
      ],
      recommendedShots: [
        {
          title: m.themeName,
          category: `Độ phù hợp ${Number(m.suitabilityScore || 0).toFixed(1)}/10`,
          lensTip: "50mm hoặc 85mm f/1.8 theo góc mẫu Pinterest",
          poseTip: m.adminComment || contentText,
          referencePhotoUrl: m.extractedImageUrl,
        },
      ],
    };
  }

  // 1. Tải danh mục Moodboard Admin đẩy lên + thư viện concept Pinterest mẫu
  async function fetchConceptsCatalog(cat = "all") {
    let adminList = [];
    let sampleList = [];

    try {
      const fRes = await fetch(`/api/moodboard/featured?category=${encodeURIComponent(cat)}&limit=24`);
      const fJson = await fRes.json();
      if (fRes.ok && fJson.success && Array.isArray(fJson.data)) {
        adminList = fJson.data.map(mapAdminFeaturedToConcept);
        if (cat === "all") featuredAdminConcepts = adminList;
      }
    } catch (e) {
      console.warn("Lỗi tải moodboard trang chủ từ Admin:", e);
    }

    try {
      const res = await fetch(`/api/moodboard/concepts?category=${encodeURIComponent(cat)}`);
      const json = await res.json();
      if (res.ok && json.success) {
        sampleList = json.data || [];
      }
    } catch (e) {
      console.warn("Lỗi tải catalog concept:", e);
    }

    const merged = [...adminList, ...sampleList];
    if (cat === "all") {
      allConcepts = merged;
    }
    return merged;
  }

  // 2. Tải dữ liệu Moodboard (hỗ trợ cả có bookingId và không có bookingId)
  async function loadMoodboard() {
    await fetchConceptsCatalog("all");

    // Nếu có bookingId, thử gọi API gắn với booking
    if (bookingId) {
      try {
        const res = await fetch(`/api/moodboard/booking/${bookingId}`, {
          headers: getAuthHeaders(),
        });
        const json = await res.json();

        if (res.ok && json.success && json.data) {
          moodboardData = json.data;
          moodboardData.isExploration = false;
          renderMoodboard(moodboardData);
          return;
        }
      } catch (err) {
        console.warn("Không thể tải moodboard theo bookingId, chuyển sang chế độ khám phá:", err);
      }
    }

    // Chế độ Khám phá Ý Tưởng Pinterest (Exploration Mode)
    const targetKey = initialFeaturedId ? `featured_${initialFeaturedId}` : initialConceptKey;
    initExplorationMode(targetKey);
  }

  // Khởi tạo chế độ khám phá khi không có đơn hoặc xem tự do
  function initExplorationMode(conceptKey) {
    const selected =
      (conceptKey && allConcepts.find((c) => c.key === conceptKey)) ||
      featuredAdminConcepts[0] ||
      allConcepts.find((c) => c.key === "wedding_korean_minimal") ||
      allConcepts[0] || {
        key: "wedding_korean_minimal",
        title: "Ảnh Cưới Hàn Quốc Tối Giản & Thanh Lịch",
        category: "wedding",
        description: "Tone màu trong trẻo, ánh sáng tự nhiên dịu nhẹ, tôn vinh cảm xúc chân thật.",
        colorPalette: [{ hex: "#FDFBF7", name: "Trắng Ngà" }, { hex: "#D3B89D", name: "Beige" }],
        outfitTips: "Váy cưới trơn satin lụa dáng suông hoặc chữ A, vest màu kem be hoặc tuxedo đen.",
        pinterestPhotos: [],
        recommendedShots: [],
      };

    let pinnedPhotos = [...(selected.pinterestPhotos || [])];
    let rawShots = [...(selected.recommendedShots || [])];

    // Nếu đang xem Moodboard Admin tuyển chọn, hiển thị chồng thêm các moodboard Admin khác (tối đa 6 ảnh)
    if (selected.isAdminFeatured && featuredAdminConcepts.length > 1) {
      for (const other of featuredAdminConcepts) {
        if (pinnedPhotos.length >= 6) break;
        if (other.key === selected.key) continue;
        if (other.pinterestPhotos && other.pinterestPhotos[0]) {
          pinnedPhotos.push({
            ...other.pinterestPhotos[0],
            caption: `${other.title} (⭐ ${Number(other.suitabilityScore || 0).toFixed(1)}/10)`,
          });
        }
        if (other.recommendedShots && other.recommendedShots[0] && rawShots.length < 6) {
          rawShots.push(other.recommendedShots[0]);
        }
      }
    }

    pinnedPhotos = pinnedPhotos.slice(0, 6);
    rawShots = rawShots.slice(0, 6);

    const shots = rawShots.map((s, idx) => ({
      shotId: idx + 1,
      title: s.title,
      category: s.category || "Góc chụp chuẩn",
      lensTip: s.lensTip || "",
      poseTip: s.poseTip || "",
      referencePhotoUrl: s.referencePhotoUrl || null,
      isCompleted: false,
    }));

    moodboardData = {
      isExploration: true,
      isAdminFeatured: Boolean(selected.isAdminFeatured),
      suitabilityScore: selected.suitabilityScore || null,
      bookingId: null,
      bookingCode: "KHÁM PHÁ Ý TƯỞNG",
      conceptKey: selected.key,
      conceptTitle: selected.title,
      category: selected.category,
      colorPalette: selected.colorPalette || [],
      outfitTips: selected.outfitTips || "",
      notes: selected.description || "",
      pinnedPhotos,
      shots,
      stats: {
        totalShots: shots.length,
        completedShots: 0,
        progressPercent: 0,
      },
    };

    renderMoodboard(moodboardData);
  }

  // 3. Render dữ liệu lên trang
  function renderMoodboard(data) {
    const bookingTag = document.getElementById("mbBookingTag");
    if (data.isExploration) {
      if (data.isAdminFeatured && data.suitabilityScore) {
        bookingTag.textContent = `⭐ ${Number(data.suitabilityScore).toFixed(1)}/10 · Admin tuyển chọn`;
        bookingTag.style.background = "#fef3c7";
        bookingTag.style.color = "#b45309";
      } else {
        bookingTag.textContent = "💡 Chế độ Khám phá Pinterest";
        bookingTag.style.background = "#eff6ff";
        bookingTag.style.color = "#1d4ed8";
      }
    } else {
      bookingTag.textContent = `Đơn: #${data.bookingCode || data.bookingId}`;
      bookingTag.style.background = "#ffedd5";
      bookingTag.style.color = "#c2410c";
    }

    const catLabels = {
      wedding: "👰 ẢNH CƯỚI & PRE-WEDDING",
      graduation: "🎓 KỶ YẾU & TỐT NGHIỆP",
      couple: "💑 CẶP ĐÔI & HẸN HÒ",
      portrait: "📸 CHÂN DUNG CÁ NHÂN",
      concept: "🌸 CONCEPT NÀNG THƠ & CỔ PHỤC",
    };
    document.getElementById("mbConceptCategory").textContent = catLabels[data.category] || (data.category ? data.category.toUpperCase() : "CONCEPT");
    document.getElementById("mbConceptTitle").textContent = data.conceptTitle || "Concept Buổi Chụp";
    document.getElementById("mbConceptDesc").textContent = data.notes || "Kịch bản góc chụp và cảm hứng thị giác Pinterest dành riêng cho buổi chụp này.";
    document.getElementById("mbOutfitText").textContent = data.outfitTips || "Hãy phối trang phục đồng điệu với bảng màu gợi ý bên trên để khung hình có chiều sâu nghệ thuật nhất.";

    // Render Color Palette Chips
    const paletteContainer = document.getElementById("mbPaletteChips");
    paletteContainer.innerHTML = (data.colorPalette || [])
      .map(
        (c) => `
        <div class="mb-palette-chip" title="${escapeHtml(c.name)} (${escapeHtml(c.hex)})">
          <div class="mb-color-swatch" style="background-color: ${escapeHtml(c.hex)};"></div>
          <span>${escapeHtml(c.name)}</span>
        </div>
      `
      )
      .join("");

    // Nút đặt lịch theo concept (chỉ hiện khi ở chế độ khám phá)
    const bookBtn = document.getElementById("bookThisConceptBtn");
    if (bookBtn) {
      if (data.isExploration) {
        bookBtn.style.display = "inline-flex";
        bookBtn.href = `/pages/booking.html?concept=${encodeURIComponent(data.conceptTitle)}`;
      } else {
        bookBtn.style.display = "none";
      }
    }

    // Render Stats & Live Progress Pill
    updateProgressDisplay(data.stats);

    // Render Pinned Photos (Pinterest Grid)
    renderPinnedPhotos(data.pinnedPhotos || []);

    // Render Shot List
    renderShots(data.shots || []);
  }

  function updateProgressDisplay(stats) {
    const s = stats || { totalShots: 0, completedShots: 0, progressPercent: 0 };
    document.getElementById("mbProgressPercent").textContent = `${s.progressPercent}%`;
    document.getElementById("mbProgressCount").textContent = `(${s.completedShots}/${s.totalShots} shots)`;
    document.getElementById("mbProgressFill").style.width = `${s.progressPercent}%`;
  }

  // 4. Render danh sách ảnh Pinterest ghim
  function renderPinnedPhotos(photos) {
    const grid = document.getElementById("mbPinterestGrid");
    document.getElementById("mbPinCount").textContent = `${photos.length} ảnh ý tưởng`;

    if (!photos.length) {
      grid.innerHTML = `<p style="grid-column: 1 / -1; color:#94a3b8; font-size:0.85rem; text-align:center; padding: 24px;">Chưa có ảnh nào được ghim. Bấm <strong>"📌 Ghim ảnh Pinterest"</strong> để thêm ý tưởng.</p>`;
      return;
    }

    grid.innerHTML = photos
      .map(
        (p, idx) => {
          const safeUrl = p.url && (p.url.startsWith("http://") || p.url.startsWith("https://") || p.url.startsWith("data:image/"))
            ? p.url
            : "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80";

          return `
        <div class="mb-pin-card">
          <button type="button" class="mb-pin-delete-btn" onclick="window.MoodboardApp.deletePin(${idx})" title="Bỏ ảnh này">✕</button>
          <img src="${escapeHtml(safeUrl)}" alt="${escapeHtml(p.caption)}" class="mb-pin-img" loading="lazy" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80';" />
          <div class="mb-pin-body">
            <p class="mb-pin-caption">${escapeHtml(p.caption || "Ảnh cảm hứng")}</p>
            <div class="mb-pin-tags">
              ${(p.tags || []).map((t) => `<span class="mb-pin-tag">#${escapeHtml(t)}</span>`).join("")}
            </div>
          </div>
        </div>
      `;
        }
      )
      .join("");
  }

  // 5. Render danh sách kịch bản góc chụp (Shot List)
  function renderShots(shots) {
    const container = document.getElementById("mbShotList");
    let filtered = shots;

    if (activeFilter === "pending") {
      filtered = shots.filter((s) => !s.isCompleted);
    } else if (activeFilter === "completed") {
      filtered = shots.filter((s) => s.isCompleted);
    }

    if (!filtered.length) {
      container.innerHTML = `<p style="color:#94a3b8; font-size:0.85rem; text-align:center; padding: 20px;">Không có góc chụp nào trong danh sách lọc.</p>`;
      return;
    }

    container.innerHTML = filtered
      .map(
        (s) => `
        <div class="mb-shot-card ${s.isCompleted ? "completed" : ""}" id="shotCard_${s.shotId}">
          <button type="button" class="mb-shot-check-btn" onclick="window.MoodboardApp.toggleShot(${s.shotId})" title="${s.isCompleted ? "Bỏ đánh dấu" : "Đánh dấu đã chụp xong"}">
            ${s.isCompleted ? "✓" : ""}
          </button>
          <div class="mb-shot-info">
            <div class="mb-shot-title-row">
              <span class="mb-shot-title">${escapeHtml(s.title)}</span>
              ${s.category ? `<span class="mb-shot-cat-tag">${escapeHtml(s.category)}</span>` : ""}
            </div>
            ${s.lensTip ? `<div><span class="mb-shot-lens-pill">📸 ${escapeHtml(s.lensTip)}</span></div>` : ""}
            ${s.poseTip ? `<p class="mb-shot-pose">💡 ${escapeHtml(s.poseTip)}</p>` : ""}
          </div>
          ${s.referencePhotoUrl ? `<img src="${escapeHtml(s.referencePhotoUrl)}" alt="Pose" class="mb-shot-thumb" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80';" />` : ""}
        </div>
      `
      )
      .join("");
  }

  // 6. Đánh dấu tick hoàn thành góc chụp tại hiện trường (Live On-Site Checklist)
  async function toggleShot(shotId) {
    // Nếu ở chế độ khám phá: toggle cục bộ ngay lập tức
    if (!moodboardData || moodboardData.isExploration) {
      if (moodboardData && moodboardData.shots) {
        const item = moodboardData.shots.find((s) => s.shotId === shotId);
        if (item) {
          item.isCompleted = !item.isCompleted;
        }
        const total = moodboardData.shots.length;
        const completed = moodboardData.shots.filter((s) => s.isCompleted).length;
        moodboardData.stats = {
          totalShots: total,
          completedShots: completed,
          progressPercent: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
        updateProgressDisplay(moodboardData.stats);
        renderShots(moodboardData.shots);
      }
      return;
    }

    // Nếu ở chế độ có booking: gọi API lưu lên máy chủ
    try {
      const res = await fetch(`/api/moodboard/shots/${shotId}/toggle`, {
        method: "PATCH",
        headers: getAuthHeaders(),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Lỗi cập nhật góc chụp.");
      }

      if (moodboardData && moodboardData.shots) {
        const item = moodboardData.shots.find((s) => s.shotId === shotId);
        if (item) {
          item.isCompleted = json.data.isCompleted;
        }
        if (json.data.stats) {
          moodboardData.stats = json.data.stats;
          updateProgressDisplay(json.data.stats);
        }
        renderShots(moodboardData.shots);
      }
    } catch (err) {
      console.error("Lỗi toggle shot:", err);
      alert(err.message || "Không thể cập nhật lúc này.");
    }
  }

  // Helper tìm kiếm xem trước ảnh Pinterest theo từ khóa hoặc liên kết Pinterest Pin
  let previewDebounceTimer = null;
  async function triggerKeywordPreview(keyword) {
    const previewBox = document.getElementById("pinPreviewBox");
    if (!previewBox) return;

    const clean = String(keyword || "").trim();
    if (!clean) {
      previewBox.style.display = "none";
      return;
    }

    const isPinterestLink = clean.includes("pinterest.com/pin/") || clean.includes("pin.it/") || (clean.includes("pinterest.") && clean.startsWith("http"));
    if (isPinterestLink) {
      document.getElementById("pinPreviewTitle").textContent = "⏳ Đang trích xuất ảnh gốc từ link Pinterest...";
      document.getElementById("pinPreviewTip").textContent = "Hệ thống đang kết nối oEmbed để lấy ảnh chuẩn HD...";
      previewBox.style.display = "block";
    }

    try {
      const res = await fetch(`/api/moodboard/match-keyword?q=${encodeURIComponent(clean)}`);
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        const d = json.data;
        document.getElementById("pinPreviewImg").src = d.photoUrl;
        document.getElementById("pinPreviewTitle").textContent = d.title;
        document.getElementById("pinPreviewTip").textContent = d.poseTip;
        document.getElementById("pinPreviewLens").textContent = "📸 " + (d.lensTip || "50mm f/1.8");
        previewBox.style.display = "block";

        // Tự động điền mô tả nếu người dùng chưa nhập
        const captionInput = document.getElementById("pinPhotoCaption");
        if (captionInput && !captionInput.value.trim() && isPinterestLink && d.title) {
          captionInput.value = d.title;
        }
      }
    } catch (err) {
      console.warn("Lỗi xem trước từ khóa/link Pinterest:", err);
    }
  }

  // 7. Ghim ảnh cảm hứng mới & tự động tạo góc chụp Live Shot-List
  async function submitPinPhoto() {
    const urlInput = document.getElementById("pinPhotoUrl");
    const captionInput = document.getElementById("pinPhotoCaption");
    const alsoAddShotInput = document.getElementById("pinAlsoAddShot");

    const rawInput = urlInput.value.trim();
    let caption = captionInput.value.trim();
    const alsoAddShot = alsoAddShotInput ? alsoAddShotInput.checked : true;

    if (!rawInput) return;

    let photoUrl = rawInput;
    let matchedItem = null;

    // Kiểm tra xem input là link Pinterest Pin hay link ảnh trực tiếp hay từ khóa ghi chú
    const isPinterestLink = rawInput.includes("pinterest.com/pin/") || rawInput.includes("pin.it/") || (rawInput.includes("pinterest.") && rawInput.startsWith("http"));
    const isDirectImageUrl = (rawInput.startsWith("http://") || rawInput.startsWith("https://") || rawInput.startsWith("data:image/")) && !isPinterestLink;

    if (isPinterestLink || !isDirectImageUrl) {
      try {
        const matchRes = await fetch(`/api/moodboard/match-keyword?q=${encodeURIComponent(rawInput)}`);
        const matchJson = await matchRes.json();
        if (matchJson.success && matchJson.data) {
          matchedItem = matchJson.data;
          photoUrl = matchedItem.photoUrl;
          if (!caption) caption = matchedItem.title;
        }
      } catch (e) {
        photoUrl = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80";
      }
    }

    if (!caption) caption = isDirectImageUrl ? "Ảnh cảm hứng Pinterest" : (matchedItem ? matchedItem.title : rawInput);

    if (!moodboardData || moodboardData.isExploration) {
      // Chế độ khám phá: ghim trực tiếp vào danh sách cục bộ
      moodboardData.pinnedPhotos = moodboardData.pinnedPhotos || [];
      moodboardData.pinnedPhotos.unshift({
        url: photoUrl,
        caption,
        tags: matchedItem ? matchedItem.tags : ["pinterest", "custom"],
      });
      renderPinnedPhotos(moodboardData.pinnedPhotos);

      // Đồng thời thêm vào danh sách góc chụp kịch bản bên phải
      if (alsoAddShot) {
        moodboardData.shots = moodboardData.shots || [];
        moodboardData.shots.push({
          shotId: moodboardData.shots.length + 1,
          title: caption,
          category: matchedItem ? matchedItem.category : "Theo ghim Pinterest",
          lensTip: matchedItem ? matchedItem.lensTip : "50mm hoặc 85mm f/1.8",
          poseTip: matchedItem ? matchedItem.poseTip : `Tạo dáng theo ý tưởng ảnh ghim: "${caption}"`,
          referencePhotoUrl: photoUrl,
          isCompleted: false,
        });
        moodboardData.stats.totalShots = moodboardData.shots.length;
        updateProgressDisplay(moodboardData.stats);
        renderShots(moodboardData.shots);
      }

      document.getElementById("pinPhotoModal").style.display = "none";
      urlInput.value = "";
      captionInput.value = "";
      document.getElementById("pinPreviewBox").style.display = "none";
      return;
    }

    // Chế độ có Booking
    try {
      const res = await fetch(`/api/moodboard/booking/${bookingId}/pin-photo`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ photoUrl: rawInput, caption }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Lỗi ghim ảnh.");
      }

      document.getElementById("pinPhotoModal").style.display = "none";
      urlInput.value = "";
      captionInput.value = "";
      document.getElementById("pinPreviewBox").style.display = "none";
      await loadMoodboard();
    } catch (err) {
      alert(err.message || "Không thể ghim ảnh lúc này.");
    }
  }

  // 8. Bỏ ghim ảnh
  async function deletePin(index) {
    if (!confirm("Bạn có chắc chắn muốn bỏ ảnh này?")) return;

    if (!moodboardData || moodboardData.isExploration) {
      if (moodboardData && moodboardData.pinnedPhotos) {
        moodboardData.pinnedPhotos.splice(index, 1);
        renderPinnedPhotos(moodboardData.pinnedPhotos);
      }
      return;
    }

    try {
      const res = await fetch(`/api/moodboard/booking/${bookingId}/pin-photo/${index}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      await loadMoodboard();
    } catch (err) {
      alert(err.message || "Không thể xóa ảnh lúc này.");
    }
  }

  // 9. Thêm dáng chụp mới
  async function submitNewShot() {
    const title = document.getElementById("shotTitleInput").value.trim();
    const category = document.getElementById("shotCategoryInput").value.trim() || "Góc chụp tùy chỉnh";
    const lensTip = document.getElementById("shotLensInput").value.trim();
    const poseTip = document.getElementById("shotPoseInput").value.trim();

    if (!title) return;

    if (!moodboardData || moodboardData.isExploration) {
      const newShot = {
        shotId: (moodboardData.shots.length || 0) + 1,
        title,
        category,
        lensTip,
        poseTip,
        referencePhotoUrl: null,
        isCompleted: false,
      };
      moodboardData.shots.push(newShot);
      moodboardData.stats.totalShots = moodboardData.shots.length;
      moodboardData.stats.progressPercent = Math.round(
        (moodboardData.stats.completedShots / moodboardData.stats.totalShots) * 100
      );
      updateProgressDisplay(moodboardData.stats);
      renderShots(moodboardData.shots);
      document.getElementById("addShotModal").style.display = "none";
      document.getElementById("addShotForm").reset();
      return;
    }

    try {
      const res = await fetch(`/api/moodboard/booking/${bookingId}/shots`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ title, category, lensTip, poseTip }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Lỗi thêm góc chụp.");
      }

      document.getElementById("addShotModal").style.display = "none";
      document.getElementById("addShotForm").reset();
      await loadMoodboard();
    } catch (err) {
      alert(err.message || "Không thể thêm góc chụp lúc này.");
    }
  }

  // 10. Modal chọn Concept Catalog Pinterest
  async function openConceptPicker() {
    const modal = document.getElementById("conceptPickerModal");
    modal.style.display = "flex";
    await loadConceptsCatalog(activeCatalogCat);
  }

  async function loadConceptsCatalog(category) {
    const grid = document.getElementById("mbConceptsCatalogGrid");
    grid.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:#94a3b8;">Đang tải danh mục concept...</p>`;

    const list = await fetchConceptsCatalog(category);
    if (!list.length) {
      grid.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:#94a3b8;">Không có concept nào trong mục này.</p>`;
      return;
    }

    grid.innerHTML = list
      .map(
        (c) => `
      <div class="mb-concept-item-card" onclick="window.MoodboardApp.chooseConcept('${c.key}')">
        ${c.isAdminFeatured && c.pinterestPhotos?.[0]?.url ? `<img src="${escapeHtml(c.pinterestPhotos[0].url)}" alt="${escapeHtml(c.title)}" style="width:100%;height:120px;object-fit:cover;border-radius:8px;margin-bottom:8px;" />` : ""}
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; gap:6px;">
          <span style="font-size:0.68rem; font-weight:700; color:#ea580c; text-transform:uppercase;">${escapeHtml(c.category)}</span>
          ${c.isAdminFeatured
            ? `<span style="font-size:0.72rem; font-weight:700; background:#fef3c7; color:#b45309; padding:2px 8px; border-radius:999px;">⭐ ${Number(c.suitabilityScore || 0).toFixed(1)}/10 · Admin</span>`
            : `<span style="font-size:0.75rem; color:#64748b;">${(c.recommendedShots || []).length} góc chụp</span>`}
        </div>
        <h4 style="font-size:0.9rem; font-weight:700; margin-bottom:6px; color:#0f172a;">${escapeHtml(c.title)}</h4>
        <p style="font-size:0.78rem; color:#64748b; margin-bottom:10px; line-height:1.4;">${escapeHtml(c.description)}</p>
        <div style="display:flex; gap:6px;">
          ${(c.colorPalette || [])
            .map(
              (p) => `<div style="width:18px; height:18px; border-radius:4px; background:${p.hex}; border:1px solid rgba(0,0,0,0.1);" title="${p.name}"></div>`
            )
            .join("")}
        </div>
      </div>
    `
      )
      .join("");
  }

  async function chooseConcept(conceptKey) {
    document.getElementById("conceptPickerModal").style.display = "none";

    // Nếu ở chế độ khám phá: đổi concept ngay lập tức
    if (!moodboardData || moodboardData.isExploration) {
      initExplorationMode(conceptKey);
      history.replaceState(null, "", `/pages/moodboard-studio.html?concept=${encodeURIComponent(conceptKey)}`);
      return;
    }

    try {
      const res = await fetch(`/api/moodboard/booking/${bookingId}/concept`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ conceptKey }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);

      await loadMoodboard();
    } catch (err) {
      alert(err.message || "Không thể chọn concept.");
    }
  }

  // Gắn sự kiện
  function bindEvents() {
    // Mở modal
    document.getElementById("openConceptPickerBtn")?.addEventListener("click", openConceptPicker);
    document.getElementById("openPinModalBtn")?.addEventListener("click", () => {
      document.getElementById("pinPhotoModal").style.display = "flex";
    });
    document.getElementById("openAddShotModalBtn")?.addEventListener("click", () => {
      document.getElementById("addShotModal").style.display = "flex";
    });

    // Đóng modal
    document.getElementById("closeConceptModalBtn")?.addEventListener("click", () => {
      document.getElementById("conceptPickerModal").style.display = "none";
    });
    document.getElementById("closePinModalBtn")?.addEventListener("click", () => {
      document.getElementById("pinPhotoModal").style.display = "none";
    });
    document.getElementById("cancelPinBtn")?.addEventListener("click", () => {
      document.getElementById("pinPhotoModal").style.display = "none";
    });
    document.getElementById("closeAddShotModalBtn")?.addEventListener("click", () => {
      document.getElementById("addShotModal").style.display = "none";
    });
    document.getElementById("cancelAddShotBtn")?.addEventListener("click", () => {
      document.getElementById("addShotModal").style.display = "none";
    });

    // Lắng nghe gõ từ khóa để xem trước ảnh Pinterest tức thì
    const pinUrlInput = document.getElementById("pinPhotoUrl");
    pinUrlInput?.addEventListener("input", (e) => {
      clearTimeout(previewDebounceTimer);
      previewDebounceTimer = setTimeout(() => {
        triggerKeywordPreview(e.target.value);
      }, 250);
    });

    // Click gợi ý nhanh từ khóa trong Modal Ghim ảnh Pinterest
    document.querySelectorAll("#mbPinKeywordTags .mb-tag-chip").forEach((chip) => {
      chip.addEventListener("click", (e) => {
        const kw = e.currentTarget.dataset.kw;
        if (!kw) return;
        document.querySelectorAll("#mbPinKeywordTags .mb-tag-chip").forEach((c) => c.classList.remove("active"));
        e.currentTarget.classList.add("active");
        const urlInput = document.getElementById("pinPhotoUrl");
        const captionInput = document.getElementById("pinPhotoCaption");
        if (urlInput) urlInput.value = kw;
        if (captionInput && !captionInput.value) captionInput.value = kw;
        triggerKeywordPreview(kw);
      });
    });

    // Click gợi ý nhanh dáng chụp trong Modal Thêm góc chụp
    document.querySelectorAll("#mbShotKeywordTags .mb-tag-chip").forEach((chip) => {
      chip.addEventListener("click", async (e) => {
        const kw = e.currentTarget.dataset.kw;
        if (!kw) return;
        document.getElementById("shotTitleInput").value = kw;
        try {
          const res = await fetch(`/api/moodboard/match-keyword?q=${encodeURIComponent(kw)}`);
          const json = await res.json();
          if (res.ok && json.success && json.data) {
            document.getElementById("shotCategoryInput").value = json.data.category || "";
            document.getElementById("shotLensInput").value = json.data.lensTip || "";
            document.getElementById("shotPoseInput").value = json.data.poseTip || "";
          }
        } catch {}
      });
    });

    // Lọc Shot-list
    document.querySelectorAll(".mb-filter-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        document.querySelectorAll(".mb-filter-btn").forEach((b) => b.classList.remove("active"));
        e.currentTarget.classList.add("active");
        activeFilter = e.currentTarget.dataset.filter || "all";
        if (moodboardData) renderShots(moodboardData.shots || []);
      });
    });

    // Tab Concept catalog
    document.querySelectorAll(".mb-tab-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        document.querySelectorAll(".mb-tab-btn").forEach((b) => b.classList.remove("active"));
        e.currentTarget.classList.add("active");
        activeCatalogCat = e.currentTarget.dataset.cat || "all";
        loadConceptsCatalog(activeCatalogCat);
      });
    });
  }

  // Public API cho inline HTML handlers
  window.MoodboardApp = {
    toggleShot,
    submitPinPhoto,
    deletePin,
    submitNewShot,
    chooseConcept,
  };

  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    loadMoodboard();
  });
})();
