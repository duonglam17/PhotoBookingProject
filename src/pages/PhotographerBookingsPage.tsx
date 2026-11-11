import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { bookingService } from "../services/api";
import type { Booking, Deliverable } from "../types";
import { Button } from "../components/atoms/Button";
import { Badge } from "../components/atoms/Badge";
import { Skeleton } from "../components/atoms/Skeleton";
import { EmptyState } from "../components/molecules/EmptyState";
import { NetworkStateBoundary } from "../components/molecules/NetworkStateBoundary";
import { BookingCard } from "../components/organisms/BookingCard";
import { DeliverablesModal } from "../components/organisms/DeliverablesModal";

export const PhotographerBookingsPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [activeTab, setActiveTab] = useState<"pending" | "confirmed" | "completed">("pending");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  // Deliverables submission state
  const [deliverModalBooking, setDeliverModalBooking] = useState<Booking | null>(null);
  const [deliverables, setDeliverables] = useState<Deliverable[]>([]);
  const [isDeliverModalOpen, setIsDeliverModalOpen] = useState(false);

  // Deliver submission form
  const [rawLink, setRawLink] = useState("");
  const [editedLink, setEditedLink] = useState("");
  const [submittingDeliver, setSubmittingDeliver] = useState(false);

  const fetchBookings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await bookingService.getPhotographerBookings();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || "Không thể tải danh sách lịch chụp của bạn.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/auth");
      return;
    }
    if (user?.role !== "photographer") {
      alert("Trang này chỉ dành cho tài khoản Nhiếp ảnh gia.");
      navigate("/");
      return;
    }
    fetchBookings();
  }, [isAuthenticated, user, navigate, fetchBookings]);

  const handleConfirm = async (bookingId: number) => {
    setConfirmingId(bookingId);
    try {
      await bookingService.confirmBooking(bookingId);
      alert("Đã xác nhận lịch chụp thành công!");
      fetchBookings();
    } catch (err: any) {
      alert(err.message || "Không thể xác nhận lịch chụp.");
    } finally {
      setConfirmingId(null);
    }
  };

  const handleOpenDeliverModal = async (booking: Booking) => {
    setDeliverModalBooking(booking);
    setIsDeliverModalOpen(true);
    try {
      const list = await bookingService.getDeliverables(booking.bookingId);
      setDeliverables(Array.isArray(list) ? list : []);
    } catch {
      setDeliverables([]);
    }
  };

  const handleSubmitDeliverables = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverModalBooking) return;
    if (!rawLink.trim() && !editedLink.trim()) {
      alert("Vui lòng nhập ít nhất 1 link Google Drive ảnh gốc hoặc ảnh chỉnh sửa!");
      return;
    }

    setSubmittingDeliver(true);
    try {
      await bookingService.submitDeliverables(deliverModalBooking.bookingId, {
        rawPhotosLink: rawLink.trim() || undefined,
        editedPhotosLink: editedLink.trim() || undefined,
      });
      alert("Bàn giao link ảnh thành công!");
      setRawLink("");
      setEditedLink("");
      setIsDeliverModalOpen(false);
      fetchBookings();
    } catch (err: any) {
      alert(err.message || "Không thể lưu link bàn giao ảnh.");
    } finally {
      setSubmittingDeliver(false);
    }
  };

  const pendingList = bookings.filter((b) => b.status === "pending");
  const confirmedList = bookings.filter((b) => ["confirmed", "in_progress"].includes(b.status));
  const completedList = bookings.filter((b) => ["completed", "cancelled"].includes(b.status));

  const currentDisplayList =
    activeTab === "pending"
      ? pendingList
      : activeTab === "confirmed"
      ? confirmedList
      : completedList;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Heading */}
      <div className="pb-6 border-b border-slate-200 dark:border-slate-800">
        <Badge variant="primary" size="sm" className="mb-2">
          Kênh Nhiếp Ảnh Gia
        </Badge>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
          Lịch Chụp & Yêu Cầu Từ Khách Hàng
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Xác nhận các buổi chụp sắp tới và bàn giao sản phẩm ảnh cho khách hàng của bạn.
        </p>
      </div>

      {/* Stats Counter */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40">
          <span className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
            Yêu cầu chờ duyệt
          </span>
          <div className="text-3xl font-black text-amber-900 dark:text-amber-100 mt-1">
            {pendingList.length}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/40">
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
            Lịch đã xác nhận
          </span>
          <div className="text-3xl font-black text-emerald-900 dark:text-emerald-100 mt-1">
            {confirmedList.length}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/40">
          <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider">
            Đã hoàn thành / Bàn giao
          </span>
          <div className="text-3xl font-black text-indigo-900 dark:text-indigo-100 mt-1">
            {completedList.length}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold w-fit">
        <button
          type="button"
          onClick={() => setActiveTab("pending")}
          className={`px-4 py-2 rounded-lg transition-all ${
            activeTab === "pending"
              ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          Yêu cầu mới ({pendingList.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("confirmed")}
          className={`px-4 py-2 rounded-lg transition-all ${
            activeTab === "confirmed"
              ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          Lịch sắp tới ({confirmedList.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("completed")}
          className={`px-4 py-2 rounded-lg transition-all ${
            activeTab === "completed"
              ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm"
              : "text-slate-600 dark:text-slate-400"
          }`}
        >
          Lịch sử hoàn tất ({completedList.length})
        </button>
      </div>

      {/* List content with Network Boundary */}
      <NetworkStateBoundary
        isLoading={isLoading}
        error={error}
        isEmpty={currentDisplayList.length === 0}
        onRetry={fetchBookings}
        loadingFallback={
          <div className="space-y-4">
            <Skeleton height={140} className="w-full rounded-2xl" />
            <Skeleton height={140} className="w-full rounded-2xl" />
          </div>
        }
        emptyFallback={
          <EmptyState
            type="no-results"
            title="Không có lịch chụp nào trong mục này"
            description="Khi khách hàng đặt lịch với bạn, thông tin chi tiết sẽ hiển thị ngay tại đây."
          />
        }
      >
        <div className="space-y-4">
          {currentDisplayList.map((b) => (
            <div key={b.bookingId} className="relative">
              <BookingCard
                booking={b}
                isPhotographer={true}
                onConfirm={handleConfirm}
                onViewDeliverables={handleOpenDeliverModal}
                isConfirming={confirmingId === b.bookingId}
              />

              {/* Extra button for Photographer to Deliver Photos */}
              {["confirmed", "in_progress", "completed"].includes(b.status) && (
                <div className="mt-2 flex justify-end">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleOpenDeliverModal(b)}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                  >
                    🚀 Bàn giao link Drive ảnh cho khách
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </NetworkStateBoundary>

      {/* Deliver Submission Modal for Photographer */}
      {isDeliverModalOpen && deliverModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Bàn giao sản phẩm ảnh
                </h3>
                <p className="text-xs text-slate-400">
                  Đơn {deliverModalBooking.bookingCode} - Khách: {deliverModalBooking.clientName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDeliverModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitDeliverables} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  Link Google Drive ảnh gốc (Raw Photos)
                </label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/drive/folders/..."
                  value={rawLink}
                  onChange={(e) => setRawLink(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  Link Google Drive ảnh đã qua chỉnh sửa (Edited Photos)
                </label>
                <input
                  type="url"
                  placeholder="https://drive.google.com/drive/folders/..."
                  value={editedLink}
                  onChange={(e) => setEditedLink(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-[11px] text-amber-800 dark:text-amber-300">
                Lưu ý: Hãy chắc chắn quyền truy cập của thư mục Google Drive được đặt ở chế độ <strong>"Bất kỳ ai có đường liên kết đều có thể xem"</strong> để khách hàng tải ảnh thuận tiện.
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button variant="ghost" size="sm" type="button" onClick={() => setIsDeliverModalOpen(false)}>
                  Hủy
                </Button>
                <Button variant="primary" size="sm" type="submit" loading={submittingDeliver}>
                  Lưu & Gửi link cho khách
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

