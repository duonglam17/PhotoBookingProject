import React from "react";
import { Badge, type BadgeVariant } from "../atoms/Badge";
import type { BookingStatus } from "../../types";

export interface StatusBadgeProps {
  status: BookingStatus;
  size?: "sm" | "md";
}

const statusConfig: Record<
  BookingStatus,
  { label: string; variant: BadgeVariant }
> = {
  pending: { label: "Chờ xác nhận", variant: "warning" },
  confirmed: { label: "Đã xác nhận", variant: "success" },
  in_progress: { label: "Đang diễn ra", variant: "info" },
  completed: { label: "Đã hoàn thành", variant: "primary" },
  cancelled: { label: "Đã hủy", variant: "neutral" },
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = "md" }) => {
  const config = statusConfig[status] || { label: status, variant: "default" };

  return (
    <Badge variant={config.variant} size={size} dot>
      {config.label}
    </Badge>
  );
};

