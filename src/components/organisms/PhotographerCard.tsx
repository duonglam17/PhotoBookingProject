import React from "react";
import type { PhotographerProfile } from "../../types";
import { RatingStars } from "../molecules/RatingStars";
import { Button } from "../atoms/Button";
import { Badge } from "../atoms/Badge";

export interface PhotographerCardProps {
  photographer: PhotographerProfile;
  onBookClick?: (photographer: PhotographerProfile) => void;
  onViewProfile?: (photographer: PhotographerProfile) => void;
}

export const PhotographerCard: React.FC<PhotographerCardProps> = ({
  photographer,
  onBookClick,
  onViewProfile,
}) => {
  const formattedPrice = photographer.startingPrice
    ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(photographer.startingPrice)
    : "Từ 500.000 ₫";

  const avatar = photographer.portfolioUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80";

  return (
    <div className="group relative flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300">
      <div className="relative h-56 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        <img
          src={avatar}
          alt={photographer.fullName}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div className="absolute top-3 right-3">
          <Badge variant="primary" size="sm">
            {photographer.experience}
          </Badge>
        </div>
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/70 backdrop-blur-md text-white text-xs font-medium">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
          </svg>
          <span>{photographer.location}</span>
        </div>
      </div>

      <div className="flex flex-col flex-1 p-5">
        <div className="flex items-start justify-between gap-2 mb-2">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 transition-colors">
            {photographer.fullName}
          </h3>
          <RatingStars
            rating={photographer.avgRating || 5.0}
            reviewCount={photographer.reviewCount || 0}
            size="sm"
          />
        </div>

        <p className="text-xs text-slate-500 line-clamp-2 mb-4 leading-relaxed">
          {photographer.equipment || "Trang thiết bị máy ảnh Sony A7 IV, Lens Master chuyên nghiệp chụp chân dung ngoại cảnh."}
        </p>

        <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <span className="block text-[11px] text-slate-400">Giá khởi điểm</span>
            <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
              {formattedPrice}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onViewProfile && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onViewProfile(photographer)}
              >
                Hồ sơ
              </Button>
            )}
            {onBookClick && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => onBookClick(photographer)}
              >
                Đặt lịch
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

