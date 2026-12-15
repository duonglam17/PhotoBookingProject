/**
 * public/js/common/api-client.js
 * Tiện ích gọi API & bảo mật dùng chung cho toàn bộ Frontend:
 * - Tự động đính kèm Authorization Bearer token
 * - Xử lý thống nhất lỗi 401 (phiên hết hạn)
 * - Cung cấp escapeHtml chống XSS
 */
(function (global) {
  "use strict";

  function getToken() {
    return localStorage.getItem("token") || "";
  }

  function getAuthHeaders(extra = {}) {
    const token = getToken();
    const headers = { ...extra };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  async function request(url, options = {}) {
    const {
      method = "GET",
      body = undefined,
      headers = {},
      redirectOn401 = false,
      signal = undefined,
    } = options;

    const finalHeaders = getAuthHeaders(headers);
    const fetchOpts = { method, headers: finalHeaders, signal };

    if (body !== undefined) {
      if (body instanceof FormData) {
        fetchOpts.body = body;
      } else {
        finalHeaders["Content-Type"] = finalHeaders["Content-Type"] || "application/json";
        fetchOpts.body = typeof body === "string" ? body : JSON.stringify(body);
      }
    }

    const res = await fetch(url, fetchOpts);
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (res.status === 401 && redirectOn401) {
      localStorage.removeItem("token");
      window.location.href = `/pages/auth.html?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      throw new Error((data && (data.message || data.error)) || "Phiên đăng nhập đã hết hạn.");
    }

    if (!res.ok) {
      const err = new Error((data && (data.message || data.error)) || `Lỗi HTTP ${res.status}`);
      err.status = res.status;
      err.payload = data;
      throw err;
    }

    return data;
  }

  global.ApiClient = {
    getToken,
    getAuthHeaders,
    escapeHtml,
    request,
    get: (url, opts) => request(url, { ...opts, method: "GET" }),
    post: (url, body, opts) => request(url, { ...opts, method: "POST", body }),
    patch: (url, body, opts) => request(url, { ...opts, method: "PATCH", body }),
    del: (url, opts) => request(url, { ...opts, method: "DELETE" }),
  };
})(window);
