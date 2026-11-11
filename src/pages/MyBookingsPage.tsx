import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { bookingService } from "../services/api";
import type { Booking, Deliverable } from "../types";
import { Button } from "../components/atoms/Button";
import { Badge } from "../components/atoms/Badge";
import { Skeleton } from "../components/atoms/Skeleton";
import { EmptyState } from "../components/molecules/EmptyState";
import { NetworkStateBoundary } from "../components/molecules/NetworkStateBoundary";
import { BookingCard } from "../components/organisms/BookingCard";
import { CancelBookingModal } from "../components/organisms/CancelBookingModal";
import { DeliverablesModal } from "../components/organisms/DeliverablesModal";

export const MyBookingsPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cancel Modal state
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [selectedBookingForCancel, setSelectedBookingForCancel] = useState<Booking | null>(null);
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Deliverables Modal state
  const [isDeliverModalOpen, setIsDeliverModalOpen] = useState(false);
  const [selectedBookingForDeliver, setSelectedBookingForDeliver] = useState<Booking | null>(null);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [loadingDeliverables, setLoadingDeliverables] = useState(false);

  const fetchBookings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await bookingService.getMyBookings();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || "Không thể tải danh sách đơn đặt lịch.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/auth");
      return;
    }
    fetchBookings();
  }, [isAuthenticated, navigate, fetchBookings]);

  const handleOpenCancel = (booking: Booking) => {
    setSelectedBookingForCancel(booking);
    setIsCancelModalOpen(true);
  };

  const handleConfirmCancel = async (reason: string) => {
    if (!selectedBookingForCancel) return;
    setSubmittingCancel(true);
    try {
      await bookingService.cancelBooking(selectedBookingForCancel.bookingId, { reason });
      setIsCancelModalOpen(false);
      fetchBookings();
    } catch (err: any) {
      alert(err.message || "Không thể hủy lịch chụp.");
    } finally {
      setSubmittingCancel(false);
    }
  };

  const handleOpenDeliverables = async (booking: Booking) => {
    setSelectedBookingForDeliver(booking);
    setIsDeliverModalOpen(true);
    setLoadingDeliverables(true);
    try {
      const data = await bookingService.getDeliverables(booking.bookingId);
      setDeliverables(Array.isArray(data) ? data : []);
    } catch (err) {
      setDeliverables([]);
    } finally {
      setLoadingDeliverables(false);
    }
  };

  const filteredBookings = bookings.filter((b) => {
    if (filterStatus === "all") return true;
    return b.status === filterStatus;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <Badge variant="primary" size="sm" className="mb-2">
            Khách hàng
          </Badge>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            Lịch Đặt Chụp Của Tôi
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi trạng thái buổi chụp, hủy lịch hoặc tải link ảnh đã qua chỉnh sửa.
          </p>
        </div>

        <Link to="/booking">
          <Button variant="primary" size="sm" className="bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-md shadow-orange-600/20">
            ＋ Đặt lịch mới
          </Button>
        </Link>
      </div>

      {/* Tabs & View Mode */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold overflow-x-auto max-w-full">
          {[
            { id: "all", label: "Tất cả" },
            { id: "pending", label: "Chờ xác nhận" },
            { id: "confirmed", label: "Đã xác nhận" },
            { id: "completed", label: "Hoàn tất" },
            { id: "cancelled", label: "Đã hủy" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                filterStatus === tab.id
                  ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm font-bold"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* View mode toggle */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all ${
              viewMode === "list" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm" : "text-slate-500"
            }`}
          >
            📋 Danh sách
          </button>
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            className={`px-2.5 py-1.5 rounded-lg font-semibold transition-all ${
              viewMode === "calendar" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm" : "text-slate-500"
            }`}
          >
            📅 Lịch biểu
          </button>
        </div>
      </div>

      {/* Network State Boundary */}
      <NetworkStateBoundary
        isLoading={isLoading}
        error={error}
        isEmpty={filteredBookings.length === 0}
        onRetry={fetchBookings}
        loadingFallback={
          <div className="space-y-4">
            <Skeleton height={120} className="w-full rounded-2xl" />
            <Skeleton height={120} className="w-full rounded-2xl" />
            <Skeleton height={120} className="w-full rounded-2xl" />
          </div>
        }
        emptyFallback={
          <EmptyState
            type="first-use"
            title="Bạn chưa có lịch chụp nào ở trạng thái này"
            description="Hãy khám phá các nhiếp ảnh gia hàng đầu và đặt lịch chụp cho bạn ngay hôm nay!"
            actionLabel="Tìm nhiếp ảnh gia ngay"
            onAction={() => navigate("/photographers")}
          />
        }
      >
        {viewMode === "list" ? (
          <div className="space-y-4">
            {filteredBookings.map((b) => (
              <BookingCard
                key={b.bookingId}
                booking={b}
                onCancelClick={handleOpenCancel}
                onViewDeliverables={handleOpenDeliverables}
              />
            ))}
          </div>
        ) : (
          /* Calendar Schedule View */
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Lịch trình các buổi chụp của bạn
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {filteredBookings.map((b) => (
                <div
                  key={b.bookingId}
                  className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-orange-600 font-mono">{b.bookingCode}</span>
                    <Badge variant={b.status === "confirmed" ? "success" : b.status === "cancelled" ? "danger" : "warning"} size="sm">
                      {b.status}
                    </Badge>
                  </div>
                  <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 truncate">
                    {b.packageName || "Gói chụp"}
                  </h4>
                  <div className="text-xs text-slate-500">
                    <p>📅 {b.bookingDate} lúc {b.startTime?.slice(0, 5)}</p>
                    <p className="truncate">📍 {b.location}</p>
                    <p>📷 Thợ: {b.photographerName || "Chuyên gia PDUN"}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </NetworkStateBoundary>

      {/* Cancel Modal */}
      <CancelBookingModal
        isOpen={isCancelModalOpen}
        bookingCode={selectedBookingForCancel?.bookingCode || ""}
        isSubmitting={submittingCancel}
        onClose={() => setIsCancelModalOpen(false)}
        onConfirmCancel={handleConfirmCancel}
      />

      {/* Deliverables Modal */}
      <DeliverablesModal
        isOpen={isDeliverModalOpen}
        bookingCode={selectedBookingForDeliver?.bookingCode || ""}
        isPhotographer={false}
        deliverables={deliverables}
        onClose={() => setIsDeliverModalOpen(false)}
      />
    </div>
  );
};

