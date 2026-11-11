# PRODUCT REQUIREMENTS DOCUMENT (PRD)
## DỰ ÁN HỆ THỐNG ĐẶT LỊCH CHỤP ẢNH – PDUN.FOTO (POTONOW)

* **Tài liệu:** Product Requirements Document (PRD)
* **Phiên bản:** 1.0.0
* **Tác giả:** Senior Business Analyst (BA)
* **Trạng thái:** Sẵn sàng thẩm định (Ready for Review)
* **Ngày tạo:** 2026-11-03

---

## 1. TỔNG QUAN SẢN PHẨM (PRODUCT OVERVIEW)

### 1.1. Bối cảnh & Vấn đề thị trường (Problem Statement)
* **Đối với Khách hàng (Client):** 
  * Khó khăn trong việc tìm kiếm nhiếp ảnh gia tự do (freelancer) phù hợp về phong cách, mức giá và địa điểm.
  * Thiếu minh bạch về bảng giá, gói chụp và sản phẩm bàn giao thực tế (số lượng ảnh sửa, ảnh gốc).
  * Quy trình trao đổi, đặt lịch và thỏa thuận qua tin nhắn mạng xã hội rời rạc, dễ dẫn đến quên lịch hoặc trùng lịch.
* **Đối với Nhiếp ảnh gia (Photographer):**
  * Thiếu kênh quảng bá hồ sơ năng lực uy tín (Portfolio) để tiếp cận khách hàng tiềm năng.
  * Khó khăn trong việc theo dõi lịch chụp trong tháng (dễ bị chồng chéo khung giờ).
  * Đối mặt với rủi ro khách hàng hủy lịch cận giờ không có lý do rõ ràng.
* **Đối với Quản trị viên (Admin):**
  * Cần một hệ thống kiểm duyệt chất lượng tay nghề của thợ ảnh để bảo đảm uy tín nền tảng và giám sát toàn diện lưu lượng dịch vụ.

### 1.2. Tầm nhìn & Mục tiêu sản phẩm (Product Vision & Goals)
PDUN.FOTO là nền tảng kết nối trực tiếp hai chiều giữa Khách hàng và Nhiếp ảnh gia, chuẩn hóa toàn bộ quy trình từ khám phá thợ ảnh, chọn gói chụp, xác nhận lịch trình, thanh toán, đến bàn giao sản phẩm và đánh giá chất lượng.

**Chỉ số đo lường hiệu quả (KPIs):**
1. **Tỷ lệ hoàn thành đơn đặt lịch (Booking Completion Rate):** Đạt $\ge 85\%$.
2. **Thời gian thợ ảnh phản hồi đơn mới (Response Time):** Trung bình dưới 4 giờ.
3. **Tỷ lệ hủy lịch phút chót (Late Cancellation Rate):** Giảm dưới $5\%$ nhờ quy trình hủy lịch minh bạch có điều kiện chặn.
4. **Tỷ lệ khách hàng quay lại hoặc gửi đánh giá:** Đạt trên $40\%$ tổng số buổi chụp thành công.

---

## 2. CHÂN DUNG NGƯỜI DÙNG (USER PERSONAS)

```mermaid
mindmap
  root((Người dùng Hệ thống))
    Guest (Khách vãng lai)
      Khám phá portfolio
      Xem bảng giá & danh mục
      Đọc cẩm nang nhiếp ảnh
    Client (Khách hàng)
      Tìm kiếm thợ theo bộ lọc
      Tạo yêu cầu đặt lịch
      Hủy lịch kèm lý do
      Nhận ảnh & Gửi đánh giá
    Photographer (Nhiếp ảnh gia)
      Tạo hồ sơ năng lực
      Quản lý bảng lịch tháng
      Xác nhận / Từ chối lịch
      Bàn giao link sản phẩm
    Admin (Quản trị viên)
      Phê duyệt hồ sơ thợ ảnh
      Quản lý người dùng & phân quyền
      Theo dõi phân tích lưu lượng
```

---

## 3. DANH SÁCH CÁC EPIC CHỦ CHỐT (CORE EPICS)

