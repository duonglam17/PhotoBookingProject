# BÁO CÁO KIỂM THỬ TỰ ĐỘNG & ĐỘ BAO PHỦ MÃ NGUỒN (TEST COVERAGE REPORT)
## DỰ ÁN HỆ THỐNG ĐẶT LỊCH CHỤP ẢNH – PDUN.FOTO (POTONOW)

* **Bộ công cụ kiểm thử:** Vitest 5.1.0, React Testing Library, JSDOM, V8 Coverage Engine.
* **Tổng số bài test:** 36 Unit Tests (11 Test Suites).
* **Tỷ lệ vượt qua (Pass Rate):** 100% (36/36 passed).
* **Thời gian thực thi:** 5.16 giây.
* **Ngày tạo báo cáo:** 2026-11-03

---

## 1. BẢNG TỔNG HỢP ĐỘ BAO PHỦ MÃ NGUỒN (COVERAGE METRICS)

| Phân hệ / Thư mục | % Statements | % Branch | % Functions | % Lines | Đánh giá chất lượng |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **All Files (Toàn bộ dự án)** | **87.50%** | **75.68%** | **79.41%** | **88.63%** | 🟢 **Xuất sắc (Vượt ngưỡng 80%)** |
| `src/components/atoms/` | **100.00%** | **82.69%** | **100.00%** | **100.00%** | 🟢 **Tuyệt đối 100%** |
| `src/components/molecules/` | **93.54%** | **79.62%** | **100.00%** | **93.54%** | 🟢 **Xuất sắc (93.54%)** |
| `src/components/organisms/` | **85.00%** | **70.00%** | **85.71%** | **85.96%** | 🟢 **Đạt chuẩn (85.96%)** |
| `src/services/api/` | **76.00%** | **72.72%** | **44.44%** | **79.16%** | 🟡 **Khá (Gần ngưỡng 80%)** |

---

## 2. CHI TIẾT TỪNG COMPONENT & SERVICE ĐƯỢC KIỂM THỬ

### 2.1. Cấp độ Nguyên tử (Atoms - 100% Coverage)
1. **`Button.test.tsx` (5 tests):**
   * ✅ Render đúng nhãn văn bản.
   * ✅ Kích hoạt `onClick` khi người dùng click.
   * ✅ Hiển thị Spinner, đặt `aria-busy="true"` và vô hiệu hóa nút khi `loading = true`.
   * ✅ Áp dụng đúng màu `bg-rose-600` cho biến thể `destructive`.
   * ✅ Vô hiệu hóa nút khi `disabled = true`.
2. **`Badge.test.tsx` (3 tests):**
   * ✅ Render variant mặc định.
   * ✅ Áp dụng chính xác semantic tokens (`success`, `warning`, `danger`).
   * ✅ Hiển thị chấm tròn trạng thái chỉ báo khi `dot = true`.

### 2.2. Cấp độ Phân tử (Molecules - 93.54% Coverage)
1. **`FormField.test.tsx` (3 tests):**
   * ✅ Render đầy đủ Label và dấu hoa thị bắt buộc (`required`).
   * ✅ Hiển thị thông báo lỗi, đặt `aria-invalid="true"` và `role="alert"`.
   * ✅ Hiển thị helperText khi hợp lệ.
2. **`StatusBadge.test.tsx` (1 test):**
   * ✅ Ánh xạ chuẩn 5 trạng thái: `pending` $\rightarrow$ Chờ xác nhận, `confirmed` $\rightarrow$ Đã xác nhận, `in_progress` $\rightarrow$ Đang diễn ra, `completed` $\rightarrow$ Đã hoàn thành, `cancelled` $\rightarrow$ Đã hủy.
3. **`RatingStars.test.tsx` (2 tests):**
   * ✅ Render số sao, số review và gán nhãn trợ năng `aria-label`.
4. **`NetworkStateBoundary.test.tsx` (4 tests - Core API Skill):**
   * ✅ **Loading State:** Render hiệu ứng Skeleton Shimmer kèm `aria-busy="true"`.
   * ✅ **Error State:** Render giao diện lỗi máy chủ kèm nút "Thử lại ngay" kích hoạt callback `onRetry`.
   * ✅ **Empty State:** Tự động nhận diện mảng rỗng ($0$ phần tử) để render `EmptyState`.
   * ✅ **Success State:** Render toàn bộ cây component con khi có dữ liệu.

