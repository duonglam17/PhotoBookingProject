export type UserRole = "client" | "photographer" | "admin";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled";

export interface User {
  userId: number;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  createdAt?: string;
}

export interface PhotographerProfile {
  photographerId: number;
  userId: number;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  experience: string;
  equipment: string;
  portfolioUrl?: string;
  status: "pending" | "active" | "inactive";
  gender?: string;
  avgRating?: number;
  reviewCount?: number;
  startingPrice?: number;
  photos?: string[];
}

export interface Package {
  packageId: number;
  serviceId: number;
  packageName: string;
  price: number;
  durationMinutes: number;
  maxEditedPhotos: number;
  deliverablesDescription?: string;
  isActive: boolean;
}

export interface Booking {
  bookingId: number;
  bookingCode: string;
  userId: number;
  packageId: number;
  photographerId: number;
  photographerName?: string;
  clientName?: string;
  clientPhone?: string;
  packageName?: string;
  price?: number;
  bookingDate: string; // YYYY-MM-DD
  startTime: string;   // HH:mm:ss
  location: string;
  status: BookingStatus;
  notes?: string;
  cancellationReason?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  createdAt: string;
}

export interface Deliverable {
  deliverableId: number;
  bookingId: number;
  rawPhotosLink?: string | null;
  editedPhotosLink?: string | null;
  deliveredAt: string;
}

export interface Review {
  reviewId: number;
  bookingId?: number;
  photographerId: number;
  userId?: number;
  clientName: string;
  rating: number; // 1-5
  comment: string;
  createdAt: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
}

export interface ApiError {
  success: false;
  message: string;
  statusCode?: number;
}

