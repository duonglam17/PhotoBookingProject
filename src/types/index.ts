export type UserRole = "client" | "photographer" | "admin";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled";

export interface User {
  id?: number;
  userId?: number;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  photographerId?: number | null;
  createdAt?: string;
}

export interface PhotographerProfile {
  id?: number;
  photographerId?: number;
  userId?: number;
  name?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string | string[];
  locations?: string[] | string;
  experience?: string;
  equipment?: string;
  portfolioUrl?: string;
  avatar?: string;
  cover?: string;
  bio?: string;
  specialties?: string;
  languages?: string;
  workStyle?: string;
  status?: "pending" | "active" | "inactive" | "rejected";
  gender?: string;
  rating?: number;
  avgRating?: number;
  reviewCount?: number;
  bookingCount?: number;
  startingPrice?: number;
  isVerified?: boolean;
  photos?: string[];
  dob?: string;
}

export interface Package {
  id?: number;
  packageId?: number;
  serviceId?: number;
  serviceName?: string;
  name?: string;
  packageName?: string;
  price: number;
  durationMinutes: number;
  maxEditedPhotos: number;
  deliverablesDescription?: string;
  isActive?: boolean;
}

export interface Booking {
  id?: number;
  bookingId: number;
  bookingCode: string;
  userId?: number;
  packageId?: number;
  photographerId?: number;
  photographerName?: string;
  clientName?: string;
  clientPhone?: string;
  clientEmail?: string;
  packageName?: string;
  packagePrice?: number;
  price?: number;
  bookingDate: string; // YYYY-MM-DD
  startTime: string;   // HH:mm:ss
  location: string;
  status: BookingStatus;
  notes?: string;
  title?: string;
  description?: string;
  minBudget?: number;
  maxBudget?: number;
  referenceImage?: string;
  cancellationReason?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  createdAt: string;
}

export interface Deliverable {
  deliverableId?: number;
  id?: number;
  bookingId: number;
  rawPhotosLink?: string | null;
  editedPhotosLink?: string | null;
  deliveredAt?: string;
  createdAt?: string;
}

export interface Review {
  reviewId?: number;
  id?: number;
  bookingId?: number;
  photographerId: number;
  userId?: number;
  clientName?: string;
  rating: number; // 1-5
  comment: string;
  createdAt?: string;
}

export interface BlogPost {
  post_id?: number;
  id?: number;
  title: string;
  slug: string;
  excerpt?: string;
  content: string;
  feature_image?: string;
  category_id?: number;
  category_name?: string;
  category_slug?: string;
  author_name?: string;
  reading_time?: string;
  views_count?: number;
  status: "draft" | "published";
  created_at?: string;
  updated_at?: string;
}

export interface BlogCategory {
  category_id: number;
  id?: number;
  name: string;
  slug: string;
  post_count?: number;
}

export interface AdminMetrics {
  totalPhotographers: number;
  pendingPhotographers: number;
  activePhotographers: number;
  totalBookings: number;
  completedBookings: number;
  totalClients: number;
  totalViews?: number;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiError {
  success: false;
  message: string;
  statusCode?: number;
}
