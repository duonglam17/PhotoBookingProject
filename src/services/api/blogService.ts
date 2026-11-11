import { apiRequest } from "./apiClient";
import type { BlogPost, BlogCategory } from "../../types";

export interface BlogListResponse {
  posts: BlogPost[];
  totalPages: number;
  currentPage: number;
}

export const blogService = {
  getPosts: async (category?: string, page = 1, limit = 9): Promise<BlogListResponse> => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (category) params.set("category", category);
    return apiRequest<BlogListResponse>(`/blogs?${params.toString()}`, { method: "GET" });
  },

  getCategories: () =>
    apiRequest<BlogCategory[]>("/blogs/categories", { method: "GET" }),

  getPostBySlug: (slug: string) =>
    apiRequest<BlogPost>(`/blogs/${slug}`, { method: "GET" }),
};

