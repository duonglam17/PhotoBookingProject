import { apiRequest } from "./apiClient";
import type { User } from "../../types";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  token: string;
  user: {
    id: number;
    fullName: string;
    role: "client" | "photographer" | "admin";
    photographerId?: number | null;
  };
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  role: "client" | "photographer";
  dob?: string;
  location?: string;
  experience?: string;
  equipment?: string;
  photoUrls?: string[];
  portfolioUrl?: string;
}

export const authService = {
  login: (payload: LoginPayload) =>
    apiRequest<LoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  register: (payload: RegisterPayload) =>
    apiRequest<{ success: boolean; message: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  requestPasswordReset: (email: string) =>
    apiRequest<{ success: boolean; message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resetPassword: (payload: { email: string; otp: string; newPassword: string }) =>
    apiRequest<{ success: boolean; message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getCurrentUser: () =>
    apiRequest<{ success: boolean; user: User }>("/auth/me", {
      method: "GET",
    }),
};