| STT | Mã Epic | Tên Epic | Phạm vi nghiệp vụ |
| :---: | :--- | :--- | :--- |
| 1 | **EPIC-AUTH** | Quản lý Xác thực & Tài khoản | Đăng ký, Đăng nhập, Phân quyền RBAC, Quên mật khẩu OTP |
| 2 | **EPIC-CATALOG** | Khám phá & Hồ sơ Nhiếp ảnh gia | Danh bạ thợ ảnh, Bộ lọc địa điểm/giá, Portfolio ảnh mẫu |
| 3 | **EPIC-BOOKING** | Vòng đời Đơn đặt lịch (Core) | Tạo đơn đặt lịch, Kiểm tra trùng lịch, Quản lý trạng thái |
| 4 | **EPIC-CANCEL** | Quản lý Hủy lịch chụp | Khách hủy đơn, Ghi nhận lý do, Giải phóng lịch |
| 5 | **EPIC-SCHEDULE**| Bảng lịch thông minh (Big Calendar)| Xem lịch trình trực quan theo tháng, Popover chi tiết buổi chụp |
| 6 | **EPIC-DELIVER** | Bàn giao Sản phẩm & Đánh giá | Trả link ảnh gốc/sửa, Đánh giá sao & Nhận xét |
| 7 | **EPIC-ADMIN** | Quản trị Nền tảng & Kiểm duyệt | Duyệt hồ sơ thợ mới, Thống kê Traffic Analytics |

---

## 4. CHI TIẾT USER STORIES THEO ĐỊNH DẠNG CHUẨN GHERKIN

---

### EPIC 1: QUẢN LÝ XÁC THỰC & TÀI KHOẢN (EPIC-AUTH)

#### US-01: Đăng ký tài khoản Khách hàng
> **As a** Khách vãng lai,  
> **I want to** đăng ký tài khoản bằng email, số điện thoại và mật khẩu,  
> **So that** tôi có thể đăng nhập và sử dụng dịch vụ đặt lịch chụp ảnh trên hệ thống.

* **Scenario 1: Đăng ký tài khoản thành công (Happy Path)**
  * **Given** tôi là khách vãng lai đang ở trang Đăng ký
  * **When** tôi nhập đầy đủ họ tên hợp lệ, email chưa từng đăng ký `lan.nguyen@example.com`, số điện thoại `0912345678`, mật khẩu 8 ký tự và chọn vai trò `client`
  * **And** tôi bấm nút "Đăng ký"
  * **Then** hệ thống tạo tài khoản mới với mật khẩu được mã hóa an toàn
  * **And** chuyển hướng tôi sang trang Đăng nhập kèm thông báo "Đăng ký tài khoản thành công! Vui lòng đăng nhập."

* **Scenario 2: Đăng ký thất bại do trùng Email hoặc Số điện thoại (Edge Case)**
  * **Given** hệ thống đã có tài khoản mang email `lan.nguyen@example.com`
  * **When** tôi cố gắng đăng ký tài khoản mới với email `lan.nguyen@example.com`
  * **Then** hệ thống từ chối tạo bản ghi
  * **And** hiển thị thông báo lỗi "Email này đã được sử dụng trên hệ thống."
  * **And** giữ nguyên các dữ liệu hợp lệ khác trên form đăng ký.

---

#### US-02: Đăng nhập và Cấp phát Token (JWT)
> **As a** Người dùng đã có tài khoản,  
> **I want to** đăng nhập bằng email và mật khẩu,  
> **So that** tôi được hệ thống xác thực và điều hướng tới phân hệ tương ứng với vai trò của mình.

* **Scenario 1: Đăng nhập thành công với vai trò Thợ ảnh**
  * **Given** tôi có tài khoản vai trò `photographer` hợp lệ
  * **When** tôi nhập đúng email và mật khẩu tại form Đăng nhập và bấm "Đăng nhập"
  * **Then** hệ thống cấp phát một JSON Web Token (JWT) chứa `userId` và `role = 'photographer'`
  * **And** lưu trữ thông tin phiên đăng nhập ở trình duyệt
  * **And** tự động điều hướng tôi về trang quản lý lịch trình thợ ảnh `/pages/my-bookings.html`.

