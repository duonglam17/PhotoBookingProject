import React from "react";
import type { Booking } from "../../types";
import { StatusBadge } from "../molecules/StatusBadge";
import { Button } from "../atoms/Button";

export interface BookingCardProps {
  booking: Booking;
  isPhotographer?: boolean;
  onConfirm?: (bookingId: number) => void;
  onCancelClick?: (booking: Booking) => void;
  onViewDeliverables?: (booking: Booking) => void;
  isConfirming?: boolean;
}

export const BookingCard: React.FC<BookingCardProps> = ({
  booking,
  isPhotographer = false,
  onConfirm,
  onCancelClick,
  onViewDeliverables,
  isConfirming = false,
}) => {
  const canCancel = ["pending", "confirmed"].includes(booking.status);
  const canConfirm = isPhotographer && booking.status === "pending";
  const canDeliverOrView = ["completed", "in_progress"].includes(booking.status);

  // Format currency VNĐ
  const formattedPrice = booking.price
    ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(booking.price)
    : "Đang cập nhật";

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 tracking-wider">
            {booking.bookingCode}
          </span>
          <h4 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {booking.packageName || "Gói chụp tiêu chuẩn"}
          </h4>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-4 text-sm text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <span>
            {booking.bookingDate} • {booking.startTime.slice(0, 5)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span className="truncate">{booking.location}</span>
        </div>

        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
          <span>
            {isPhotographer ? (
              <>Khách: <strong className="text-slate-800 dark:text-slate-200">{booking.clientName || "Khách hàng"}</strong> ({booking.clientPhone || "Chưa có SĐT"})</>
            ) : (
              <>Thợ ảnh: <strong className="text-slate-800 dark:text-slate-200">{booking.photographerName || "Chuyên gia PDUN"}</strong></>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="font-semibold text-indigo-600 dark:text-indigo-400">{formattedPrice}</span>
        </div>
      </div>

      {booking.status === "cancelled" && booking.cancellationReason && (
        <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs">
          <span className="font-bold text-slate-700 dark:text-slate-300">Lý do hủy:</span>{" "}
          <span className="text-slate-600 dark:text-slate-400">{booking.cancellationReason}</span>
          {booking.cancelledAt && (
            <span className="block text-[11px] text-slate-400 mt-0.5">
              Thời gian hủy: {new Date(booking.cancelledAt).toLocaleString("vi-VN")}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2.5 mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800">
        {canConfirm && onConfirm && (
          <Button
            variant="primary"
            size="sm"
            loading={isConfirming}
            onClick={() => onConfirm(booking.bookingId)}
          >
            Xác nhận buổi chụp
          </Button>
        )}

        {canDeliverOrView && onViewDeliverables && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onViewDeliverables(booking)}
          >
            {isPhotographer ? "Bàn giao link ảnh" : "Xem sản phẩm ảnh"}
          </Button>
        )}

        {canCancel && onCancelClick && !isPhotographer && (
          <Button
            variant="destructive"
            size="sm"
            onClick={() => onCancelClick(booking)}
          >
            Hủy lịch
          </Button>
        )}
      </div>
    </div>
  );
};

