import React, { useState } from "react";
import {
  Button,
  Badge,
  Skeleton,
} from "../components/atoms";
import {
  FormField,
  NetworkStateBoundary,
} from "../components/molecules";
import {
  BookingCard,
  PhotographerCard,
  CancelBookingModal,
  DeliverablesModal,
} from "../components/organisms";
import type { Booking, PhotographerProfile, Deliverable } from "../types";

export const DesignSystemPage: React.FC = () => {
  const [btnLoading, setBtnLoading] = useState(false);
  const [inputError, setInputError] = useState(false);
  const [networkMode, setNetworkMode] = useState<"loading" | "error" | "empty" | "success">("success");

  const [isCancelOpen, setIsCancelOpen] = useState(false);
  const [selectedBookingForCancel, setSelectedBookingForCancel] = useState<Booking | null>(null);
  const [isSubmittingCancel, setIsSubmittingCancel] = useState(false);

  const [isDeliverOpen, setIsDeliverOpen] = useState(false);
  const [selectedBookingForDeliver, setSelectedBookingForDeliver] = useState<Booking | null>(null);
  const [sampleDeliverables] = useState<Deliverable[]>([
    {
      deliverableId: 1,
      bookingId: 105,
      rawPhotosLink: "https://drive.google.com/drive/folders/sample-raw-photos",
      editedPhotosLink: "https://drive.google.com/drive/folders/sample-edited-photos",
      deliveredAt: new Date().toISOString(),
    },
  ]);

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
  ]);

  const handleConfirmCancel = async (reason: string) => {
    if (!selectedBookingForCancel) return;
    setIsSubmittingCancel(true);
    await new Promise((r) => setTimeout(r, 600));
    setSampleBookings((prev) =>
      prev.map((b) =>
        b.bookingId === selectedBookingForCancel.bookingId
          ? {
              ...b,
              status: "cancelled",
              cancellationReason: reason,
              cancelledAt: new Date().toISOString(),
            }
          : b
      )
    );
    setIsSubmittingCancel(false);
    setIsCancelOpen(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <section className="p-8 rounded-3xl bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-xl">
        <Badge variant="default" className="bg-white/20 text-white border-none mb-3">
          Atomic Design System
        </Badge>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Môi trường Kiểm thử Giao diện Trực tiếp
        </h2>
        <p className="mt-2 text-orange-100 max-w-2xl text-sm sm:text-base leading-relaxed">
          Kiểm tra độc lập các thành phần giao diện từ Atoms, Molecules đến Organisms theo chuẩn PRD.
        </p>
      </section>

      {/* 1. Atoms */}
      <section className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
          <h3 className="text-lg font-bold">1. Cấp độ Nguyên tử (Atoms Showcase)</h3>
          <Button variant="outline" size="sm" onClick={() => setBtnLoading(!btnLoading)}>
            Toggle Loading: {btnLoading ? "BẬT" : "TẮT"}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" loading={btnLoading}>Primary</Button>
          <Button variant="secondary" loading={btnLoading}>Secondary</Button>
          <Button variant="outline" loading={btnLoading}>Outline</Button>
          <Button variant="ghost" loading={btnLoading}>Ghost</Button>
          <Button variant="destructive" loading={btnLoading}>Destructive</Button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="primary" dot>Primary</Badge>
          <Badge variant="success" dot>Success</Badge>
          <Badge variant="warning" dot>Warning</Badge>
          <Badge variant="danger" dot>Danger</Badge>
        </div>
      </section>

      {/* 2. Network Boundary */}
      <section className="bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold">2. Trạng thái mạng (NetworkStateBoundary)</h3>
          <div className="flex gap-2">
            {(["loading", "error", "empty", "success"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setNetworkMode(mode)}
                className={`px-3 py-1 text-xs rounded-lg font-bold ${
                  networkMode === mode ? "bg-orange-600 text-white" : "bg-slate-100 dark:bg-slate-800"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <NetworkStateBoundary
          isLoading={networkMode === "loading"}
          error={networkMode === "error" ? "Lỗi máy chủ cơ sở dữ liệu." : null}
          isEmpty={networkMode === "empty"}
          onRetry={() => setNetworkMode("success")}
          loadingFallback={<Skeleton height={180} className="w-full" />}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {samplePhotographers.map((p) => (
              <PhotographerCard key={p.photographerId} photographer={p} />
            ))}
          </div>
        </NetworkStateBoundary>
      </section>

      <CancelBookingModal
        isOpen={isCancelOpen}
        bookingCode={selectedBookingForCancel?.bookingCode || ""}
        isSubmitting={isSubmittingCancel}
        onClose={() => setIsCancelOpen(false)}
        onConfirmCancel={handleConfirmCancel}
      />

      <DeliverablesModal
        isOpen={isDeliverOpen}
        isPhotographer={false}
        bookingCode={selectedBookingForDeliver?.bookingCode || ""}
        deliverables={sampleDeliverables}
        onClose={() => setIsDeliverOpen(false)}
      />
    </div>
  );
};

