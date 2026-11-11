# KIẾN TRÚC FRONTEND & THƯ VIỆN COMPONENT CHUẨN HÓA
## HỆ THỐNG ĐẶT LỊCH CHỤP ẢNH – PDUN.FOTO (POTONOW)

Tài liệu này tổng hợp toàn bộ cấu trúc thư mục, quy tắc thiết kế thành phần (Atomic Design), hệ thống Design System áp dụng Tailwind CSS / Shadcn conventions, và mẫu xử lý 3 trạng thái mạng cho dự án.

---

## 1. CẤU TRÚC THƯ MỤC CHUẨN HÓA (ATOMIC DESIGN)

Thư mục `src/components/` được phân tách nghiêm ngặt từ nhỏ đến lớn:

```
src/
├── types/
│   └── index.ts                 # Toàn bộ Types & Interfaces bám sát OpenAPI Spec
├── services/
│   └── api/
│       ├── apiClient.ts         # Wrapper Fetch chuẩn hóa JWT, Header, Error envelope
│       └── bookingService.ts    # Service gọi các API đặt lịch, hủy lịch, bàn giao ảnh
└── components/
    ├── atoms/                   # Cấp độ 1: Nguyên tử (Indivisible, không phụ thuộc)
    │   ├── Button.tsx           # Nút bấm đa biến thể, tích hợp loading spinner giữ nguyên kích thước
    │   ├── Input.tsx            # Input chuẩn hóa với error state, focus ring, prefix/suffix icons
    │   ├── Badge.tsx            # Huy hiệu trạng thái semantic (success, warning, danger, neutral)
    │   ├── Spinner.tsx          # Vòng xoay tải dữ liệu với hỗ trợ trợ năng a11y role="status"
    │   ├── Skeleton.tsx         # Khung xương chờ tải trang shimmer animation chống giật layout (CLS)
    │   └── index.ts
    ├── molecules/               # Cấp độ 2: Phân tử (Kết hợp 2-3 atoms cho 1 mục đích cụ thể)
    │   ├── FormField.tsx        # Label + Input + Error message + Helper text (chuẩn ARIA)
    │   ├── StatusBadge.tsx      # Ánh xạ trạng thái Booking (pending, confirmed, v.v.) sang badge
    │   ├── RatingStars.tsx      # Đánh giá số sao trực quan từ 1 đến 5 sao
    │   ├── EmptyState.tsx       # Giao diện trống chuẩn hóa: first-use, no-results, error-empty, success
    │   ├── NetworkStateBoundary.tsx # Bộ bao bọc xử lý triệt để 3 trạng thái mạng
    │   └── index.ts
    └── organisms/               # Cấp độ 3: Sinh vật (Khối giao diện nghiệp vụ hoàn chỉnh)
        ├── PhotographerCard.tsx # Thẻ hồ sơ thợ ảnh: avatar, giá, kinh nghiệm, rating, nút đặt lịch
        ├── BookingCard.tsx      # Thẻ buổi chụp: mã đơn, ngày giờ, địa điểm, trạng thái, nút hành động
        ├── CancelBookingModal.tsx # Hộp thoại hủy lịch có kiểm soát độ dài lý do (5 - 500 ký tự)
        ├── DeliverablesModal.tsx # Hộp thoại bàn giao / xem link Drive ảnh gốc & ảnh sửa
        └── index.ts
```

---

## 2. KIỂM SOÁT DESIGN SYSTEM (DESIGN SYSTEM ENFORCEMENT)

Hệ thống loại bỏ hoàn toàn việc viết CSS ngẫu nhiên hay inline styles lặp lại, thay thế bằng bộ token chuẩn xác trong `tailwind.config.js`:

| Yếu tố | Token Design System | Quy định sử dụng |
| :--- | :--- | :--- |
| **Màu chính (Primary)** | `indigo-600`, `indigo-700` | Nút bấm chính, tiêu đề nổi bật, liên kết điều hướng |
| **Màu cảnh báo (Warning)** | `amber-500`, `amber-50` | Trạng thái Chờ xác nhận (`pending`), đánh giá sao |
| **Màu thành công (Success)** | `emerald-600`, `emerald-50` | Trạng thái Đã xác nhận (`confirmed`), bàn giao ảnh |
| **Màu nguy hiểm (Danger)** | `rose-600`, `rose-50` | Hủy đơn (`cancelled`), thông báo lỗi validation |
| **Bo góc (Radius)** | `rounded-lg` (8px), `rounded-2xl` (16px) | Thẻ card, modal dialog, ô nhập liệu |
| **Độ bóng (Shadow)** | `shadow-sm`, `shadow-md`, `shadow-xl` | Phân tầng chiều sâu thị giác (Elevation) |

---

## 3. MẪU XỬ LÝ 3 TRẠNG THÁI MẠNG (API INTEGRATION SKILL)

`NetworkStateBoundary` bảo đảm không bao giờ để người dùng nhìn thấy màn hình trắng hoặc giao diện bị đơ (frozen UI):

```tsx
<NetworkStateBoundary
  isLoading={isLoading}
  error={error}
  data={bookings}
  onRetry={fetchBookings}
  loadingFallback={<BookingListSkeleton />}
  emptyFallback={
    <EmptyState
      type="first-use"
      title="Bạn chưa có lịch chụp nào"
      description="Hãy khám phá danh sách thợ ảnh chuyên nghiệp và đặt lịch ngay hôm nay!"
      actionLabel="Tìm thợ ảnh ngay"
      onAction={() => router.push("/photographers")}
    />
  }
>
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    {bookings.map((booking) => (
      <BookingCard key={booking.bookingId} booking={booking} />
    ))}
  </div>
</NetworkStateBoundary>
```

### Các trạng thái được xử lý:
1. **Loading State:** Tự động kích hoạt hiệu ứng Skeleton Shimmer mô phỏng đúng kích thước khối nội dung sắp nạp, chống hiện tượng giật chuyển bố cục (Cumulative Layout Shift - CLS).
2. **Error State:** Hiển thị thông điệp lỗi rõ ràng bằng ngôn ngữ tự nhiên kèm nút **"Thử lại ngay" (Retry CTA)**.
3. **Success State (Bao gồm Empty State):** Nếu mảng dữ liệu trả về rỗng ($0$ phần tử), tự động kích hoạt `EmptyState` tương ứng thay vì render giao diện trống trơn.