* **Scenario 2: Đăng nhập thất bại do sai mật khẩu**
  * **Given** tài khoản tồn tại trên hệ thống
  * **When** tôi nhập sai mật khẩu và bấm "Đăng nhập"
  * **Then** hệ thống từ chối cấp token
  * **And** hiển thị thông báo lỗi bảo mật: "Email hoặc mật khẩu không chính xác." (không tiết lộ trường nào bị sai).

---

### EPIC 2: KHÁM PHÁ & HỒ SƠ THỢ ẢNH (EPIC-CATALOG)

#### US-03: Tìm kiếm & Lọc Nhiếp ảnh gia
> **As a** Khách hàng,  
> **I want to** lọc danh sách thợ ảnh theo địa điểm, mức giá và thể loại chụp,  
> **So that** tôi nhanh chóng tìm được thợ ảnh phù hợp nhất với nhu cầu và ngân sách của mình.

* **Scenario 1: Lọc thợ ảnh thỏa mãn điều kiện**
  * **Given** tôi đang ở trang danh mục Tìm kiếm Thợ ảnh
  * **When** tôi chọn khu vực "Hà Nội", mức ngân sách "Dưới 2.000.000 VNĐ", và kinh nghiệm "Trên 3 năm"
  * **Then** hệ thống chỉ hiển thị danh sách các thợ ảnh có trạng thái hồ sơ là `active` thỏa mãn cả 3 tiêu chí trên
  * **And** hiển thị tổng số lượng kết quả phù hợp tìm thấy.

* **Scenario 2: Không tìm thấy kết quả phù hợp (Empty State)**
  * **Given** tôi nhập tiêu chí lọc mà không có thợ ảnh nào đáp ứng
  * **When** hệ thống truy vấn dữ liệu
  * **Then** hiển thị giao diện trống thân thiện: "Không tìm thấy thợ ảnh phù hợp với tiêu chí lọc của bạn. Vui lòng mở rộng khoảng tìm kiếm!"
  * **And** cung cấp nút "Xóa bộ lọc" để trở về danh sách mặc định.

---

### EPIC 3: VÒNG ĐỜI ĐẶT LỊCH CHỤP (EPIC-BOOKING)

#### US-04: Khách hàng tạo đơn đặt lịch chụp mới
> **As a** Khách hàng đã đăng nhập,  
> **I want to** chọn một thợ ảnh, chọn gói chụp, ngày giờ và mô tả mong muốn của mình,  
> **So that** tôi gửi yêu cầu giữ lịch chính thức tới thợ ảnh đó.

* **Scenario 1: Tạo đơn đặt lịch thành công (Happy Path)**
  * **Given** tôi đã đăng nhập với vai trò `client` và đã chọn thợ ảnh `Nguyễn Văn A` (đang ở trạng thái `active`)
  * **When** tôi chọn gói chụp "Gia đình Ngoại cảnh", ngày chụp `2026-11-20`, giờ chụp `09:00:00`, địa điểm "Công viên Yên Sở"
  * **And** nhập tiêu đề yêu cầu "Chụp kỷ niệm gia đình 4 người", ngân sách tối thiểu `1500000`, tối đa `2000000`
  * **And** bấm nút "Xác nhận gửi yêu cầu đặt lịch"
  * **Then** hệ thống tự động sinh mã đơn duy nhất (ví dụ: `BK-9A71BC04`)
  * **And** ghi nhận bản ghi mới vào cơ sở dữ liệu với trạng thái mặc định là `pending`
  * **And** chuyển tôi tới trang lịch chụp của tôi với thông báo "Yêu cầu đặt lịch đã được gửi tới thợ ảnh thành công!"

* **Scenario 2: Chặn tạo đơn khi không chọn thợ ảnh hoặc gói chụp không tồn tại**
  * **Given** tôi cố tình gửi yêu cầu mà không có `packageId` hoặc chọn thợ ảnh đang ở trạng thái `pending`/`inactive`
  * **When** API tiếp nhận dữ liệu
  * **Then** hệ thống phản hồi mã lỗi `400 Bad Request`
  * **And** trả về thông báo lỗi: "Nhiếp ảnh gia hiện chưa nhận đặt lịch hoặc gói chụp không khả dụng."
  * **And** không có bản ghi booking mới nào được tạo trong database.

