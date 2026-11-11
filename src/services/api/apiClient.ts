import type { ApiResponse, ApiError } from "../../types";

const BASE_URL = (import.meta as any).env?.VITE_API_URL || "/api";

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  // Only set Content-Type to JSON if not uploading FormData
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (!isFormData && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (token && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const url = endpoint.startsWith("http")
    ? endpoint
    : `${BASE_URL}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    if (res.status === 401) {
      // Token expired or invalid
      if (typeof window !== "undefined") {
        const hadToken = !!localStorage.getItem("token");
        localStorage.removeItem("token");
        localStorage.removeItem("userRole");
        localStorage.removeItem("userId");
        localStorage.removeItem("userFullName");
        localStorage.removeItem("userEmail");
        if (hadToken && !window.location.pathname.includes("/auth")) {
          // Trigger a custom event for auth listeners
          window.dispatchEvent(new Event("auth:logout"));
        }
      }
    }

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const error: ApiError = {
        success: false,
        message: data?.message || data?.error || `Lỗi máy chủ (${res.status})`,
        statusCode: res.status,
      };
      throw error;
    }

    if (data && typeof data === "object") {
      if ("success" in data && !data.success) {
        const error: ApiError = {
          success: false,
          message: data.message || "Đã xảy ra lỗi không xác định.",
          statusCode: res.status,
        };
        throw error;
      }
      if ("data" in data && data.data !== undefined) {
        return data.data as T;
      }
    }

    return (data as unknown) as T;
  } catch (err: any) {
    if (err && (err.statusCode !== undefined || err.message)) {
      throw err;
    }
    throw {
      success: false,
      message: "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại kết nối mạng của bạn.",
      statusCode: 0,
    } as ApiError;
  }
}
