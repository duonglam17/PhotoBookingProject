import React, { useState, useEffect, useCallback } from "react";
import { useParams, useSearchParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { photographerService, uploadService } from "../services/api";
import type { PhotographerProfile, Review } from "../types";
import { Button } from "../components/atoms/Button";
import { Badge } from "../components/atoms/Badge";
import { Skeleton } from "../components/atoms/Skeleton";
import { RatingStars } from "../components/molecules/RatingStars";
import { FormField } from "../components/molecules/FormField";

export const PhotographerProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const isMe = searchParams.get("me") === "1";
  const targetId = id || searchParams.get("id");

  const [profile, setProfile] = useState<PhotographerProfile | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Review submission state
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  // Edit Profile Modal for Photographer owner
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    bio: "",
    location: "",
    experience: "",
    equipment: "",
    workStyle: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const isOwner =
    isMe ||
    (user?.role === "photographer" &&
      (user?.photographerId === profile?.id || user?.photographerId === profile?.photographerId));

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      let data: PhotographerProfile;
      if (isMe) {
        data = await photographerService.getOwnProfile();
      } else if (targetId) {
        data = await photographerService.getPhotographerById(targetId);
      } else {
        throw new Error("Không tìm thấy mã nhiếp ảnh gia.");
      }

      setProfile(data);
      setEditForm({
        bio: data.bio || "",
        location: Array.isArray(data.locations)
          ? data.locations.join(", ")
          : (data.location as string) || "",
        experience: data.experience || "",
        equipment: data.equipment || "",
        workStyle: data.workStyle || "",
      });

      // Load reviews
      const photoId = data.id || data.photographerId;
      if (photoId) {
        const revList = await photographerService.getReviews(photoId).catch(() => []);
        setReviews(Array.isArray(revList) ? revList : []);
      }
    } catch (err: any) {
      setError(err.message || "Không thể tải hồ sơ nhiếp ảnh gia.");
    } finally {
      setIsLoading(false);
    }
  }, [isMe, targetId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!newComment.trim()) {
      setReviewMsg("Vui lòng viết nội dung đánh giá.");
      return;
    }

    setSubmittingReview(true);
    setReviewMsg(null);
    try {
      const photoId = profile.id || profile.photographerId!;
      await photographerService.createReview(photoId, {
        rating: newRating,
        comment: newComment.trim(),
      });
      setNewComment("");
      setReviewMsg("Cảm ơn bạn đã gửi đánh giá thành công!");
      // Reload reviews
      const updated = await photographerService.getReviews(photoId);
      setReviews(updated);
    } catch (err: any) {
      setReviewMsg(err.message || "Không thể gửi đánh giá.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      await photographerService.updateOwnProfile(editForm);
      setIsEditModalOpen(false);
      loadProfile();
    } catch (err: any) {
      alert(err.message || "Không thể cập nhật hồ sơ.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadService.uploadImage(file);
      await photographerService.updateOwnProfile({ cover: url });
      loadProfile();
    } catch (err: any) {
      alert(err.message || "Lỗi tải ảnh bìa.");
    }
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadService.uploadImage(file);
      await photographerService.updateOwnProfile({ avatar: url });
      loadProfile();
    } catch (err: any) {
      alert(err.message || "Lỗi tải ảnh đại diện.");
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        <Skeleton height={280} className="w-full rounded-3xl" />
        <div className="flex gap-6 items-center">
          <Skeleton height={100} width={100} className="rounded-full" />
          <div className="space-y-2 flex-1">
            <Skeleton height={24} className="w-1/3" />
            <Skeleton height={16} className="w-1/2" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full bg-rose-100 text-rose-600 flex items-center justify-center text-2xl font-bold">
          !
        </div>
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-200">
          {error || "Không tìm thấy hồ sơ nhiếp ảnh gia"}
        </h2>
        <Link to="/photographers">
          <Button variant="primary">Quay lại danh sách</Button>
        </Link>
      </div>
    );
  }

  const name = profile.fullName || profile.name || "Nhiếp ảnh gia PDUN";
  const coverUrl = profile.cover || "https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&w=1600&q=80";
  const avatarUrl = profile.avatar || profile.portfolioUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80";
  const locStr = Array.isArray(profile.locations) ? profile.locations.join(", ") : (profile.location as string) || "Toàn quốc";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-28">
      {/* Cover Header Banner */}
      <div className="relative h-64 sm:h-80 w-full overflow-hidden bg-slate-900">
        <img src={coverUrl} alt={`Ảnh bìa ${name}`} className="w-full h-full object-cover opacity-85" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent"></div>

        {/* Change Cover Button for Owner */}
        {isOwner && (
          <label className="absolute top-4 right-4 cursor-pointer px-3 py-1.5 rounded-xl bg-slate-900/80 backdrop-blur-md text-white text-xs font-semibold hover:bg-slate-800 transition-colors shadow-lg">
            ◎ Đổi ảnh bìa
            <input type="file" accept="image/*" className="hidden" onChange={handleUploadCover} />
          </label>
        )}
      </div>

      {/* Profile Header Info */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 sm:-mt-20 relative z-10 space-y-8">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/40 dark:shadow-none flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 text-center sm:text-left">
            <div className="relative group">
              <img
                src={avatarUrl}
                alt={name}
                className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl object-cover border-4 border-white dark:border-slate-900 shadow-md"
              />
              {isOwner && (
                <label className="absolute inset-0 rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold cursor-pointer transition-opacity">
                  Đổi ảnh
                  <input type="file" accept="image/*" className="hidden" onChange={handleUploadAvatar} />
                </label>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100">{name}</h1>
                {profile.isVerified !== false ? (
                  <Badge variant="success" size="sm" dot>
                    Đã xác minh
                  </Badge>
                ) : (
                  <Badge variant="warning" size="sm">
                    Đang duyệt
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-slate-500">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  📍 {locStr}
                </span>
                <span>•</span>
                <span>{profile.experience || "Nhiếp ảnh gia"}</span>
                <span>•</span>
                <span className="flex items-center gap-1 font-bold text-amber-500">
                  ★ {(profile.rating || profile.avgRating || 5.0).toFixed(1)} ({reviews.length} đánh giá)
                </span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-center sm:justify-end gap-3">
            {isOwner ? (
              <Button variant="outline" size="sm" onClick={() => setIsEditModalOpen(true)}>
                ⚙️ Chỉnh sửa hồ sơ
              </Button>
            ) : user?.role !== "photographer" ? (
              <Button
                variant="primary"
                size="md"
                className="bg-orange-600 hover:bg-orange-700 text-white font-bold shadow-md shadow-orange-600/30"
                onClick={() => {
                  sessionStorage.setItem("selectedPhotographerId", String(profile.id || profile.photographerId));
                  navigate(`/booking?photographerId=${profile.id || profile.photographerId}`);
                }}
              >
                Đặt lịch chụp ngay →
              </Button>
            ) : null}
          </div>
        </div>

        {/* Main Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Col: Bio & Equipment */}
          <div className="lg:col-span-2 space-y-6">
            {/* Bio Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Giới thiệu & Phong cách</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {profile.bio || "Nhiếp ảnh gia tận tâm với các bộ ảnh mang tính tự nhiên, bắt trọn từng khoảnh khắc cảm xúc chân thực của khách hàng."}
              </p>
              {profile.workStyle && (
                <div className="pt-2 flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-400">Phong cách làm việc:</span>
                  <Badge variant="primary" size="sm">{profile.workStyle}</Badge>
                </div>
              )}
            </div>

            {/* Equipment Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Thiết bị & Phụ kiện tác nghiệp</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-mono text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
                {profile.equipment || "Body Sony A7 IV / Lens GM 35mm & 85mm / Đèn flash ngoài Godox"}
              </p>
            </div>

            {/* Portfolio gallery */}
            {profile.photos && profile.photos.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Ảnh tiêu biểu (Portfolio)</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {profile.photos.map((url, i) => (
                    <div key={i} className="aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <img src={url} alt={`Portfolio ${i + 1}`} className="w-full h-full object-cover hover:scale-105 transition-transform" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Customer Reviews Section */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Đánh giá từ khách hàng ({reviews.length})
                </h3>
              </div>

              {/* Review Input Form for logged in clients */}
              {isAuthenticated && user?.role === "client" && (
                <form onSubmit={handleReviewSubmit} className="p-4 rounded-xl bg-orange-50/50 dark:bg-slate-800/50 border border-orange-100 dark:border-slate-700 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-300">
                    Để lại cảm nhận của bạn sau buổi chụp
                  </h4>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">Số sao:</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setNewRating(s)}
                          className={`text-lg transition-transform ${s <= newRating ? "text-amber-400 scale-110" : "text-slate-300"}`}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Chia sẻ trải nghiệm về thái độ, góc chụp, thời gian bàn giao ảnh..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    className="w-full p-2.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                  {reviewMsg && <p className="text-xs text-orange-600 font-medium">{reviewMsg}</p>}
                  <Button type="submit" variant="primary" size="sm" loading={submittingReview}>
                    Gửi đánh giá
                  </Button>
                </form>
              )}

              {/* Reviews List */}
              <div className="space-y-4">
                {reviews.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">Chưa có đánh giá nào cho nhiếp ảnh gia này.</p>
                ) : (
                  reviews.map((r, i) => (
                    <div key={i} className="pb-4 border-b border-slate-100 dark:border-slate-800 last:border-none space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {r.clientName || "Khách hàng ẩn danh"}
                        </span>
                        <RatingStars rating={r.rating} size="sm" />
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{r.comment}</p>
                      {r.createdAt && (
                        <span className="text-[10px] text-slate-400 block">
                          {new Date(r.createdAt).toLocaleDateString("vi-VN")}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Col: Pricing & Quick Booking Widget */}
          <div className="space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 sticky top-24">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Mức giá tham khảo</span>
              <div className="text-2xl font-black text-orange-600">
                {profile.startingPrice
                  ? new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(profile.startingPrice)
                  : "Từ 500.000 ₫"}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Mức giá đã bao gồm chụp ngoại cảnh, chỉnh sửa ảnh màu cơ bản và bàn giao link Google Drive trong 48 giờ.
              </p>

              {user?.role !== "photographer" && (
                <Button
                  variant="primary"
                  className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold h-11 shadow-md shadow-orange-600/30"
                  onClick={() => {
                    sessionStorage.setItem("selectedPhotographerId", String(profile.id || profile.photographerId));
                    navigate(`/booking?photographerId=${profile.id || profile.photographerId}`);
                  }}
                >
                  Đặt lịch với thợ ảnh này →
                </Button>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs text-slate-500">
                <div className="flex items-center gap-2">
                  <span className="text-emerald-600 font-bold">✓</span> Cam kết bàn giao ảnh đúng hạn
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-emerald-600 font-bold">✓</span> Hỗ trợ đổi ngày khi trời mưa bão
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-emerald-600 font-bold">✓</span> Bảo mật ảnh cá nhân tuyệt đối
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal for Photographer Owner */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Chỉnh sửa hồ sơ thợ ảnh</h3>
              <button type="button" onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-700">✕</button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <FormField
                label="Khu vực hoạt động"
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                placeholder="Hà Nội, TP.HCM..."
              />
              <FormField
                label="Số năm kinh nghiệm"
                value={editForm.experience}
                onChange={(e) => setEditForm({ ...editForm, experience: e.target.value })}
                placeholder="3 năm kinh nghiệm..."
              />
              <FormField
                label="Thiết bị tác nghiệp"
                value={editForm.equipment}
                onChange={(e) => setEditForm({ ...editForm, equipment: e.target.value })}
                placeholder="Sony A7 IV, Lens 85mm..."
              />
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Mô tả / Tiểu sử bản thân</label>
                <textarea
                  rows={4}
                  value={editForm.bio}
                  onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                  className="w-full p-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none"
                  placeholder="Giới thiệu phong cách chụp và những thế mạnh của bạn..."
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Button variant="ghost" size="sm" type="button" onClick={() => setIsEditModalOpen(false)}>Hủy</Button>
                <Button variant="primary" size="sm" type="submit" loading={savingEdit}>Lưu thay đổi</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