---

#### US-05: Nhiếp ảnh gia xác nhận nhận lịch chụp
> **As a** Nhiếp ảnh gia,  
> **I want to** xem chi tiết yêu cầu đặt lịch và bấm xác nhận,  
> **So that** tôi thông báo cho khách hàng biết tôi sẽ đảm nhận buổi chụp theo đúng thỏa thuận.

* **Scenario 1: Thợ ảnh xác nhận đơn chờ thành công**
  * **Given** tôi đã đăng nhập với vai trò `photographer`
  * **And** có một đơn đặt lịch ID `105` được gửi đích danh cho tôi với trạng thái `pending`
  * **When** tôi bấm nút "Xác nhận buổi chụp"
  * **Then** hệ thống cập nhật trạng thái đơn đặt lịch `105` từ `pending` sang `confirmed`
  * **And** hiển thị thông báo "Đã xác nhận buổi chụp thành công!"
  * **And** buổi chụp này chuyển sang hiển thị màu xanh (Confirmed) trên bảng lịch tháng của tôi.

* **Scenario 2: Xung đột khi đơn đã bị hủy trước đó (Race Condition)**
  * **Given** đơn đặt lịch ID `105` đã bị khách hàng bấm hủy cách đó vài phút (`status = 'cancelled'`)
  * **When** tôi mở màn hình cũ và bấm "Xác nhận buổi chụp"
  * **Then** hệ thống kiểm tra điều kiện chặn và phát hiện trạng thái không còn là `pending`
  * **And** phản hồi mã `409 Conflict`
  * **And** hiển thị thông báo: "Lịch này đã được xử lý hoặc khách hàng đã hủy yêu cầu."

---

### EPIC 4: QUẢN LÝ HỦY LỊCH CHỤP (EPIC-CANCEL)

#### US-06: Khách hàng chủ động hủy đơn đặt lịch (kèm lý do)
> **As a** Khách hàng,  
> **I want to** hủy đơn đặt lịch của chính mình khi có việc đột xuất và cung cấp lý do hủy cụ thể,  
> **So that** thợ ảnh được giải phóng lịch trống và hệ thống ghi nhận lịch sử minh bạch.

* **Scenario 1: Hủy đơn thành công khi đơn đang ở trạng thái `pending` hoặc `confirmed`**
  * **Given** tôi là khách hàng sở hữu đơn đặt lịch `BK-8F32C0D1` đang có trạng thái `confirmed`
  * **When** tôi bấm nút "Hủy lịch", một hộp thoại (Modal) mở ra yêu cầu nhập lý do
  * **And** tôi nhập lý do: "Gia đình có việc bận đột xuất vào cuối tuần không thể tham gia" (độ dài 60 ký tự)
  * **And** tôi xác nhận bấm "Xác nhận hủy lịch"
  * **Then** hệ thống gọi API `PATCH /api/bookings/:id/cancel`
  * **And** cập nhật trạng thái đơn sang `cancelled`
  * **And** ghi nhận an toàn lý do hủy, `cancelledAt` và `cancelledBy: 'client'` vào trường `notes`
  * **And** cập nhật giao diện ngay lập tức với nhãn màu xám "Đã hủy" và vô hiệu hóa nút hủy.

* **Scenario 2: Chặn hủy đơn khi buổi chụp đang diễn ra hoặc đã hoàn thành**
  * **Given** đơn đặt lịch của tôi đã chuyển sang trạng thái `in_progress` hoặc `completed`
  * **When** tôi cố gắng gửi yêu cầu hủy đơn
  * **Then** hệ thống từ chối yêu cầu với mã lỗi `400 Bad Request`
  * **And** hiển thị thông báo lỗi: "Không thể hủy đơn đặt lịch khi buổi chụp đang diễn ra hoặc đã hoàn tất."

* **Scenario 3: Lý do hủy không hợp lệ (Dưới 5 ký tự)**
  * **Given** tôi mở modal hủy đơn
  * **When** tôi chỉ nhập lý do quá ngắn "Bận" (3 ký tự) hoặc bỏ trống và bấm xác nhận
  * **Then** hệ thống chặn ngay tại giao diện và hiển thị cảnh báo: "Lý do hủy bắt buộc phải có từ 5 đến 500 ký tự."
  * **And** không gửi request lên máy chủ.

