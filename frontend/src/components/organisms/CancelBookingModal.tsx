import React, { useState } from "react";
import { Button } from "../atoms/Button";

export interface CancelBookingModalProps {
  isOpen: boolean;
  bookingCode: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirmCancel: (reason: string) => Promise<void>;
}

export const CancelBookingModal: React.FC<CancelBookingModalProps> = ({
  isOpen,
  bookingCode,
  isSubmitting = false,
  onClose,
  onConfirmCancel,
}) => {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setError("Lý do hủy bắt buộc phải có ít nhất 5 ký tự.");
      return;
    }
    if (trimmed.length > 500) {
      setError("Lý do hủy không được vượt quá 500 ký tự.");
      return;
    }

    setError(null);
    try {
      await onConfirmCancel(trimmed);
      setReason("");
      onClose();
    } catch (err: any) {
      setError(err.message || "Không thể hủy lịch lúc này. Vui lòng thử lại.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-modal-title"
    >
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center gap-3 mb-4 text-rose-600">
          <div className="p-2.5 rounded-full bg-rose-50 dark:bg-rose-950/50">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div>
            <h3 id="cancel-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Xác nhận hủy buổi chụp
            </h3>
            <p className="text-xs text-slate-500">Mã đơn: <span className="font-semibold text-slate-700 dark:text-slate-300">{bookingCode}</span></p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label htmlFor="cancellation-reason" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Lý do hủy buổi chụp <span className="text-rose-500">*</span>
              </label>
              <span className={`text-xs ${reason.trim().length > 500 ? "text-rose-500 font-semibold" : "text-slate-400"}`}>
                {reason.trim().length}/500
              </span>
            </div>

            <textarea
              id="cancellation-reason"
              rows={4}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Vui lòng cung cấp lý do hủy để thợ ảnh có thể sắp xếp lại lịch..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-colors"
            />

            {error && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{error}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onClose}
            >
              Giữ lại lịch
            </Button>
            <Button
              type="submit"
              variant="destructive"
              loading={isSubmitting}
              disabled={reason.trim().length < 5 || isSubmitting}
            >
              Xác nhận hủy
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

