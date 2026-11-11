import React from "react";
import { EmptyState } from "./EmptyState";
import { Skeleton } from "../atoms/Skeleton";

export interface NetworkStateBoundaryProps<T = any> {
  isLoading: boolean;
  error?: string | null;
  data?: T;
  isEmpty?: boolean;
  onRetry?: () => void;
  loadingFallback?: React.ReactNode;
  emptyFallback?: React.ReactNode;
  children: React.ReactNode;
}

export function NetworkStateBoundary<T>({
  isLoading,
  error,
  data,
  isEmpty,
  onRetry,
  loadingFallback,
  emptyFallback,
  children,
}: NetworkStateBoundaryProps<T>): React.ReactElement {
  // 1. Trạng thái Đang tải (Loading State)
  if (isLoading) {
    return (
      <div aria-busy="true" className="w-full">
        {loadingFallback || (
          <div className="space-y-4 w-full py-6">
            <Skeleton height={60} className="w-full" />
            <Skeleton height={140} className="w-full" />
            <Skeleton height={140} className="w-full" />
          </div>
        )}
      </div>
    );
  }

  // 2. Trạng thái Lỗi mạng (Error State với Fallback UI & Nút Retry)
  if (error) {
    return (
      <EmptyState
        type="error-empty"
        title="Không thể tải dữ liệu"
        description={error || "Đã xảy ra lỗi trong quá trình kết nối với máy chủ. Vui lòng thử lại."}
        actionLabel={onRetry ? "Thử lại ngay" : undefined}
        onAction={onRetry}
      />
    );
  }

  // 3. Trạng thái Rỗng (Success - Empty State)
  const isDataEmpty =
    isEmpty !== undefined
      ? isEmpty
      : Array.isArray(data)
      ? data.length === 0
      : data === null || data === undefined;

  if (isDataEmpty) {
    if (emptyFallback) {
      return <>{emptyFallback}</>;
    }
    return (
      <EmptyState
        type="no-results"
        title="Chưa có dữ liệu"
        description="Hiện tại danh sách này đang trống. Các mục mới sẽ xuất hiện tại đây khi được tạo."
      />
    );
  }

  // 4. Trạng thái Thành công (Success State)
  return <>{children}</>;
}

