import React, { useState } from "react";
import {
  Button,
  Input,
  Badge,
  Spinner,
  Skeleton,
} from "./components/atoms";
import {
  FormField,
  StatusBadge,
  RatingStars,
  EmptyState,
  NetworkStateBoundary,
} from "./components/molecules";
import {
  BookingCard,
  PhotographerCard,
  CancelBookingModal,
  DeliverablesModal,
} from "./components/organisms";
import type { Booking, PhotographerProfile, Deliverable } from "./types";

export function App() {
  // State quản lý thử nghiệm Atoms
  const [btnLoading, setBtnLoading] = useState(false);
  const [inputError, setInputError] = useState(false);

  // State quản lý thử nghiệm 3 Trạng thái mạng
  const [networkMode, setNetworkMode] = useState<"loading" | "error" | "empty" | "success">("success");

  // State cho Modal Hủy lịch
  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [selectedBookingForCancel, setSelectedBookingForCancel] = useState<Booking | null>(null);
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

  // State cho Modal Bàn giao ảnh
  const [isDeliverOpen, setIsDeliverOpen] = useState(false);
  const [selectedBookingForDeliver, setSelectedBookingForDeliver] = useState<Booking | null>(null);
  const [sampleDeliverables, setSampleDeliverables] = useState<Deliverable[]>([
    {
      deliverableId: 1,
      bookingId: 105,
      rawPhotosLink: "https://drive.google.com/drive/folders/sample-raw-photos",
      editedPhotosLink: "https://drive.google.com/drive/folders/sample-edited-photos",
      deliveredAt: new Date().toISOString(),
    },
  ]);

  // Dữ liệu mẫu thợ ảnh
  const samplePhotographers: PhotographerProfile[] = [
    {
      photographerId: 1,
      userId: 10,
      fullName: "Lê Hoàng Long",
      email: "long.le@example.com",
      phone: "0901234567",
      location: "Hà Nội",
      experience: "5 năm kinh nghiệm",
      equipment: "Sony A7 IV, Lens 85mm f/1.4 GM, 35mm f/1.4 GM",
      portfolioUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80",
      status: "active",
      avgRating: 4.9,
      reviewCount: 38,
      startingPrice: 1500000,
    },
    {
      photographerId: 2,
      userId: 11,
      fullName: "Nguyễn Mai Anh",
      email: "maianh@example.com",
      phone: "0912345678",
      location: "Đà Nẵng",
      experience: "3 năm kinh nghiệm",
      equipment: "Canon EOS R6 Mark II, Lens 24-70mm f/2.8L",
      portfolioUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80",
      status: "active",
      avgRating: 5.0,
      reviewCount: 24,
      startingPrice: 1200000,
    },
  ];

  // Dữ liệu mẫu đơn đặt lịch
  const [sampleBookings, setSampleBookings] = useState<Booking[]>([
    {
      bookingId: 105,
      bookingCode: "BK-8F32C0D1",
      userId: 2,
      packageId: 1,
      photographerId: 1,
      photographerName: "Lê Hoàng Long",
      clientName: "Nguyễn Văn Tuấn",
      clientPhone: "0988776655",
      packageName: "Chụp kỷ niệm Cặp đôi Ngoại cảnh",
      price: 1800000,
      bookingDate: "2026-11-20",
      startTime: "09:00:00",
      location: "Phố cổ Hà Nội, Hoàn Kiếm",
      status: "confirmed",
      createdAt: "2026-11-01T10:00:00Z",
    },
    {
      bookingId: 106,
      bookingCode: "BK-9A71BC04",
      userId: 2,
      packageId: 2,
      photographerId: 2,
      photographerName: "Nguyễn Mai Anh",
      clientName: "Trần Thị Bích",
      clientPhone: "0911223344",
      packageName: "Chụp ảnh Gia đình Studio 4 người",
      price: 2500000,
      bookingDate: "2026-11-25",
      startTime: "14:30:00",
      location: "Studio POTONOW Cầu Giấy, Hà Nội",
      status: "pending",
      createdAt: "2026-11-02T08:30:00Z",
    },
    {
      bookingId: 107,
      bookingCode: "BK-120CD98B",
      userId: 2,
      packageId: 3,
      photographerId: 1,
      photographerName: "Lê Hoàng Long",
      clientName: "Đặng Minh Tâm",
      clientPhone: "0933445566",
      packageName: "Chụp Lookbook Thời trang",
      price: 3200000,
      bookingDate: "2026-10-15",
      startTime: "10:00:00",
      location: "Công viên Yên Sở, Hoàng Mai",
      status: "completed",
      createdAt: "2026-10-10T09:00:00Z",
    },
  ]);

  // Xử lý xác nhận lịch
  const handleConfirmBooking = (bookingId: number) => {
    setSampleBookings((prev) =>
      prev.map((b) => (b.bookingId === bookingId ? { ...b, status: "confirmed" } : b))
    );
  };

  // Mở modal hủy lịch
  const handleOpenCancel = (booking: Booking) => {
    setSelectedBookingForCancel(booking);
    setIsCancelOpen(true);
  };

  // Xác nhận hủy lịch
  const handleConfirmCancel = async (reason: string) => {
    if (!selectedBookingForCancel) return;
    setIsSubmittingCancel(true);

    // Giả lập network delay 800ms
    await new Promise((r) => setTimeout(r, 800));

    setSampleBookings((prev) =>
      prev.map((b) =>
        b.bookingId === selectedBookingForCancel.bookingId
          ? {
            ...b,
            status: "cancelled",
            cancellationReason: reason,
            cancelledAt: new Date().toISOString(),
            cancelledBy: "client",
          }
          : b
      )
    );
    setIsSubmittingCancel(false);
  };

  // Mở modal bàn giao ảnh
  const handleOpenDeliverables = (booking: Booking) => {
    setSelectedBookingForDeliver(booking);
    setIsDeliverOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20">
      {/* Header Điều hướng */}
      <header className="sticky top-0 z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white font-black text-xl shadow-md shadow-indigo-500/20">
              P
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight text-slate-900 dark:text-slate-100 leading-none">
                PDUN.FOTO <span className="text-indigo-600 font-normal text-xs ml-1">POTONOW UI</span>
              </h1>
              <span className="text-[11px] text-slate-400 font-medium">Design System & Component Playground</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="primary" size="sm">Vite + React SPA</Badge>
            <Badge variant="success" size="sm">Tailwind CSS</Badge>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-12">
        {/* Banner Giới thiệu */}
        <section className="p-8 rounded-3xl bg-gradient-to-r from-indigo-600 to-violet-700 text-white shadow-xl shadow-indigo-600/10">
          <Badge variant="default" className="bg-white/20 text-white border-none mb-3">
            Atomic Design System
          </Badge>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Môi trường Kiểm thử Giao diện Trực tiếp
          </h2>
          <p className="mt-2 text-indigo-100 max-w-2xl text-sm sm:text-base leading-relaxed">
            Kiểm tra độc lập các thành phần giao diện từ cấp độ Nguyên tử (Atoms), Phân tử (Molecules) đến Khối nghiệp vụ hoàn chỉnh (Organisms) theo đúng tài liệu đặc tả PRD và OpenAPI.
          </p>
        </section>

        {/* 1. THỬ NGHIỆM ATOMS */}
        <section className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">1. Cấp độ Nguyên tử (Atoms Showcase)</h3>
              <p className="text-xs text-slate-500">Các thành phần giao diện cơ bản nhất, không chia nhỏ được nữa.</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setBtnLoading(!btnLoading)}
            >
              Toggle Loading: {btnLoading ? "Đang BẬT" : "Đang TẮT"}
            </Button>
          </div>

          {/* Buttons */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Nút bấm (Buttons & Variants)</h4>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary" loading={btnLoading}>Primary</Button>
              <Button variant="secondary" loading={btnLoading}>Secondary</Button>
              <Button variant="outline" loading={btnLoading}>Outline</Button>
              <Button variant="ghost" loading={btnLoading}>Ghost</Button>
              <Button variant="destructive" loading={btnLoading}>Destructive</Button>
              <Button variant="primary" size="sm">Small</Button>
              <Button variant="primary" size="lg">Large</Button>
            </div>
          </div>

          {/* Badges */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Huy hiệu Trạng thái (Badges)</h4>
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="primary" dot>Primary</Badge>
              <Badge variant="success" dot>Success</Badge>
              <Badge variant="warning" dot>Warning</Badge>
              <Badge variant="danger" dot>Danger</Badge>
              <Badge variant="info" dot>Info</Badge>
              <Badge variant="neutral" dot>Neutral</Badge>
            </div>
          </div>

          {/* Inputs & FormField */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <FormField
              label="Họ và tên khách hàng"
              placeholder="Nguyễn Văn A"
              required
              helperText="Nhập đầy đủ tên theo CMND/CCCD."
            />
            <FormField
              label="Số điện thoại liên hệ"
              placeholder="0912 345 678"
              required
              errorText={inputError ? "Số điện thoại không đúng định dạng 10 chữ số." : undefined}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setInputError(!inputError)}
                  className="text-xs text-indigo-600 font-semibold"
                >
                  {inputError ? "Tắt lỗi" : "Bật lỗi"}
                </button>
              }
            />
          </div>
        </section>

        {/* 2. THỬ NGHIỆM 3 TRẠNG THÁI MẠNG (NETWORK STATE BOUNDARY) */}
        <section className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                2. Xử lý 3 Trạng thái Mạng (API Integration Skill)
              </h3>
              <p className="text-xs text-slate-500">Thử nghiệm chuyển đổi tức thì giữa: Loading (Skeleton), Error (Fallback), Empty State, và Success.</p>
            </div>

            <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setNetworkMode("loading")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${networkMode === "loading" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                1. Loading
              </button>
              <button
                type="button"
                onClick={() => setNetworkMode("error")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${networkMode === "error" ? "bg-white text-rose-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                2. Lỗi mạng
              </button>
              <button
                type="button"
                onClick={() => setNetworkMode("empty")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${networkMode === "empty" ? "bg-white text-amber-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                3. Danh sách rỗng
              </button>
              <button
                type="button"
                onClick={() => setNetworkMode("success")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${networkMode === "success" ? "bg-white text-emerald-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
              >
                4. Dữ liệu thành công
              </button>
            </div>
          </div>

          <NetworkStateBoundary
            isLoading={networkMode === "loading"}
            error={networkMode === "error" ? "Mã lỗi 500: Kết nối máy chủ cơ sở dữ liệu bị gián đoạn." : null}
            isEmpty={networkMode === "empty"}
            onRetry={() => setNetworkMode("success")}
            loadingFallback={
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Skeleton height={200} className="w-full" />
                <Skeleton height={200} className="w-full" />
              </div>
            }
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {samplePhotographers.map((p) => (
                <PhotographerCard
                  key={p.photographerId}
                  photographer={p}
                  onBookClick={() => alert(`Bấm đặt lịch với thợ ảnh: ${p.fullName}`)}
                  onViewProfile={() => alert(`Xem chi tiết hồ sơ: ${p.fullName}`)}
                />
              ))}
            </div>
          </NetworkStateBoundary>
        </section>

        {/* 3. THỬ NGHIỆM ORGANISMS (BOOKINGS & DIALOGS) */}
        <section className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                3. Quản lý Đơn đặt lịch & Hộp thoại (Booking Lifecycle)
              </h3>
              <p className="text-xs text-slate-500">Mô phỏng đầy đủ chu trình: Chờ duyệt $\rightarrow$ Xác nhận $\rightarrow$ Hủy đơn kèm lý do $\rightarrow$ Bàn giao link ảnh.</p>
            </div>
          </div>

          <div className="space-y-4">
            {sampleBookings.map((b) => (
              <BookingCard
                key={b.bookingId}
                booking={b}
                onConfirm={handleConfirmBooking}
                onCancelClick={handleOpenCancel}
                onViewDeliverables={handleOpenDeliverables}
              />
            ))}
          </div>
        </section>
      </main>

      {/* Modal Hủy lịch (US-06) */}
      <CancelBookingModal
        isOpen={isCancelOpen}
        bookingCode={selectedBookingForCancel?.bookingCode || ""}
        isSubmitting={isSubmittingCancel}
        onClose={() => setIsCancelOpen(false)}
        onConfirmCancel={handleConfirmCancel}
      />

      {/* Modal Bàn giao / Xem link ảnh (US-08) */}
      <DeliverablesModal
        isOpen={isDeliverOpen}
        isPhotographer={false}
        bookingCode={selectedBookingForDeliver?.bookingCode || ""}
        deliverables={sampleDeliverables}
        onClose={() => setIsDeliverOpen(false)}
      />
    </div>
  );
}

export default App;

