import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { photographerService } from "../services/api";
import type { PhotographerProfile } from "../types";
import { Button } from "../components/atoms/Button";
import { Input } from "../components/atoms/Input";
import { Badge } from "../components/atoms/Badge";
import { Skeleton } from "../components/atoms/Skeleton";
import { EmptyState } from "../components/molecules/EmptyState";
import { NetworkStateBoundary } from "../components/molecules/NetworkStateBoundary";
import { PhotographerCard } from "../components/organisms/PhotographerCard";

export const PhotographersPage: React.FC = () => {
  const navigate = useNavigate();

  // Search & Filter State
  const [search, setSearch] = useState("");
  const [location, setLocation] = useState("");
  const [experience, setExperience] = useState("");
  const [gender, setGender] = useState("");
  const [workStyle, setWorkStyle] = useState("");
  const [sort, setSort] = useState("rating");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(6);

  // Data & Network state
  const [photographers, setPhotographers] = useState<PhotographerProfile[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter Drawer Mobile/Desktop Toggle
  const [showFilterDrawer, setShowFilterDrawer] = useState(false);

  const activeFilterCount = [
    location,
    experience,
    gender,
    workStyle,
  ].filter(Boolean).length;

  const fetchPhotographers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await photographerService.getPhotographers({
        page,
        limit,
        sort,
        search: search.trim() || undefined,
        location: location || undefined,
        experience: experience || undefined,
        gender: gender || undefined,
        workStyle: workStyle || undefined,
      });

      setPhotographers(res.data || []);
      if (res.pagination) {
        setTotalPages(Math.max(1, res.pagination.totalPages));
        setTotalItems(res.pagination.total || res.data.length);
      }
    } catch (err: any) {
      setError(err.message || "Không thể tải danh sách nhiếp ảnh gia.");
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, sort, search, location, experience, gender, workStyle]);

  useEffect(() => {
    fetchPhotographers();
  }, [fetchPhotographers]);

  const handleResetFilters = () => {
    setSearch("");
    setLocation("");
    setExperience("");
    setGender("");
    setWorkStyle("");
    setSort("rating");
    setPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner / Heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <Badge variant="primary" size="sm" className="mb-2">
            Hồ sơ xác minh
          </Badge>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            Đội ngũ Nhiếp ảnh gia Chuyên nghiệp
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Tìm kiếm thợ chụp ảnh theo phong cách, mức giá, kinh nghiệm và khu vực phù hợp với bạn.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilterDrawer(!showFilterDrawer)}
            className="flex items-center gap-2"
          >
            <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            <span>Bộ lọc</span>
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-orange-600 text-white text-[11px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </Button>

          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={handleResetFilters} className="text-xs text-rose-600">
              Đặt lại
            </Button>
          )}
        </div>
      </div>

      {/* Search & Sort Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="w-full sm:max-w-md">
          <Input
            placeholder="Tìm theo tên thợ, thiết bị máy ảnh..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            prefixIcon={
              <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            }
          />
        </div>

        {/* Sort Controls */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold self-stretch sm:self-auto overflow-x-auto">
          <button
            type="button"
            onClick={() => { setSort("rating"); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              sort === "rating" ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            ★ Đánh giá cao
          </button>
          <button
            type="button"
            onClick={() => { setSort("newest"); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              sort === "newest" ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Mới gia nhập
          </button>
          <button
            type="button"
            onClick={() => { setSort("bookings"); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              sort === "bookings" ? "bg-white dark:bg-slate-900 text-orange-600 shadow-sm" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Nhiều lượt chụp
          </button>
        </div>
      </div>

      {/* Filter Drawer / Accordion Bar */}
      {showFilterDrawer && (
        <div className="p-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Tùy chọn bộ lọc chi tiết
            </h3>
            <button
              type="button"
              onClick={() => setShowFilterDrawer(false)}
              className="text-xs text-slate-400 hover:text-slate-700"
            >
              Đóng ✕
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {/* Location */}
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">Khu vực / Thành phố</label>
              <select
                value={location}
                onChange={(e) => { setLocation(e.target.value); setPage(1); }}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium"
              >
                <option value="">Tất cả khu vực</option>
                <option value="Hà Nội">Hà Nội</option>
                <option value="TP.HCM">TP. Hồ Chí Minh</option>
                <option value="Đà Nẵng">Đà Nẵng</option>
                <option value="Hải Phòng">Hải Phòng</option>
                <option value="Cần Thơ">Cần Thơ</option>
              </select>
            </div>

            {/* Experience */}
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">Kinh nghiệm chụp</label>
              <select
                value={experience}
                onChange={(e) => { setExperience(e.target.value); setPage(1); }}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium"
              >
                <option value="">Tất cả kinh nghiệm</option>
                <option value="1">Dưới 1 năm</option>
                <option value="2">1 - 3 năm</option>
                <option value="4">3 - 5 năm</option>
                <option value="5">Trên 5 năm</option>
              </select>
            </div>

            {/* Gender */}
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">Giới tính</label>
              <select
                value={gender}
                onChange={(e) => { setGender(e.target.value); setPage(1); }}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium"
              >
                <option value="">Tất cả</option>
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
              </select>
            </div>

            {/* Work Style */}
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">Phong cách làm việc</label>
              <select
                value={workStyle}
                onChange={(e) => { setWorkStyle(e.target.value); setPage(1); }}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium"
              >
                <option value="">Tất cả phong cách</option>
                <option value="Nhiệt tình">Nhiệt tình, chu đáo</option>
                <option value="Sáng tạo">Sáng tạo, nghệ thuật</option>
                <option value="Chuyên nghiệp">Chuyên nghiệp, đúng giờ</option>
                <option value="Hài hước">Vui vẻ, tạo không khí thoải mái</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Network State Boundary: Loading Skeleton, Error Fallback, Empty State, Success */}
      <NetworkStateBoundary
        isLoading={isLoading}
        error={error}
        isEmpty={photographers.length === 0}
        onRetry={fetchPhotographers}
        loadingFallback={
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200 dark:border-slate-800 space-y-3">
                <Skeleton height={200} className="w-full rounded-xl" />
                <Skeleton height={20} className="w-3/4" />
                <Skeleton height={14} className="w-1/2" />
                <Skeleton height={36} className="w-full rounded-lg" />
              </div>
            ))}
          </div>
        }
        emptyFallback={
          <EmptyState
            type="no-results"
            title="Không tìm thấy nhiếp ảnh gia phù hợp"
            description="Hãy thử thay đổi từ khóa tìm kiếm hoặc bỏ bớt các tiêu chí lọc."
            actionLabel="Đặt lại toàn bộ bộ lọc"
            onAction={handleResetFilters}
          />
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {photographers.map((p) => (
            <PhotographerCard
              key={p.id || p.photographerId}
              photographer={p}
              onViewProfile={(item) => navigate(`/photographers/${item.id || item.photographerId}`)}
              onBookClick={(item) => {
                sessionStorage.setItem("selectedPhotographerId", String(item.id || item.photographerId));
                navigate(`/booking?photographerId=${item.id || item.photographerId}`);
              }}
            />
          ))}
        </div>
      </NetworkStateBoundary>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-4 pt-8 border-t border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">
            Hiển thị trang <strong className="text-slate-800 dark:text-slate-200">{page}</strong> trên{" "}
            <strong className="text-slate-800 dark:text-slate-200">{totalPages}</strong> ({totalItems} nhiếp ảnh gia)
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Trang trước
            </Button>

            <span className="text-xs font-bold px-3 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-600">
              {page} / {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Trang sau →
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

