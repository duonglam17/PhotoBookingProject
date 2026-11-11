import React from "react";

export interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
  label?: string;
}

const sizeClasses = {
  sm: "w-4 h-4 border-2",
  md: "w-6 h-6 border-2",
  lg: "w-8 h-8 border-3",
};

export const Spinner: React.FC<SpinnerProps> = ({
  size = "md",
  className = "",
  label = "Đang tải...",
}) => {
  return (
    <div role="status" className="inline-flex items-center justify-center">
      <div
        className={`animate-spin rounded-full border-current border-t-transparent text-primary-600 ${sizeClasses[size]} ${className}`}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
};

