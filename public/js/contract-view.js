/**
 * public/js/contract-view.js
 * Logic giao diện Hợp Đồng Dịch Vụ Nhiếp Ảnh & Bảng Ký Tên Số (Digital Signature Pad).
 */

(function () {
  "use strict";

  let currentContract = null;
  let currentColor = "#1e3a8a";
  let isDrawing = false;
  let hasDrawn = false;
  let canvas, ctx;

  const params = new URLSearchParams(window.location.search);
  const bookingId = params.get("bookingId");
  const contractCode = params.get("code");
  const isPrintMode = params.get("mode") === "print";

  function getToken() {
    return localStorage.getItem("token") || "";
  }

  function getAuthHeaders() {
    const token = getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  function formatVnd(num) {
    return Number(num || 0).toLocaleString("vi-VN");
  }

  function formatDate(iso) {
    if (!iso) return "";
    try {
      const d = new Date(iso);
      return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} - ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    } catch {
      return String(iso);
    }
  }

  // 1. Tải dữ liệu hợp đồng
  async function loadContract() {
    try {
      let url = "";
      let options = { headers: {} };

      if (bookingId) {
        url = `/api/contracts/booking/${bookingId}`;
        options.headers = getAuthHeaders();
      } else if (contractCode) {
        // Nếu có token thì thử gọi qua booking hoặc public
        url = `/api/contracts/${encodeURIComponent(contractCode)}/public`;
      } else {
        alert("Thiếu mã đơn đặt lịch hoặc mã hợp đồng để tra cứu.");
        return;
      }

      const res = await fetch(url, options);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Không thể tải thông tin hợp đồng.");
      }

      currentContract = json.data;
      renderContract(currentContract);

      if (isPrintMode) {
        setTimeout(() => window.print(), 500);
      }
    } catch (err) {
      console.error("Lỗi tải hợp đồng:", err);
      document.getElementById("contractStatusText").textContent = "Lỗi tải hợp đồng";
      alert(err.message || "Không thể tải thông tin hợp đồng lúc này.");
    }
  }

  // 2. Render dữ liệu hợp đồng lên trang
  function renderContract(c) {
    const isPublic = !c.signatures || !c.viewerRole;
    document.title = `${c.contractTitle || "Hợp Đồng"} | Pdun.Foto`;

    document.getElementById("contractCode").textContent = c.contractCode;
    document.getElementById("footerContractCode").textContent = c.contractCode;
    document.getElementById("contractTitle").textContent = c.contractTitle;

    // Trạng thái hợp đồng
    const statusBadge = document.getElementById("contractStatusBadge");
    const statusText = document.getElementById("contractStatusText");
    statusBadge.className = "ct-status-pill";

    if (c.contractStatus === "fully_signed" || c.isFullySigned) {
      statusBadge.classList.add("status-signed");
      statusText.textContent = "✓ ĐÃ HOÀN TẤT KÝ KẾT (CÓ HIỆU LỰC PHÁP LÝ)";
    } else if (c.contractStatus === "waiting_client") {
      statusBadge.classList.add("status-waiting");
      statusText.textContent = "⏳ Đang chờ Khách hàng ký tên";
    } else if (c.contractStatus === "waiting_photographer") {
      statusBadge.classList.add("status-waiting");
      statusText.textContent = "⏳ Đang chờ Thợ ảnh ký tên";
    } else {
      statusBadge.classList.add("status-draft");
      statusText.textContent = "📝 Bản nháp hợp đồng";
    }

    // Thông tin bên A & bên B
    const clientSig = c.signatures ? c.signatures.client : {};
    const photoSig = c.signatures ? c.signatures.photographer : {};

    document.getElementById("clientName").textContent = clientSig.name || c.clientName || "Khách hàng";
    document.getElementById("clientPhone").textContent = clientSig.phone || "---";
    document.getElementById("clientEmail").textContent = clientSig.email || "---";

    document.getElementById("photographerName").textContent = photoSig.name || c.photographerName || "Nhiếp ảnh gia";
    document.getElementById("photographerPhone").textContent = photoSig.phone || "---";
    document.getElementById("photographerEmail").textContent = photoSig.email || "---";
    document.getElementById("photographerLocation").textContent = photoSig.location || "Toàn quốc";

    // Tóm tắt dịch vụ
    const b = c.booking || {};
    const pkgSnap = b.packageSnapshot || {};
    document.getElementById("summaryPackage").textContent = b.packageName || c.packageName || pkgSnap.packageName || "Gói dịch vụ";
    document.getElementById("summaryDuration").textContent = `${pkgSnap.durationMinutes || 120} phút`;
    document.getElementById("summaryDateTime").textContent = `${b.startTime || c.startTime || ""} ngày ${b.bookingDate || c.bookingDate || ""}`;
    document.getElementById("summaryLocation").textContent = b.location || c.location || "Theo thỏa thuận";
    document.getElementById("summaryPrice").textContent = `${formatVnd(pkgSnap.price || 0)} VNĐ`;
    document.getElementById("summaryPhotos").textContent = `${pkgSnap.maxEditedPhotos || 10} ảnh chỉnh sửa`;
    document.getElementById("summaryDeposit").textContent = `${formatVnd(pkgSnap.depositAmount || 0)} VNĐ`;
    document.getElementById("summaryRemaining").textContent = `${formatVnd(pkgSnap.remainingAmount || 0)} VNĐ`;

    // Quyền riêng tư & Bảo mật
    const privacyBanner = document.getElementById("privacyBanner");
    const privacyText = document.getElementById("privacyTextDisplay");
    const privacyToggleWrap = document.getElementById("privacyToggleWrapper");
    const privacyCheckbox = document.getElementById("allowCommercialCheckbox");

    if (c.allowCommercialUse) {
      privacyBanner.classList.add("commercial-allowed");
      privacyText.innerHTML = `<strong>Cho phép quảng bá:</strong> Khách hàng đồng ý cho phép Thợ ảnh sử dụng một số ảnh đẹp của buổi chụp để đăng tải lên Portfolio và trang cá nhân nhằm mục đích quảng bá tác phẩm nghệ thuật.`;
      if (privacyCheckbox) privacyCheckbox.checked = true;
    } else {
      privacyBanner.classList.remove("commercial-allowed");
      privacyText.innerHTML = `<strong>BẢO MẬT TUYỆT ĐỐI HÌNH ẢNH:</strong> Thợ ảnh cam kết giữ bí mật toàn bộ hình ảnh của buổi chụp; tuyệt đối <strong>KHÔNG</strong> đăng tải lên bất kỳ trang mạng xã hội hay phương tiện truyền thông nào khi chưa có sự đồng ý của khách hàng.`;
      if (privacyCheckbox) privacyCheckbox.checked = false;
    }

    // Nếu người xem là Bên A (Khách) và hợp đồng chưa khóa thì cho phép điều chỉnh
    if (c.viewerRole === "client" && c.contractStatus !== "fully_signed") {
      privacyToggleWrap.style.display = "flex";
    }

    // Nội dung điều khoản chi tiết
    document.getElementById("termsContentDisplay").textContent = c.termsContent || "";

    // Chữ ký Bên A
    const clientBox = document.getElementById("clientSignBox");
    const clientPlaceholder = document.getElementById("clientSignPlaceholder");
    const clientPreview = document.getElementById("clientSignedPreview");
    const clientTriggerBtn = document.getElementById("clientSignTriggerBtn");

    if (clientSig.isSigned || c.clientSignedAt) {
      clientPlaceholder.style.display = "none";
      clientPreview.style.display = "block";
      document.getElementById("clientSignatureImg").src = clientSig.signatureData || (c.signatures && c.signatures.clientSignature) || "";
      document.getElementById("clientSignerName").textContent = clientSig.name || c.clientName;
      document.getElementById("clientSignedDate").textContent = `Đã ký số: ${formatDate(clientSig.signedAt || c.clientSignedAt)}`;
    } else {
      clientPlaceholder.style.display = "flex";
      clientPreview.style.display = "none";
      if (c.viewerRole === "client") {
        clientTriggerBtn.style.display = "inline-block";
      }
    }

    // Chữ ký Bên B
    const photoPlaceholder = document.getElementById("photographerSignPlaceholder");
    const photoPreview = document.getElementById("photographerSignedPreview");
    const photoTriggerBtn = document.getElementById("photographerSignTriggerBtn");

    if (photoSig.isSigned || c.photographerSignedAt) {
      photoPlaceholder.style.display = "none";
      photoPreview.style.display = "block";
      document.getElementById("photographerSignatureImg").src = photoSig.signatureData || (c.signatures && c.signatures.photographerSignature) || "";
      document.getElementById("photographerSignerName").textContent = photoSig.name || c.photographerName;
      document.getElementById("photographerSignedDate").textContent = `Đã ký số: ${formatDate(photoSig.signedAt || c.photographerSignedAt)}`;
    } else {
      photoPlaceholder.style.display = "flex";
      photoPreview.style.display = "none";
      if (c.viewerRole === "photographer") {
        photoTriggerBtn.style.display = "inline-block";
      }
    }

    // Mộc dấu đỏ điện tử & Mã băm SHA-256
    const sealWrap = document.getElementById("officialSealWrap");
    if (c.contractStatus === "fully_signed" || c.isFullySigned) {
      sealWrap.style.display = "flex";
      document.getElementById("sealSignedDate").textContent = formatDate(photoSig.signedAt || c.photographerSignedAt || new Date()).split(" - ")[1] || "VERIFIED";
      document.getElementById("verificationHashCode").textContent = c.verificationHash || "SECURE-HASH-VERIFIED";
    } else {
      sealWrap.style.display = "none";
    }

    // Mã QR Code
    if (c.qrDataUrl) {
      document.getElementById("contractQrCodeImg").src = c.qrDataUrl;
    }

    // Nút Ký tên nổi bật trên Toolbar
    const openSignBtn = document.getElementById("openSignBtn");
    const canSign = (c.viewerRole === "client" && !clientSig.isSigned) || (c.viewerRole === "photographer" && !photoSig.isSigned);
    if (canSign && c.contractStatus !== "fully_signed") {
      openSignBtn.style.display = "inline-flex";
    } else {
      openSignBtn.style.display = "none";
    }
  }

  // 3. Khởi tạo Canvas Ký Tên Số (Digital Signature Pad)
  function initSignaturePad() {
    canvas = document.getElementById("signatureCanvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");

    // Chuẩn hóa kích thước thực của canvas
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width || 560;
    canvas.height = 220;

    ctx.strokeStyle = currentColor;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    function getCoords(e) {
      const r = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: clientX - r.left,
        y: clientY - r.top,
      };
    }

    function startDraw(e) {
      isDrawing = true;
      hasDrawn = true;
      const coords = getCoords(e);
      ctx.beginPath();
      ctx.moveTo(coords.x, coords.y);
      if (e.cancelable && e.touches) e.preventDefault();
    }

    function draw(e) {
      if (!isDrawing) return;
      const coords = getCoords(e);
      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();
      if (e.cancelable && e.touches) e.preventDefault();
    }

    function stopDraw() {
      if (isDrawing) {
        ctx.closePath();
        isDrawing = false;
      }
    }

    canvas.addEventListener("mousedown", startDraw);
    canvas.addEventListener("mousemove", draw);
    window.addEventListener("mouseup", stopDraw);

    canvas.addEventListener("touchstart", startDraw, { passive: false });
    canvas.addEventListener("touchmove", draw, { passive: false });
    window.addEventListener("touchend", stopDraw);
  }

  function clearCanvas() {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasDrawn = false;
  }

  // 4. Mở modal ký tên
  function openSignatureModal() {
    const modal = document.getElementById("signatureModal");
    modal.style.display = "flex";
    setTimeout(() => {
      initSignaturePad();
      clearCanvas();
    }, 50);

    const privacyOpt = document.getElementById("signModalPrivacyOpt");
    const modalCheckbox = document.getElementById("modalAllowCommercialCheckbox");
    if (currentContract && currentContract.viewerRole === "client") {
      privacyOpt.style.display = "block";
      modalCheckbox.checked = Boolean(currentContract.allowCommercialUse);
    } else {
      privacyOpt.style.display = "none";
    }
  }

  function closeSignatureModal() {
    document.getElementById("signatureModal").style.display = "none";
  }

  // 5. Gửi chữ ký lên máy chủ
  async function submitSignature() {
    if (!hasDrawn) {
      alert("Vui lòng ký tên vào khung chữ nhật trước khi xác nhận!");
      return;
    }

    const signatureData = canvas.toDataURL("image/png");
    const modalCheckbox = document.getElementById("modalAllowCommercialCheckbox");
    const isClient = currentContract && currentContract.viewerRole === "client";

    const payload = {
      signatureData,
    };
    if (isClient) {
      payload.allowCommercialUse = modalCheckbox.checked;
    }

    try {
      const res = await fetch(`/api/contracts/${currentContract.contractId}/sign`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Lỗi ký hợp đồng.");
      }

      alert(json.message || "Ký tên số thành công!");
      closeSignatureModal();
      await loadContract();
    } catch (err) {
      console.error("Lỗi ký tên:", err);
      alert(err.message || "Không thể lưu chữ ký lúc này.");
    }
  }

  // 6. Lưu tùy chọn bảo mật riêng tư
  async function savePrivacyOption() {
    const checkbox = document.getElementById("allowCommercialCheckbox");
    const allowCommercialUse = checkbox.checked;

    try {
      const res = await fetch(`/api/contracts/${currentContract.contractId}/terms`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({ allowCommercialUse }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Không thể cập nhật tùy chọn bảo mật.");
      }

      alert(json.message || "Đã lưu tùy chọn bảo mật thành công!");
      await loadContract();
    } catch (err) {
      console.error("Lỗi cập nhật bảo mật:", err);
      alert(err.message || "Không thể lưu lúc này.");
    }
  }

  // 7. Gắn sự kiện giao diện
  function bindEvents() {
    document.getElementById("openSignBtn")?.addEventListener("click", openSignatureModal);
    document.getElementById("clientSignTriggerBtn")?.addEventListener("click", openSignatureModal);
    document.getElementById("photographerSignTriggerBtn")?.addEventListener("click", openSignatureModal);

    document.getElementById("closeSignModalBtn")?.addEventListener("click", closeSignatureModal);
    document.getElementById("cancelSignBtn")?.addEventListener("click", closeSignatureModal);
    document.getElementById("clearPadBtn")?.addEventListener("click", clearCanvas);
    document.getElementById("confirmSignatureBtn")?.addEventListener("click", submitSignature);

    document.getElementById("savePrivacyBtn")?.addEventListener("click", savePrivacyOption);

    // Đổi màu bút
    document.querySelectorAll(".ct-pen-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        document.querySelectorAll(".ct-pen-btn").forEach((b) => b.classList.remove("active"));
        const target = e.currentTarget;
        target.classList.add("active");
        currentColor = target.dataset.color || "#1e3a8a";
        if (ctx) ctx.strokeStyle = currentColor;
      });
    });

    // In hợp đồng
    document.getElementById("printBtn")?.addEventListener("click", () => {
      window.print();
    });

    // Sao chép link tra cứu
    document.getElementById("copyLinkBtn")?.addEventListener("click", () => {
      const url = currentContract?.publicUrl || window.location.href;
      navigator.clipboard.writeText(url).then(() => {
        alert("Đã sao chép liên kết tra cứu hợp đồng vào bộ nhớ tạm!");
      }).catch(() => {
        prompt("Sao chép liên kết này:", url);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    loadContract();
  });
})();
