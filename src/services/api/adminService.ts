import { apiRequest } from "./apiClient";
import type { AdminMetrics, PhotographerProfile, Booking, BlogPost, BlogCategory } from "../../types";

export const adminService = {
  getDashboard: () =>
    apiRequest<{ metrics: AdminMetrics }>("/admin/dashboard", { method: "GET" }),

  getAnalytics: () =>
    apiRequest<any>("/admin/analytics", { method: "GET" }),

  listPhotographers: (status?: string) => {
    const query = status && status !== "all" ? `?status=${status}` : "";
    return apiRequest<PhotographerProfile[]>(`/admin/photographers${query}`, { method: "GET" });
  },

  updatePhotographerStatus: (id: number, status: "pending" | "active" | "inactive" | "rejected") =>
    apiRequest<{ success: boolean; message: string }>(`/admin/photographers/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  listBookings: (params: { photographerId?: number; status?: string } = {}) => {
    const searchParams = new URLSearchParams();
    if (params.photographerId) searchParams.set("photographerId", String(params.photographerId));
    if (params.status) searchParams.set("status", params.status);
    const query = searchParams.toString();
    return apiRequest<Booking[]>(`/admin/bookings${query ? `?${query}` : ""}`, { method: "GET" });
  },

  listBlogCategories: () =>
    apiRequest<BlogCategory[]>("/admin/blog-categories", { method: "GET" }),

  listBlogs: () =>
    apiRequest<BlogPost[]>("/admin/blogs", { method: "GET" }),

  createBlog: (payload: Partial<BlogPost>) =>
    apiRequest<{ success: boolean; message: string; post: BlogPost }>("/admin/blogs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateBlog: (id: number, payload: Partial<BlogPost>) =>
    apiRequest<{ success: boolean; message: string }>(`/admin/blogs/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteBlog: (id: number) =>
    apiRequest<{ success: boolean; message: string }>(`/admin/blogs/${id}`, {
      method: "DELETE",
    }),
};