import type { ApiResponse, ApiError } from "../../types";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || process.env.VITE_API_URL || "http://localhost:5000/api";

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const url = endpoint.startsWith("http") ? endpoint : `${BASE_URL}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const data: ApiResponse<T> = await res.json().catch(() => ({
      success: false,
      message: `Máy chủ phản hồi với mã lỗi HTTP ${res.status}`,
    }));

    if (!res.ok || !data.success) {
      const error: ApiError = {
        success: false,
        message: data.message || "Đã xảy ra lỗi không xác định từ máy chủ.",
        statusCode: res.status,
      };
      throw error;
    }

    return (data.data !== undefined ? data.data : (data as unknown)) as T;
  } catch (err: any) {
    if (err.statusCode) {
      throw err;
    }
    // Lỗi mạng hoặc server không phản hồi
    throw {
      success: false,
      message: "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại kết nối mạng của bạn.",
      statusCode: 0,
    } as ApiError;
  }
}

