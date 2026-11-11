import React, { useState } from "react";
import { Button } from "../atoms/Button";
import { FormField } from "../molecules/FormField";
import type { Deliverable } from "../../types";

export interface DeliverablesModalProps {
  isOpen: boolean;
  isPhotographer: boolean;
  bookingCode: string;
  deliverables?: Deliverable[];
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmitLinks?: (rawLink: string, editedLink: string) => Promise<void>;
}

export const DeliverablesModal: React.FC<DeliverablesModalProps> = ({
  isOpen,
  isPhotographer,
  bookingCode,
  deliverables = [],
  isSubmitting = false,
  onClose,
  onSubmitLinks,
}) => {
  const [rawLink, setRawLink] = useState("");
  const [editedLink, setEditedLink] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawLink.trim() && !editedLink.trim()) {
      setError("Vui lòng cung cấp ít nhất một đường link ảnh gốc hoặc ảnh chỉnh sửa.");
      return;
    }

    setError(null);
    try {
      if (onSubmitLinks) {
        await onSubmitLinks(rawLink.trim(), editedLink.trim());
      }
      onClose();
    } catch (err: any) {
      setError(err.message || "Không thể lưu link bàn giao ảnh.");
    }
  };

  const latestDeliverable = deliverables.length > 0 ? deliverables[0] : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deliverables-modal-title"
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center gap-3 mb-5 text-indigo-600">
          <div className="p-2.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h3 id="deliverables-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {isPhotographer ? "Bàn giao link ảnh sản phẩm" : "Sản phẩm ảnh của bạn"}
            </h3>
            <p className="text-xs text-slate-500">Mã đơn: <span className="font-semibold text-slate-700 dark:text-slate-300">{bookingCode}</span></p>
          </div>
        </div>

        {isPhotographer ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField
              label="Link Google Drive / Cloud ảnh gốc (Raw)"
              placeholder="https://drive.google.com/drive/folders/..."
              value={rawLink}
              onChange={(e) => setRawLink(e.target.value)}
              helperText="Đường dẫn chứa toàn bộ file ảnh gốc chưa qua chỉnh sửa."
            />

            <FormField
              label="Link Google Drive / Cloud ảnh đã chỉnh sửa (Retouched)"
              placeholder="https://drive.google.com/drive/folders/..."
              value={editedLink}
              onChange={(e) => setEditedLink(e.target.value)}
              helperText="Đường dẫn chứa các ảnh chất lượng cao đã blend màu và xóa khuyết điểm."
            />

            {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

            <div className="flex items-center justify-end gap-3 pt-3">
              <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                Đóng
              </Button>
              <Button type="submit" variant="primary" loading={isSubmitting}>
                Bàn giao & Hoàn thành buổi chụp
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {latestDeliverable ? (
              <div className="space-y-3">
                {latestDeliverable.editedPhotosLink && (
                  <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">Ảnh đã chỉnh sửa hoàn thiện</p>
                      <p className="text-xs text-indigo-600/80">Sẵn sàng xem và tải về máy</p>
                    </div>
                    <a
                      href={latestDeliverable.editedPhotosLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors"
                    >
                      Mở thư mục
                    </a>
                  </div>
                )}

                {latestDeliverable.rawPhotosLink && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Ảnh gốc toàn bộ buổi chụp</p>
                      <p className="text-xs text-slate-500">File dung lượng gốc</p>
                    </div>
                    <a
                      href={latestDeliverable.rawPhotosLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-700 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
                    >
                      Mở thư mục
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-6 text-center">
                Nhiếp ảnh gia đang trong quá trình xử lý hậu kỳ ảnh và sẽ cập nhật liên kết sớm nhất.
              </p>
            )}

            <div className="flex justify-end pt-3">
              <Button type="button" variant="outline" onClick={onClose}>
                Đóng
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

