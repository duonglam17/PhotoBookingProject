import { apiRequest } from "./apiClient";
import type { Booking, Deliverable } from "../../types";

export interface CreateBookingPayload {
  photographerId: number;
  packageId: number;
  bookingDate: string;
  startTime: string;
  location: string;
  title: string;
  description: string;
  minBudget: number;
  maxBudget: number;
  notes?: string;
  addOns?: string[];
  referenceImage?: string;
}

export interface CancelBookingPayload {
  reason: string;
}

export interface DeliverablesPayload {
  rawPhotosLink?: string;
  editedPhotosLink?: string;
}

export const bookingService = {
  // Khách hàng tạo đơn đặt lịch
  createBooking: (payload: CreateBookingPayload) =>
    apiRequest<Booking>("/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Khách hàng xem danh sách đơn của mình
  getMyBookings: () =>
    apiRequest<Booking[]>("/bookings/mine", {
      method: "GET",
    }),

  // Thợ ảnh xem danh sách đơn được phân công
  getPhotographerBookings: () =>
    apiRequest<Booking[]>("/bookings/photographer/mine", {
      method: "GET",
    }),

  // Thợ ảnh xác nhận buổi chụp
  confirmBooking: (bookingId: number) =>
    apiRequest<{ message: string }>(`/bookings/photographer/${bookingId}/confirm`, {
      method: "PATCH",
    }),

  // Khách hàng hủy đơn đặt lịch (kèm lý do)
  cancelBooking: (bookingId: number, payload: CancelBookingPayload) =>
    apiRequest<{ bookingId: number; status: string; cancellationReason: string; cancelledAt: string }>(
      `/bookings/${bookingId}/cancel`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    ),

  // Thợ ảnh bàn giao link ảnh sản phẩm
  submitDeliverables: (bookingId: number, payload: DeliverablesPayload) =>
    apiRequest<Deliverable>(`/bookings/${bookingId}/deliverables`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Xem link ảnh sản phẩm bàn giao
  getDeliverables: (bookingId: number) =>
    apiRequest<Deliverable[]>(`/bookings/${bookingId}/deliverables`, {
      method: "GET",
    }),
};

