import React from "react";

export interface RatingStarsProps {
  rating: number; // 0 - 5
  maxStars?: number;
  showValue?: boolean;
  reviewCount?: number;
  size?: "sm" | "md" | "lg";
}

const sizeClasses = {
  sm: "w-3.5 h-3.5",
  md: "w-4 h-4",
  lg: "w-5 h-5",
};

export const RatingStars: React.FC<RatingStarsProps> = ({
  rating,
  maxStars = 5,
  showValue = true,
  reviewCount,
  size = "md",
}) => {
  const roundedRating = Math.round(rating * 10) / 10;

  return (
    <div className="inline-flex items-center gap-1.5" aria-label={`Đánh giá ${roundedRating} trên 5 sao`}>
      <div className="flex items-center text-amber-400">
        {Array.from({ length: maxStars }).map((_, index) => {
          const isFilled = index + 1 <= Math.round(rating);
          return (
            <svg
              key={index}
              className={`${sizeClasses[size]} ${isFilled ? "fill-amber-400" : "fill-slate-200 dark:fill-slate-700"}`}
              viewBox="0 0 20 20"
              aria-hidden="true"
            >
              <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
            </svg>
          );
        })}
      </div>

      {showValue && (
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          {roundedRating.toFixed(1)}
        </span>
      )}

      {reviewCount !== undefined && (
        <span className="text-xs text-slate-400">({reviewCount})</span>
      )}
    </div>
  );
};