---

### EPIC 5: BẢNG LỊCH THÔNG MINH CHO THỢ ẢNH (EPIC-SCHEDULE)

#### US-07: Xem lịch trình tháng dạng Big Calendar & Thẻ chi tiết (Popover)
> **As a** Nhiếp ảnh gia,  
> **I want to** nhìn thấy tổng quan lịch làm việc của cả tháng trên một giao diện lịch trực quan,  
> **So that** tôi chủ động sắp xếp thời gian biểu và không bao giờ bị nhận trùng lịch.

* **Scenario 1: Hiển thị các chấm sự kiện trên ô ngày**
  * **Given** tôi đang ở trang Quản lý lịch chụp tháng 11/2026
  * **When** lịch tải xong dữ liệu từ API
  * **Then** mỗi ô ngày có lịch chụp sẽ hiển thị số lượng buổi chụp và nhãn màu tương ứng theo trạng thái (Vàng: Chờ xác nhận, Xanh lá: Đã chốt, Xám: Đã hủy).

* **Scenario 2: Di chuột (Hover) xem nhanh thông tin buổi chụp**
  * **Given** ngày 15/11/2026 có 2 buổi chụp
  * **When** tôi di chuột vào ô ngày 15
  * **Then** một thẻ thông tin (Popover Card) hiển thị danh sách 2 buổi chụp gồm: Tên khách hàng, Số điện thoại (kèm nút bấm gọi ngay), Gói chụp, Giờ hẹn và Địa điểm chi tiết.

---

### EPIC 6: BÀN GIAO SẢN PHẨM & ĐÁNH GIÁ (EPIC-DELIVER)

#### US-08: Thợ ảnh bàn giao link ảnh sản phẩm
> **As a** Nhiếp ảnh gia,  
> **I want to** đính kèm đường dẫn lưu trữ đám mây (Google Drive/Dropbox) chứa ảnh gốc và ảnh đã chỉnh sửa,  
> **So that** khách hàng có thể truy cập và tải toàn bộ ảnh buổi chụp về.

* **Scenario 1: Bàn giao link ảnh thành công và hoàn tất buổi chụp**
  * **Given** buổi chụp `105` đã diễn ra xong
  * **When** tôi nhập link ảnh gốc `https://drive.google.com/drive/folders/raw123` và link ảnh chỉnh sửa `https://drive.google.com/drive/folders/retouched123`
  * **And** bấm nút "Bàn giao sản phẩm & Hoàn thành"
  * **Then** hệ thống lưu thông tin vào bảng `booking_deliverables`
  * **And** chuyển trạng thái đơn đặt lịch sang `completed`
  * **And** gửi thông báo sẵn sàng tải ảnh đến tài khoản của khách hàng.

---

#### US-09: Khách hàng đánh giá chất lượng (Review & Rating)
> **As a** Khách hàng đã hoàn thành buổi chụp,  
> **I want to** chấm điểm số sao (1-5 sao) và để lại nhận xét công khai,  
> **So that** tôi phản hồi trải nghiệm dịch vụ và giúp cộng đồng có thêm căn cứ lựa chọn thợ ảnh.

* **Scenario 1: Gửi đánh giá hợp lệ**
  * **Given** đơn đặt lịch `BK-8F32C0D1` của tôi đang ở trạng thái `completed` và chưa từng được đánh giá
  * **When** tôi chọn mức điểm 5 sao và nhập nhận xét: "Thợ chụp rất nhiệt tình, hướng dẫn tạo dáng chuyên nghiệp, ảnh trả rất đúng hẹn!"
  * **And** bấm "Gửi đánh giá"
  * **Then** hệ thống ghi nhận bản ghi vào bảng `reviews` liên kết với `photographer_id`
  * **And** điểm đánh giá trung bình của thợ ảnh được tính toán lại ngay lập tức
  * **And** đánh giá của tôi xuất hiện công khai trên trang Portfolio của thợ ảnh.

