import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { bookingService, catalogService, photographerService, uploadService } from "../services/api";
import type { Package, PhotographerProfile } from "../types";
import { Button } from "../components/atoms/Button";
import { Input } from "../components/atoms/Input";
import { Badge } from "../components/atoms/Badge";
import { FormField } from "../components/molecules/FormField";

const TIME_SLOTS = [
  "09:00:00",
  "10:00:00",
  "11:00:00",
  "13:00:00",
  "14:00:00",
  "15:00:00",
  "16:00:00",
  "17:00:00",
  "18:00:00",
];

export const BookingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const urlPhotographerId = searchParams.get("photographerId");
  const storedPhotographerId = sessionStorage.getItem("selectedPhotographerId");
  const initialPhotographerId = urlPhotographerId || storedPhotographerId || "";

  const [photographerId, setPhotographerId] = useState<string>(initialPhotographerId);
  const [photographer, setPhotographer] = useState<PhotographerProfile | null>(null);
  const [allPhotographers, setAllPhotographers] = useState<PhotographerProfile[]>([]);

  // Packages
  const [packages, setPackages] = useState<Package[]>([]);
  const [selectedPackageId, setSelectedPackageId] = useState<number | null>(null);

  // Form Fields
  const [bookingDate, setBookingDate] = useState<string>(searchParams.get("date") || "");
  const [startTime, setStartTime] = useState<string>("09:00:00");
  const [location, setLocation] = useState<string>(searchParams.get("location") || "");
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [minBudget, setMinBudget] = useState<number>(1000000);
  const [maxBudget, setMaxBudget] = useState<number>(2000000);
  const [addOns, setAddOns] = useState<string[]>([]);
  const [referenceImage, setReferenceImage] = useState<string>("");

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBookingCode, setSuccessBookingCode] = useState<string | null>(null);

  // Redirect if user is photographer
  useEffect(() => {
    if (user?.role === "photographer") {
      alert("Tài khoản nhiếp ảnh gia không thể đặt lịch. Đang chuyển về trang quản lý lịch của bạn.");
      navigate("/photographer-bookings");
    }
  }, [user, navigate]);

  // Load packages & photographers
  useEffect(() => {
    catalogService.getPackages().then((data) => {
      setPackages(Array.isArray(data) ? data : []);
      if (Array.isArray(data) && data.length > 0) {
        setSelectedPackageId(data[0].id || data[0].packageId || null);
      }
    }).catch(console.error);

    photographerService.getPhotographers({ limit: 20 }).then((res) => {
      setAllPhotographers(res.data || []);
    }).catch(console.error);
  }, []);

  // Load selected photographer profile
  useEffect(() => {
    if (photographerId) {
      photographerService.getPhotographerById(photographerId).then((data) => {
        setPhotographer(data);
      }).catch(console.error);
    }
  }, [photographerId]);

  const toggleAddOn = (item: string) => {
    setAddOns((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleUploadRefImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadService.uploadImage(file);
      setReferenceImage(url);
    } catch (err: any) {
      alert(err.message || "Không thể tải ảnh tham khảo.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      sessionStorage.setItem("selectedPhotographerId", photographerId);
      navigate("/auth");
      return;
    }

    if (!photographerId) {
      setErrorMsg("Vui lòng chọn một nhiếp ảnh gia trước khi đặt lịch!");
      return;
    }

    if (!selectedPackageId) {
      setErrorMsg("Vui lòng chọn gói chụp!");
      return;
    }

    if (!bookingDate) {
      setErrorMsg("Vui lòng chọn ngày chụp!");
      return;
    }

    if (!location.trim()) {
      setErrorMsg("Vui lòng nhập địa điểm chụp!");
      return;
    }

    const finalTitle = title.trim() || `Buổi chụp ngày ${bookingDate}`;
    const finalDesc = description.trim() || "Chụp ảnh chân dung / ngoại cảnh theo yêu cầu.";

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await bookingService.createBooking({
        photographerId: Number(photographerId),
        packageId: Number(selectedPackageId),
        bookingDate,
        startTime,
        location: location.trim(),
        title: finalTitle,
        description: finalDesc,
        minBudget: Number(minBudget) || 1000000,
        maxBudget: Number(maxBudget) || 2000000,
        notes: notes.trim() || undefined,
        addOns: addOns.length ? addOns : undefined,
        referenceImage: referenceImage || undefined,
      });

      const code = (res as any)?.bookingCode || (res as any)?.data?.bookingCode || "BK-" + Math.random().toString(36).substring(2, 8).toUpperCase();
      setSuccessBookingCode(code);
      sessionStorage.removeItem("selectedPhotographerId");
    } catch (err: any) {
      setErrorMsg(err.message || "Đặt lịch thất bại. Vui lòng kiểm tra lại thông tin!");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedPkg = packages.find((p) => (p.id || p.packageId) === selectedPackageId);
  const basePrice = selectedPkg?.price || 1500000;
  const addOnsCost = addOns.length * 300000;
  const totalEstimated = basePrice + addOnsCost;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200 dark:border-slate-800">
        <Badge variant="primary" size="sm" className="mb-2">
          Quy trình đặt lịch trực tuyến
        </Badge>
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
          Đặt Lịch Chụp Hình Cùng Pdun.Foto
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Hoàn tất 4 bước đơn giản để kết nối trực tiếp với nhiếp ảnh gia phù hợp nhất.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Col: Booking Steps Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-8">
          {/* Bước 1: Chọn Nhiếp Ảnh Gia */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-orange-600 text-white text-xs flex items-center justify-center font-bold">1</span>
                Nhiếp ảnh gia thực hiện
              </h3>
              <Link to="/photographers" className="text-xs font-bold text-orange-600 hover:text-orange-700">
                Tìm kiếm thợ khác →
              </Link>
            </div>

            {photographer ? (
              <div className="flex items-center justify-between p-4 rounded-xl bg-orange-50/60 dark:bg-slate-800 border border-orange-100 dark:border-slate-700">
                <div className="flex items-center gap-4">
                  <img
                    src={photographer.avatar || photographer.portfolioUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80"}
                    alt={photographer.fullName || photographer.name}
                    className="w-14 h-14 rounded-xl object-cover"
                  />
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                      {photographer.fullName || photographer.name}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {photographer.experience || "Nhiếp ảnh gia"} • {Array.isArray(photographer.locations) ? photographer.locations.join(", ") : (photographer.location as string) || "Khu vực toàn quốc"}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={() => setPhotographer(null)}
                  className="text-xs"
                >
                  Đổi thợ
                </Button>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2">
                  Chọn nhiếp ảnh gia từ danh sách:
                </label>
                <select
                  value={photographerId}
                  onChange={(e) => setPhotographerId(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100"
                >
                  <option value="">-- Vui lòng chọn thợ ảnh --</option>
                  {allPhotographers.map((p) => (
                    <option key={p.id || p.photographerId} value={p.id || p.photographerId}>
                      {p.fullName || p.name} ({Array.isArray(p.locations) ? p.locations.join(", ") : p.location || "Toàn quốc"})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </section>

          {/* Bước 2: Chọn Gói Chụp */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="w-6 h-6 rounded-full bg-orange-600 text-white text-xs flex items-center justify-center font-bold">2</span>
              Chọn gói dịch vụ chụp ảnh
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {packages.map((pkg) => {
                const isSelected = (pkg.id || pkg.packageId) === selectedPackageId;
                return (
                  <button
                    key={pkg.id || pkg.packageId}
                    type="button"
                    onClick={() => setSelectedPackageId(pkg.id || pkg.packageId || null)}
                    className={`p-4 rounded-xl text-left border-2 transition-all flex flex-col justify-between ${
                      isSelected
                        ? "border-orange-600 bg-orange-50/50 dark:bg-orange-950/20 shadow-md"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                        {pkg.name || pkg.packageName}
                      </h4>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                        {pkg.deliverablesDescription || "Chụp ngoại cảnh/studio, thời gian linh hoạt"}
                      </p>
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-bold text-orange-600">
                        {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(pkg.price)}
                      </span>
                      <span className="text-[11px] text-slate-400">{pkg.durationMinutes || 90} phút</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Bước 3: Thời Gian & Địa Điểm */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="w-6 h-6 rounded-full bg-orange-600 text-white text-xs flex items-center justify-center font-bold">3</span>
              Thời gian & Địa điểm buổi chụp
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">Ngày chụp *</label>
                <input
                  type="date"
                  required
                  value={bookingDate}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">Khung giờ chụp *</label>
                <select
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot.slice(0, 5)} (Bắt đầu)
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <FormField
                  label="Địa điểm chụp ảnh mong muốn *"
                  placeholder="Ví dụ: Phố đi bộ Hồ Gươm, Công viên Yên Sở, Studio hoặc địa chỉ cụ thể..."
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  required
                />
              </div>
            </div>
          </section>

          {/* Bước 4: Chi Tiết & Dịch Vụ Kèm Theo */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="w-6 h-6 rounded-full bg-orange-600 text-white text-xs flex items-center justify-center font-bold">4</span>
              Yêu cầu chi tiết & Dịch vụ đi kèm
            </h3>

            <div className="space-y-4">
              <FormField
                label="Tiêu đề buổi chụp"
                placeholder="Ví dụ: Chụp ảnh kỷ niệm sinh nhật 22 tuổi"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">Mô tả chi tiết mong muốn</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mong muốn phong cách ảnh trong trẻo, phong cách Hàn Quốc, số lượng trang phục..."
                  className="w-full p-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none"
                />
              </div>

              {/* Add-ons Checkboxes */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2">Dịch vụ cộng thêm (Tùy chọn)</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: "makeup", name: "Trang điểm & Làm tóc (+300k)" },
                    { id: "costume", name: "Hỗ trợ 01 bộ trang phục (+300k)" },
                    { id: "rush", name: "Lấy ảnh gấp trong 24h (+300k)" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleAddOn(item.name)}
                      className={`p-3 text-xs rounded-xl border text-left font-semibold transition-colors flex items-center justify-between ${
                        addOns.includes(item.name)
                          ? "border-orange-600 bg-orange-50 text-orange-700 dark:bg-orange-950/30 dark:text-orange-300"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      <span>{item.name}</span>
                      <span>{addOns.includes(item.name) ? "✓" : "＋"}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Reference Image Upload */}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">Ảnh mẫu tham khảo (Moodboard)</label>
                <div className="flex items-center gap-4">
                  <label className="cursor-pointer px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-200 transition-colors">
                    Chọn ảnh tải lên...
                    <input type="file" accept="image/*" className="hidden" onChange={handleUploadRefImage} />
                  </label>
                  {referenceImage && (
                    <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                      ✓ Đã tải ảnh lên thành công
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {errorMsg && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold h-12 shadow-lg shadow-orange-600/30 rounded-xl"
          >
            {isAuthenticated ? "Xác nhận gửi yêu cầu đặt lịch" : "Đăng nhập để đặt lịch ngay"}
          </Button>
        </form>

        {/* Right Col: Booking Summary Card */}
        <div className="lg:col-span-4 sticky top-24 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-800">
              Tóm tắt đơn đặt lịch
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800">
                <span className="text-slate-500">Nhiếp ảnh gia:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {photographer?.fullName || photographer?.name || "Chưa chọn"}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800">
                <span className="text-slate-500">Gói chụp:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {selectedPkg?.name || selectedPkg?.packageName || "Tiêu chuẩn"}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800">
                <span className="text-slate-500">Ngày chụp:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {bookingDate || "Chưa chọn ngày"}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800">
                <span className="text-slate-500">Giờ chụp:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {startTime ? startTime.slice(0, 5) : "Chưa chọn"}
                </span>
              </div>

              <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800">
                <span className="text-slate-500">Địa điểm:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[180px]">
                  {location || "Chưa nhập"}
                </span>
              </div>

              {addOns.length > 0 && (
                <div className="py-1 border-b border-slate-50 dark:border-slate-800">
                  <span className="text-slate-500 block mb-1">Dịch vụ thêm:</span>
                  {addOns.map((a, i) => (
                    <div key={i} className="text-slate-700 dark:text-slate-300 pl-2">
                      • {a}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-400 block mb-1">Tổng chi phí ước tính:</span>
              <div className="text-2xl font-black text-orange-600">
                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(totalEstimated)}
              </div>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                * Chưa yêu cầu thanh toán trước. Bạn chỉ thanh toán khi đã gặp mặt thợ ảnh và thống nhất buổi chụp.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Success Modal */}
      {successBookingCode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl text-center space-y-5 animate-in zoom-in-95">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto text-3xl font-black">
              ✓
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Đặt lịch thành công!
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Yêu cầu đã được gửi đến nhiếp ảnh gia. Mã đơn của bạn là:
              </p>
              <div className="mt-3 px-4 py-2 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 font-mono text-base font-bold inline-block">
                {successBookingCode}
              </div>
            </div>

            <p className="text-xs text-slate-500">
              Nhiếp ảnh gia sẽ liên hệ hoặc xác nhận trong vòng 24 giờ. Bạn có thể theo dõi tiến độ buổi chụp tại mục Lịch của tôi.
            </p>

            <div className="flex gap-3 pt-2">
              <Button
                variant="primary"
                className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-bold"
                onClick={() => navigate("/my-bookings")}
              >
                Xem lịch của tôi
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => navigate("/")}
              >
                Về trang chủ
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

