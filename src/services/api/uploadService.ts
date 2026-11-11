import { apiRequest } from "./apiClient";

export const uploadService = {
  uploadImage: async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("image", file);

    const res = await apiRequest<{ message: string; url: string }>("/upload", {
      method: "POST",
      body: formData,
    });

    if (!res.url) {
      throw new Error("Không nhận được đường dẫn ảnh từ máy chủ.");
    }
    return res.url;
  },
};