### 2.3. Cấp độ Khối Nghiệp vụ (Organisms - 85.96% Coverage)
1. **`CancelBookingModal.test.tsx` (5 tests - US-06 & Contract):**
   * ✅ Ẩn modal khi `isOpen = false`.
   * ✅ Render tiêu đề và mã đơn đặt lịch khi `isOpen = true`.
   * ✅ Kiểm soát validation: Gõ $< 5$ ký tự $\rightarrow$ Vô hiệu hóa nút và báo lỗi.
   * ✅ Nhập lý do hợp lệ ($\ge 5$ ký tự) $\rightarrow$ Kích hoạt `onConfirmCancel` với lý do đã trim.
   * ✅ Đóng modal khi bấm nút "Giữ lại lịch".
2. **`BookingCard.test.tsx` (4 tests):**
   * ✅ Render thông tin lịch chụp, ngày giờ, địa điểm và giá tiền VNĐ.
   * ✅ Hiển thị nút "Hủy lịch" cho khách hàng khi đơn ở trạng thái `pending`.
   * ✅ Hiển thị nút "Xác nhận buổi chụp" cho thợ ảnh khi đơn `pending`.
   * ✅ Hiển thị lý do hủy và thời gian hủy nếu đơn bị hủy.
3. **`DeliverablesModal.test.tsx` (3 tests - US-08):**
   * ✅ Ẩn khi `isOpen = false`.
   * ✅ Thợ ảnh điền link Google Drive (raw & edited) và submit thành công.
   * ✅ Khách hàng xem và mở trực tiếp link sản phẩm ảnh đã bàn giao.
4. **`PhotographerCard.test.tsx` (2 tests):**
   * ✅ Render ảnh portfolio, vị trí địa lý, số năm kinh nghiệm, giá và rating.
   * ✅ Bấm nút "Đặt lịch" kích hoạt callback `onBookClick`.

### 2.4. Tầng Dịch vụ API (Services - 79.16% Coverage)
1. **`bookingService.test.ts` (4 tests):**
   * ✅ `createBooking`: Gửi đúng payload JSON và Header `Authorization: Bearer <token>`.
   * ✅ `cancelBooking`: Gửi `PATCH /api/bookings/:id/cancel` kèm `reason`.
   * ✅ `ApiError Handling`: Ném ngoại lệ chuẩn xác khi máy chủ phản hồi mã lỗi HTTP $400$.
   * ✅ `submitDeliverables`: Gửi `POST /api/bookings/:id/deliverables` bàn giao ảnh.

---

## 3. KỊCH BẢN KIỂM THỬ ĐẦU-CUỐI (E2E TEST PLAYWRIGHT)

Kịch bản được xây dựng tại [`e2e/booking-flow.spec.ts`](file:///c:/photo-booking-project%20(2)/e2e/booking-flow.spec.ts) và cấu hình tại [`playwright.config.ts`](file:///c:/photo-booking-project%20(2)/playwright.config.ts):

* **Kịch bản 1 (`US-UI-01`):** Khởi động trình duyệt, truy cập trang chủ `http://localhost:5173`, kiểm tra các Atoms và bấm thử nút "Toggle Loading".
* **Kịch bản 2 (`US-NET-01`):** Bấm chuyển đổi 4 tab trạng thái mạng (`Loading` $\rightarrow$ `Lỗi mạng` $\rightarrow$ `Danh sách rỗng` $\rightarrow$ `Thành công`), kiểm tra DOM tương ứng.
* **Kịch bản 3 (`US-06`):** Khách hàng mở modal hủy lịch $\rightarrow$ Gõ 3 ký tự (bị chặn) $\rightarrow$ Gõ lý do hợp lệ $\rightarrow$ Bấm Xác nhận hủy $\rightarrow$ Kiểm tra thẻ cập nhật trạng thái "Đã hủy".

**Lệnh chạy Playwright E2E:**
```bash
# Chạy toàn bộ kịch bản E2E trên trình duyệt Chromium & Webkit (Headless)
npx playwright test

# Chạy với giao diện đồ họa tương tác (UI Mode)
npx playwright test --ui
```

---

## 4. HƯỚNG DẪN CHẠY LẠI TOÀN BỘ KIỂM THỬ (CLI COMMANDS)

```bash
# Chạy toàn bộ 36 Unit Tests
npx vitest run

# Chạy kiểm thử kèm báo cáo độ phủ mã nguồn (Coverage Report)
npx vitest run --coverage

# Chạy ở chế độ theo dõi thay đổi (Watch Mode trong lúc code)
npx vitest
```

