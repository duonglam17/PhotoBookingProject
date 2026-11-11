import { apiRequest } from "./apiClient";
import type { PhotographerProfile, Review } from "../../types";

export interface PhotographerQueryParams {
  page?: number;
  limit?: number;
  sort?: string;
  search?: string;
  location?: string;
  experience?: string;
  gender?: string;
  workStyle?: string;
  languages?: string[];
  specialties?: string[];
}

export interface PhotographerListResponse {
  data: PhotographerProfile[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const photographerService = {
  getPhotographers: async (params: PhotographerQueryParams = {}): Promise<PhotographerListResponse> => {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set("page", String(params.page));
    if (params.limit) searchParams.set("limit", String(params.limit));
    if (params.sort) searchParams.set("sort", params.sort);
    if (params.search) searchParams.set("search", params.search);
    if (params.location) searchParams.set("location", params.location);
    if (params.experience) searchParams.set("experience", params.experience);
    if (params.gender) searchParams.set("gender", params.gender);
    if (params.workStyle) searchParams.set("workStyle", params.workStyle);
    if (params.languages?.length) searchParams.set("languages", params.languages.join(","));
    if (params.specialties?.length) searchParams.set("specialties", params.specialties.join(","));

    const query = searchParams.toString();
    const endpoint = query ? `/photographers?${query}` : "/photographers";
    
    // Server returns { success: true, data: [...], pagination: { ... } }
    // apiRequest unwraps data.data or returns the root object
    const res = await apiRequest<any>(endpoint, { method: "GET" });
    if (Array.isArray(res)) {
      return {
        data: res,
        pagination: { page: params.page || 1, limit: params.limit || 12, total: res.length, totalPages: 1 },
      };
    }
    if (res && res.data && Array.isArray(res.data)) {
      return {
        data: res.data,
        pagination: res.pagination || { page: 1, limit: 12, total: res.data.length, totalPages: 1 },
      };
    }
    return {
      data: res || [],
      pagination: { page: 1, limit: 12, total: (res || []).length, totalPages: 1 },
    };
  },

  getPhotographerById: (id: number | string) =>
    apiRequest<PhotographerProfile>(`/photographers/${id}`, { method: "GET" }),

  getOwnProfile: () =>
    apiRequest<PhotographerProfile>("/photographers/me", { method: "GET" }),

  updateOwnProfile: (payload: Partial<PhotographerProfile>) =>
    apiRequest<{ success: boolean; message: string }>("/photographers/me", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  getReviews: (id: number | string) =>
    apiRequest<Review[]>(`/photographers/${id}/reviews`, { method: "GET" }),

  createReview: (id: number | string, payload: { rating: number; comment: string; bookingId?: number }) =>
    apiRequest<Review>(`/photographers/${id}/reviews`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

