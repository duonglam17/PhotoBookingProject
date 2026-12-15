/**
 * Pdun.Foto - Smart Weather & Rescheduling Modal Controller
 * Dùng chung cho trang Lịch đặt của tôi (Khách hàng) & Lịch nhận chụp (Thợ ảnh).
 */
(() => {
  const state = {
    bookingId: null,
    demoRain: false,
    data: null,
    initialized: false,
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

  function formatDateVi(iso) {
    if (!iso) return "—";
    const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleDateString("vi-VN", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${getToken()}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      throw new Error(data.message || data.error || "Thao tác thất bại.");
    }
    return data;
  }

  function ensureModal() {
    if (state.initialized) return;
    state.initialized = true;

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div id="weatherRescheduleModal" class="wr-backdrop" hidden aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="wrModalTitle">
        <div class="wr-dialog">
          <header class="wr-header">
            <div class="wr-header-title">
              <h2 id="wrModalTitle">🌤️ Phân tích Thời tiết & Dời lịch thông minh</h2>
              <p id="wrModalSubline">Đang tải dữ liệu dự báo thời tiết...</p>
            </div>
            <div class="wr-header-tools">
              <button type="button" id="wrDemoRainBtn" class="wr-demo-toggle" title="Bật/tắt giả lập mưa bão >= 70% để kiểm thử & thuyết trình">
                🌧️ Mô phỏng mưa bão (Demo)
              </button>
              <button type="button" id="wrCloseBtn" class="wr-close-btn" aria-label="Đóng">&times;</button>
            </div>
          </header>
          <div id="wrModalBody" class="wr-body">
            <p style="font-size:13.5px; color:#64748b;">Đang gọi Open-Meteo API & tính điểm khung giờ...</p>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const modal = document.getElementById("weatherRescheduleModal");
    document.getElementById("wrCloseBtn").addEventListener("click", close);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal && !modal.hidden) close();
    });

    document.getElementById("wrDemoRainBtn").addEventListener("click", () => {
      state.demoRain = !state.demoRain;
      loadAnalysis();
    });
  }

  async function loadAnalysis() {
    if (!state.bookingId) return;
    const body = document.getElementById("wrModalBody");
    const demoBtn = document.getElementById("wrDemoRainBtn");
    if (demoBtn) {
      demoBtn.classList.toggle("active", state.demoRain);
      demoBtn.textContent = state.demoRain
        ? "☀️ Quay lại dự báo thật"
        : "🌧️ Mô phỏng mưa bão (Demo)";
    }
    body.innerHTML = '<div style="padding:30px; text-align:center; color:#64748b; font-size:13.5px;">⏳ Đang quét dữ liệu thời tiết & lịch trống của nhiếp ảnh gia trong 14 ngày tới...</div>';

    try {
      const qs = state.demoRain ? "?demoRain=1" : "";
      const res = await apiFetch(`/api/bookings/${state.bookingId}/weather-reschedule${qs}`);
      state.data = res.data;
      renderModal();
    } catch (err) {
      body.innerHTML = `<div style="padding:20px; color:#dc2626; font-size:13.5px;"><strong>Không thể phân tích thời tiết:</strong> ${escapeHtml(err.message)}</div>`;
    }
  }

  function renderModal() {
    const data = state.data;
    if (!data) return;

    const b = data.booking;
    const cur = data.currentAssessment;
    const w = cur.weather;
    const stats = data.algorithmStats || {};
    const pending = data.pendingRequest;
    const canModify = ["pending", "confirmed"].includes(b.status);

    document.getElementById("wrModalSubline").innerHTML = `
      Mã đơn <strong>#${escapeHtml(b.bookingCode)}</strong> · ${escapeHtml(formatDateVi(b.bookingDate))} lúc <strong>${escapeHtml(b.startTime)}</strong> · Địa điểm: <strong>${escapeHtml(b.location)}</strong> (${escapeHtml(data.shootType?.label || "")})
    `;

    const sourceLabel = w.source === "open_meteo"
      ? "Open-Meteo Live"
      : (w.source === "demo_simulation" ? "Mô phỏng Demo Mưa bão" : "Ước lượng theo mùa");

    const breakdownHtml = (cur.breakdown || [])
      .map((item) => `<span class="wr-breakdown-chip"><strong>${escapeHtml(item.factor)}:</strong> ${escapeHtml(item.detail)} (${item.impact >= 0 ? `+${item.impact}` : item.impact}đ)</span>`)
      .join("");

    const pendingHtml = pending ? `
      <div class="reschedule-pending-banner">
        <div>
          <strong>🔄 Đang có đề xuất dời lịch chờ xác nhận:</strong>
          ${escapeHtml(pending.requesterName)} đề xuất đổi từ
          <strong>${escapeHtml(formatDateVi(pending.oldDate))} (${escapeHtml(pending.oldTime)})</strong>
          ➜ <strong style="color:#059669;">${escapeHtml(formatDateVi(pending.proposedDate))} (${escapeHtml(pending.proposedTime)})</strong>
          ${pending.suitabilityScore ? ` · Điểm thời tiết: <strong>${pending.suitabilityScore}/100</strong>` : ""}
          ${pending.weatherReason ? `<div style="margin-top:4px; color:#334155;">💬 Lý do: ${escapeHtml(pending.weatherReason)}</div>` : ""}
        </div>
        <div class="reschedule-pending-actions">
          ${pending.isMyRequest ? `
            <span style="font-size:12px; color:#475569; align-self:center;">⏳ Đang chờ đối phương phản hồi...</span>
            <button type="button" class="wr-inline-btn decline" data-wr-respond="cancel" data-wr-id="${pending.rescheduleId}">Thu hồi đề xuất</button>
          ` : `
            <button type="button" class="wr-inline-btn accept" data-wr-respond="accept" data-wr-id="${pending.rescheduleId}">✅ Chấp nhận dời lịch</button>
            <button type="button" class="wr-inline-btn decline" data-wr-respond="decline" data-wr-id="${pending.rescheduleId}">✕ Từ chối</button>
          `}
        </div>
      </div>
    ` : "";

    const suggestions = data.suggestions || [];
    const suggestionsHtml = suggestions.length
      ? suggestions.map((s, idx) => `
          <div class="wr-suggestion-card ${idx === 0 ? "is-top" : ""}">
            <div class="wr-sug-left">
              <div class="wr-sug-top">
                <span class="wr-rank-pill">${idx === 0 ? "#1 Đề xuất tốt nhất" : `#${idx + 1}`}</span>
                <strong>${escapeHtml(formatDateVi(s.date))} · ${escapeHtml(s.time)}</strong>
                ${s.isGoldenHour ? '<span class="wr-golden-pill">✨ Giờ Vàng</span>' : ""}
              </div>
              <div class="wr-sug-details">
                ${escapeHtml(s.reasonSummary)} · Gió ${s.windSpeed} km/h
              </div>
            </div>
            <div class="wr-sug-right">
              <div class="wr-sug-score" title="Điểm tổng hợp thuật toán">${s.recommendScore}/100đ</div>
              ${canModify ? `
                <button type="button"
                  class="wr-propose-btn"
                  data-wr-propose-date="${escapeHtml(s.date)}"
                  data-wr-propose-time="${escapeHtml(s.time)}"
                  data-wr-propose-score="${s.recommendScore}"
                  data-wr-propose-reason="${escapeHtml(cur.shouldReschedule ? `Tránh mưa (${w.rainProbability}%) sang khung giờ đẹp: ${s.reasonSummary}` : `Đề xuất chuyển sang khung giờ lý tưởng: ${s.reasonSummary}`)}">
                  📤 Gửi đề xuất dời lịch
                </button>
              ` : ""}
            </div>
          </div>
        `).join("")
      : '<div style="padding:14px; background:#fff; border:1px dashed #cbd5e1; border-radius:10px; font-size:13px; color:#64748b;">Không tìm thấy khung giờ thay thế khả dụng trong 14 ngày tới (thợ đã kín lịch hoặc thời tiết không thuận lợi).</div>';

    const history = data.history || [];
    const statusLabels = {
      pending: "⏳ Chờ duyệt",
      accepted: "✅ Đã dời lịch",
      declined: "❌ Từ chối",
      cancelled: "Đã thu hồi",
    };

    const body = document.getElementById("wrModalBody");
    body.innerHTML = `
      <div class="wr-current-card risk-${escapeHtml(cur.riskLevel)}">
        <div class="wr-current-top">
          <div class="wr-weather-main">
            <span class="wr-big-icon">${escapeHtml(w.conditionIcon)}</span>
            <div>
              <div class="wr-temp-line">${w.temperature}°C · ${escapeHtml(w.conditionLabel)}</div>
              <div class="wr-meta-row">
                <span>🌧️ Xác suất mưa: <strong>${w.rainProbability}%</strong></span>
                <span>💨 Gió: <strong>${w.windSpeed} km/h</strong></span>
                <span>🌅 Giờ Vàng: <strong>${escapeHtml(cur.goldenHourWindows?.morning)}</strong> & <strong>${escapeHtml(cur.goldenHourWindows?.evening)}</strong></span>
                <span>📡 Nguồn: <strong>${escapeHtml(sourceLabel)}</strong></span>
              </div>
            </div>
          </div>
          <div class="wr-score-box risk-${escapeHtml(cur.riskLevel)}">
            <strong>${cur.weatherScore}/100</strong>
            <span>Điểm thời tiết</span>
          </div>
        </div>
        <div class="wr-risk-banner risk-${escapeHtml(cur.riskLevel)}">
          ${cur.riskLevel === "high" ? "⚠️ " : (cur.riskLevel === "medium" ? "⚡ " : "✅ ")}${escapeHtml(cur.riskLabel)}
        </div>
        <div class="wr-breakdown-row">${breakdownHtml}</div>
      </div>

      ${pendingHtml}

      <div>
        <h3 class="wr-section-title">🤖 Đề xuất khung giờ nắng & thợ rảnh thông minh (14 ngày tới)</h3>
        <div class="wr-algo-stats">
          Đã quét <strong>${stats.checkedSlots || 0}</strong> khung giờ ·
          Loại <strong>${stats.skippedConflicts || 0}</strong> khung trùng lịch/thợ bận ·
          Loại <strong>${stats.skippedBadWeather || 0}</strong> khung nguy cơ mưa
          ➜ Tìm thấy <strong>${stats.safeCandidatesFound || 0}</strong> khung giờ tối ưu (xếp hạng theo Weather Score 75% + Gần lịch cũ 25%)
        </div>
        <div class="wr-suggestions-list">${suggestionsHtml}</div>
      </div>

      ${canModify ? `
        <div class="wr-custom-box">
          <strong style="font-size:13px; color:#1e293b;">📅 Hoặc tự chọn ngày & giờ dời lịch khác:</strong>
          <div class="wr-custom-row">
            <input type="date" id="wrCustomDate" value="${escapeHtml(b.bookingDate)}" />
            <input type="time" id="wrCustomTime" value="${escapeHtml(b.startTime)}" />
            <input type="text" id="wrCustomReason" placeholder="Lý do đề xuất dời lịch..." style="flex:1; min-width:180px;" />
            <button type="button" id="wrSendCustomBtn" class="wr-propose-btn">Gửi đề xuất tùy chỉnh</button>
          </div>
        </div>
      ` : ""}

      ${history.length ? `
        <div>
          <h4 style="margin:0 0 8px; font-size:13px; color:#475569;">Lịch sử đề xuất dời lịch</h4>
          <div style="display:grid; gap:6px;">
            ${history.map((h) => `
              <div class="wr-history-item">
                <span><strong>${escapeHtml(h.requesterName)}</strong>: ${escapeHtml(h.oldDate)} (${escapeHtml(h.oldTime)}) ➜ <strong>${escapeHtml(h.proposedDate)} (${escapeHtml(h.proposedTime)})</strong></span>
                <strong>${statusLabels[h.status] || h.status}</strong>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}
    `;

    bindModalBodyEvents();
  }

  function bindModalBodyEvents() {
    const body = document.getElementById("wrModalBody");
    if (!body) return;

    body.querySelectorAll("[data-wr-propose-date]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const proposedDate = btn.dataset.wrProposeDate;
        const proposedTime = btn.dataset.wrProposeTime;
        const suitabilityScore = Number(btn.dataset.wrProposeScore) || undefined;
        const reason = btn.dataset.wrProposeReason;
        if (!confirm(`Gửi đề xuất dời lịch sang ${formatDateVi(proposedDate)} lúc ${proposedTime}?`)) return;
        btn.disabled = true;
        btn.textContent = "Đang gửi...";
        try {
          const res = await apiFetch(`/api/bookings/${state.bookingId}/reschedule-requests`, {
            method: "POST",
            body: JSON.stringify({ proposedDate, proposedTime, reason, suitabilityScore }),
          });
          alert(res.message || "Đã gửi đề xuất dời lịch!");
          window.dispatchEvent(new CustomEvent("reschedule_changed", { detail: { bookingId: state.bookingId } }));
          await loadAnalysis();
        } catch (err) {
          alert(err.message);
          btn.disabled = false;
          btn.textContent = "📤 Gửi đề xuất dời lịch";
        }
      });
    });

    body.querySelectorAll("[data-wr-respond]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const action = btn.dataset.wrRespond;
        const rescheduleId = Number(btn.dataset.wrId);
        await respond(state.bookingId, rescheduleId, action, btn);
      });
    });

    const customBtn = document.getElementById("wrSendCustomBtn");
    if (customBtn) {
      customBtn.addEventListener("click", async () => {
        const proposedDate = document.getElementById("wrCustomDate")?.value;
        const proposedTime = document.getElementById("wrCustomTime")?.value;
        const reason = document.getElementById("wrCustomReason")?.value.trim() || "Đề xuất điều chỉnh thời gian chụp phù hợp hơn";
        if (!proposedDate || !proposedTime) return alert("Vui lòng chọn ngày và giờ mới.");
        customBtn.disabled = true;
        customBtn.textContent = "Đang kiểm tra & gửi...";
        try {
          const res = await apiFetch(`/api/bookings/${state.bookingId}/reschedule-requests`, {
            method: "POST",
            body: JSON.stringify({ proposedDate, proposedTime, reason }),
          });
          alert(res.message || "Đã gửi đề xuất dời lịch!");
          window.dispatchEvent(new CustomEvent("reschedule_changed", { detail: { bookingId: state.bookingId } }));
          await loadAnalysis();
        } catch (err) {
          alert(err.message);
          customBtn.disabled = false;
          customBtn.textContent = "Gửi đề xuất tùy chỉnh";
        }
      });
    }
  }

  async function respond(bookingId, rescheduleId, action, btn = null) {
    const confirmMessages = {
      accept: "Xác nhận đồng ý dời lịch buổi chụp sang thời gian mới này? Lịch của cả 2 bên sẽ được cập nhật ngay.",
      decline: "Bạn muốn từ chối đề xuất dời lịch và giữ nguyên thời gian chụp cũ?",
      cancel: "Thu hồi đề xuất dời lịch bạn đã gửi?",
    };
    if (!confirm(confirmMessages[action] || "Xác nhận thao tác?")) return false;

    if (btn) btn.disabled = true;
    try {
      const res = await apiFetch(`/api/bookings/${bookingId}/reschedule-requests/${rescheduleId}/respond`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      alert(res.message || "Đã cập nhật trạng thái dời lịch!");
      window.dispatchEvent(new CustomEvent("reschedule_changed", { detail: { bookingId } }));
      if (state.bookingId === Number(bookingId) && !document.getElementById("weatherRescheduleModal")?.hidden) {
        await loadAnalysis();
      }
      return true;
    } catch (err) {
      alert(err.message);
      if (btn) btn.disabled = false;
      return false;
    }
  }

  function open(bookingId, options = {}) {
    ensureModal();
    state.bookingId = Number(bookingId);
    state.demoRain = Boolean(options.demoRain);
    const modal = document.getElementById("weatherRescheduleModal");
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    loadAnalysis();
  }

  function close() {
    const modal = document.getElementById("weatherRescheduleModal");
    if (modal) {
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
    }
    document.body.style.overflow = "";
  }

  async function loadAlerts(perspective = "") {
    const token = getToken();
    if (!token) return { alertsByBookingId: {}, pendingReschedulesByBookingId: {} };
    try {
      const qs = perspective ? `?perspective=${encodeURIComponent(perspective)}` : "";
      const res = await apiFetch(`/api/bookings/weather-alerts${qs}`);
      return res.data || { alertsByBookingId: {}, pendingReschedulesByBookingId: {} };
    } catch (err) {
      return { alertsByBookingId: {}, pendingReschedulesByBookingId: {}, _error: err?.message || "Lỗi kết nối API thời tiết" };
    }
  }

  function renderBadgeHtml(alert, bookingId) {
    if (!alert) return "";
    return `
      <button type="button"
        class="weather-inline-pill risk-${escapeHtml(alert.riskLevel || "low")}"
        data-open-weather-reschedule="${Number(bookingId)}"
        title="${escapeHtml(alert.riskLabel || "Xem phân tích thời tiết & dời lịch thông minh")}">
        <span>${escapeHtml(alert.conditionIcon || "☀️")}</span>
        <span>${Number(alert.temperature) || 26}°C · ${Number(alert.rainProbability) || 0}% mưa</span>
      </button>
    `;
  }

  function renderPendingBannerHtml(pending) {
    if (!pending) return "";
    return `
      <div class="reschedule-pending-banner">
        <div>
          <strong>🔄 Đề xuất dời lịch (${escapeHtml(pending.requesterName)}):</strong>
          ${escapeHtml(formatDateVi(pending.oldDate))} (${escapeHtml(pending.oldTime)})
          ➜ <strong style="color:#047857;">${escapeHtml(formatDateVi(pending.proposedDate))} (${escapeHtml(pending.proposedTime)})</strong>
          ${pending.suitabilityScore ? ` · <strong>${pending.suitabilityScore}/100đ</strong>` : ""}
          ${pending.weatherReason ? `<div style="margin-top:3px; color:#334155;">💬 ${escapeHtml(pending.weatherReason)}</div>` : ""}
        </div>
        <div class="reschedule-pending-actions">
          ${pending.isMyRequest ? `
            <span style="font-size:12px; color:#475569; align-self:center;">⏳ Đang chờ đối phương phản hồi</span>
            <button type="button" class="wr-inline-btn decline" data-reschedule-respond="cancel" data-booking-id="${Number(pending.bookingId)}" data-reschedule-id="${Number(pending.rescheduleId)}">Thu hồi</button>
          ` : `
            <button type="button" class="wr-inline-btn accept" data-reschedule-respond="accept" data-booking-id="${Number(pending.bookingId)}" data-reschedule-id="${Number(pending.rescheduleId)}">✅ Chấp nhận dời lịch</button>
            <button type="button" class="wr-inline-btn decline" data-reschedule-respond="decline" data-booking-id="${Number(pending.bookingId)}" data-reschedule-id="${Number(pending.rescheduleId)}">✕ Từ chối</button>
          `}
        </div>
      </div>
    `;
  }

  function renderOverviewCard(container, { alertsData = {}, bookings = [] } = {}) {
    if (!container) return;
    const alerts = Object.values(alertsData.alertsByBookingId || {});
    const pendingRescheds = Object.values(alertsData.pendingReschedulesByBookingId || {});
    const outlook = alertsData.defaultOutlook || null;
    const highRiskAlerts = alerts.filter((a) => a.riskLevel === "high");

    const dayTilesHtml = (outlook?.days || []).map((d, idx) => `
      <div class="wo-day-tile risk-${escapeHtml(d.riskLevel)}">
        <div class="wo-day-top">
          <span>${idx === 0 ? "Hôm nay" : escapeHtml(formatDateVi(d.date))}</span>
          <span style="font-size:17px;">${escapeHtml(d.conditionIcon)}</span>
        </div>
        <div style="font-size:13px; font-weight:800; color:#0f172a;">${d.temperature}°C · ${d.weatherScore}/100đ</div>
        <div class="wo-day-meta">${escapeHtml(d.conditionLabel)} · Mưa ${d.rainProbability}%</div>
        <div class="wo-day-meta">✨ Giờ Vàng: ${escapeHtml(d.goldenHourWindows?.evening || "16:00-17:40")}</div>
      </div>
    `).join("");

    const activeAnalyzableBookings = (bookings || []).filter((b) =>
      ["pending", "confirmed", "in_progress"].includes(b.status)
    );
    const displayBookings = activeAnalyzableBookings.length
      ? activeAnalyzableBookings.slice(0, 4)
      : (bookings || []).filter((b) => b.status !== "rejected").slice(0, 1);

    const bookingRowsHtml = displayBookings.map((b) => {
      const a = alertsData.alertsByBookingId?.[b.bookingId];
      const pending = alertsData.pendingReschedulesByBookingId?.[b.bookingId];
      const dateStr = String(b.bookingDate || "").slice(0, 10);
      const timeStr = String(b.startTime || "").slice(0, 5);
      const isActive = ["pending", "confirmed", "in_progress"].includes(b.status);
      return `
        <div class="wo-booking-row ${a ? `risk-${escapeHtml(a.riskLevel)}` : ""}">
          <div>
            <strong>#${escapeHtml(b.bookingCode)}</strong> · ${escapeHtml(dateStr)} ${escapeHtml(timeStr)} · ${escapeHtml(b.location || "")}
            ${a
              ? `<span style="margin-left:6px; font-weight:700;">${escapeHtml(a.conditionIcon)} ${a.temperature}°C (${a.rainProbability}% mưa · ${a.weatherScore}/100đ)</span>`
              : `<span style="margin-left:6px; color:#64748b;">(${isActive ? "Bấm để phân tích & dời lịch" : "Đơn gần nhất — xem thử phân tích thuật toán"})</span>`}
            ${pending ? `<div style="margin-top:3px; color:#1d4ed8; font-weight:700;">🔄 Đang chờ duyệt dời sang ${escapeHtml(pending.proposedDate)} (${escapeHtml(pending.proposedTime)})</div>` : ""}
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="wr-inline-btn" style="background:#f0f9ff; color:#0369a1; border-color:#bae6fd;" data-open-weather-reschedule="${Number(b.bookingId)}">
              🌤️ Phân tích & Dời lịch
            </button>
            <button type="button" class="wr-inline-btn" style="background:#fef2f2; color:#b91c1c; border-color:#fecaca;" data-open-weather-demo="${Number(b.bookingId)}">
              🌧️ Demo mưa
            </button>
          </div>
        </div>
      `;
    }).join("");

    container.innerHTML = `
      <div class="weather-overview-card ${highRiskAlerts.length ? "has-risk" : ""}">
        <div class="wo-header">
          <div>
            <h2>🌤️ Trung tâm Phân tích Thời tiết & Dời lịch Thông minh</h2>
            <p>
              ${alertsData._error
                ? `⚠️ Chưa kết nối được API thời tiết (${escapeHtml(alertsData._error)}) — hãy đảm bảo máy chủ đã khởi động lại sau khi cập nhật code.`
                : (highRiskAlerts.length
                  ? `⚠️ Có ${highRiskAlerts.length} buổi chụp sắp tới nguy cơ mưa cao (>=70%) cần xem xét dời lịch!`
                  : (pendingRescheds.length
                    ? `🔄 Có ${pendingRescheds.length} đề xuất dời lịch đang chờ phản hồi.`
                    : `Dự báo Open-Meteo & Giờ Vàng tự động${outlook?.locationResolved ? ` tại ${escapeHtml(outlook.locationResolved)}` : ""} · Thuật toán gợi ý khung giờ nắng đẹp & không trùng lịch.`))}
            </p>
          </div>
          <span style="font-size:11.5px; font-weight:700; padding:5px 10px; border-radius:999px; background:#e0f2fe; color:#0369a1;">
            📡 Open-Meteo + Golden Hour AI
          </span>
        </div>
        ${dayTilesHtml ? `<div class="wo-outlook-grid">${dayTilesHtml}</div>` : ""}
        <div class="wo-bookings-strip">
          ${bookingRowsHtml || `
            <div style="font-size:12.5px; color:#475569;">
              ${bookings.length
                ? "Hiện không có đơn chụp nào ở trạng thái chờ xác nhận/đã xác nhận sắp tới. Khi có đơn mới, nút phân tích thời tiết & mô phỏng dời lịch sẽ tự động xuất hiện tại đây."
                : "Khi có đơn đặt lịch, bạn có thể bấm trực tiếp nút 🌤️ Thời tiết & Dời lịch hoặc dùng chế độ Demo mưa để xem thuật toán đề xuất lịch nắng."}
            </div>
          `}
        </div>
      </div>
    `;
  }

  // Global delegation for weather analysis modal, Demo Rain button, and inline reschedule actions
  document.addEventListener("click", (e) => {
    const openBtn = e.target.closest("[data-open-weather-reschedule]");
    if (openBtn) {
      open(openBtn.dataset.openWeatherReschedule);
      return;
    }

    const demoBtn = e.target.closest("[data-open-weather-demo]");
    if (demoBtn) {
      open(demoBtn.dataset.openWeatherDemo, { demoRain: true });
      return;
    }

    const reschedRespBtn = e.target.closest("[data-reschedule-respond]");
    if (reschedRespBtn) {
      const action = reschedRespBtn.dataset.rescheduleRespond;
      const bId = Number(reschedRespBtn.dataset.bookingId);
      const rId = Number(reschedRespBtn.dataset.rescheduleId);
      respond(bId, rId, action, reschedRespBtn);
    }
  });

  window.WeatherReschedule = {
    open,
    close,
    respond,
    loadAlerts,
    renderBadgeHtml,
    renderPendingBannerHtml,
    renderOverviewCard,
  };
})();