* **Scenario 2: Chặn đánh giá trùng lặp**
  * **Given** tôi đã hoàn tất đánh giá cho đơn đặt lịch này trước đó
  * **When** tôi truy cập lại đơn đặt lịch
  * **Then** nút "Đánh giá" bị ẩn hoặc chuyển thành nhãn "Đã đánh giá"
  * **And** hệ thống chặn không cho gửi thêm đánh giá thứ 2 trên cùng một đơn.

---

### EPIC 7: QUẢN TRỊ NỀN TẢNG & KIỂM DUYỆT (EPIC-ADMIN)

#### US-10: Quản trị viên duyệt hồ sơ Nhiếp ảnh gia mới
> **As a** Quản trị viên (Admin),  
> **I want to** kiểm tra thông tin thiết bị, kinh nghiệm và portfolio của thợ ảnh mới đăng ký để phê duyệt hoặc từ chối,  
> **So that** chỉ những thợ ảnh đạt tiêu chuẩn chất lượng mới được phép nhận đặt lịch trên nền tảng.

* **Scenario 1: Phê duyệt hồ sơ thợ ảnh hợp lệ**
  * **Given** tôi đăng nhập với tài khoản `admin` và đang mở trang Duyệt thợ ảnh
  * **And** có thợ ảnh `Trần Văn B` đang ở trạng thái hồ sơ `pending`
  * **When** tôi xem xét danh mục thiết bị, liên kết ảnh mẫu và bấm "Phê duyệt kích hoạt"
  * **Then** hệ thống gọi API `PATCH /api/admin/photographers/:id/status` với body `{"status": "active"}`
  * **And** hồ sơ thợ chuyển sang trạng thái `active`
  * **And** thợ ảnh `Trần Văn B` bắt đầu xuất hiện trên trang tìm kiếm công khai cho tất cả khách hàng.

---

## 5. YÊU CẦU PHI CHỨC NĂNG (NON-FUNCTIONAL REQUIREMENTS)

| Nhóm yêu cầu | Tiêu chuẩn kỹ thuật |
| :--- | :--- |
| **Bảo mật (Security)** | Mật khẩu băm chuẩn `Bcrypt` (Salt rounds $\ge 10$). Mọi API nhạy cảm bắt buộc kiểm tra JWT qua middleware và phân quyền RBAC nghiêm ngặt (`client`, `photographer`, `admin`). Chống SQL Injection bằng Prepared Statements. |
| **Tính toàn vẹn (Integrity)** | Không dùng xóa cứng (`Hard Delete`) cho đơn đặt lịch. Khi hủy hoặc thay đổi dữ liệu cần lưu vết ISO Timestamp UTC và định danh Actor (`cancelledBy`). |
| **Hiệu năng (Performance)** | Thời gian phản hồi API trung bình $\le 300\text{ms}$. Hệ thống nạp bảng lịch tháng trong vòng $\le 1\text{s}$ với tập dữ liệu 500 bookings/tháng nhờ lập chỉ mục (Indexes) trên `(photographer_id, booking_date)`. |
| **Khả dụng & Responsive** | Giao diện tương thích $100\%$ trên thiết bị di động (Mobile First), Tablet và Desktop. |

---

## 6. MA TRẬN TRUY XUẤT NGUỒN GỐC (TRACEABILITY MATRIX)

```mermaid
graph LR
    A[Mục tiêu: Giảm hủy lịch & Minh bạch] --> B(US-06: Khách hủy đơn kèm lý do)
    A --> C(US-05: Thợ xác nhận đơn)
    D[Mục tiêu: Nâng cao chất lượng thợ] --> E(US-10: Admin duyệt hồ sơ)
    D --> F(US-09: Khách đánh giá sao)
    G[Mục tiêu: Tránh trùng lặp & Quản lý thời gian] --> H(US-04: Đặt lịch có ràng buộc)
    G --> I(US-07: Bảng lịch thông minh Big Calendar)
```

---
*Tài liệu PRD này được biên soạn bởi Senior Business Analyst, đóng vai trò căn cứ chuẩn mực cho các nhóm UI/UX Designer, Backend Developer, Frontend Developer và QA/QC Tester trong toàn bộ chu kỳ phát triển.*

