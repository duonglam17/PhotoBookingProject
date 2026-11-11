# TẬP HỢP CÁC SƠ ĐỒ UML CHỦ CHỐT
## HỆ THỐNG ĐẶT LỊCH CHỤP ẢNH – PDUN.FOTO (POTONOW)

Tài liệu này tổng hợp toàn bộ các sơ đồ UML phục vụ phân tích thiết kế phần mềm, kiểm thử và báo cáo đồ án, được dựng bằng chuẩn **Mermaid.js** và **PlantUML**.

---

## 1. SƠ ĐỒ CA SỬ DỤNG (USE CASE DIAGRAM)

### 1.1. Bức tranh Toàn cảnh Phân quyền (System-wide Use Case)

```mermaid
flowchart LR
    subgraph Actors["Tác nhân (Actors)"]
        Guest["Khách vãng lai\n(Guest)"]
        Client["Khách hàng\n(Client)"]
        Photog["Nhiếp ảnh gia\n(Photographer)"]
        Admin["Quản trị viên\n(Admin)"]
    end

    subgraph SystemBoundary["Hệ thống PDUN.FOTO"]
        UC_Browse["Xem danh mục & Portfolio"]
        UC_Auth["Đăng ký / Đăng nhập"]
        UC_CreateBooking["Tạo yêu cầu đặt lịch"]
        UC_CancelBooking["Hủy đơn đặt lịch (kèm lý do)"]
        UC_Review["Đánh giá buổi chụp"]
        UC_Confirm["Xác nhận buổi chụp"]
        UC_Calendar["Xem bảng lịch tháng Big Calendar"]
        UC_Deliver["Bàn giao link sản phẩm ảnh"]
        UC_Approve["Phê duyệt hồ sơ thợ ảnh"]
        UC_Analytics["Xem phân tích lưu lượng truy cập"]
        UC_ManageCatalog["Quản lý gói chụp & bài viết"]
    end

    Guest --> UC_Browse
    Guest --> UC_Auth

    Client --> UC_Browse
    Client --> UC_CreateBooking
    Client --> UC_CancelBooking
    Client --> UC_Review

    Photog --> UC_Confirm
    Photog --> UC_Calendar
    Photog --> UC_Deliver

    Admin --> UC_Approve
    Admin --> UC_Analytics
    Admin --> UC_ManageCatalog
```

### 1.2. Phân rã Chi tiết Phân hệ Đặt lịch (Booking Sub-system với `<<include>>` & `<<extend>>`)

```mermaid
flowchart TD
    ClientActor(("Khách hàng"))
    PhotogActor(("Thợ ảnh"))

    subgraph BookingBoundary["Phân hệ Quản lý Đặt lịch"]
        UC_Book["Đặt lịch chụp"]
        UC_CheckAuth["Xác thực tài khoản (JWT)"]
        UC_Validate["Kiểm tra lịch trống & Gói"]
        UC_ViewDetail["Xem chi tiết buổi chụp"]
        UC_Cancel["Hủy đơn đặt lịch"]
        UC_GiveReason["Nhập lý do hủy"]
        UC_ConfirmBooking["Xác nhận buổi chụp"]
    end

    ClientActor --> UC_Book
    ClientActor --> UC_ViewDetail

    PhotogActor --> UC_ViewDetail
    PhotogActor --> UC_ConfirmBooking

    UC_Book -. "<<include>>" .-> UC_CheckAuth
    UC_Book -. "<<include>>" .-> UC_Validate

    UC_Cancel -. "<<extend>>" .-> UC_ViewDetail
    UC_Cancel -. "<<include>>" .-> UC_GiveReason
```

---

## 2. SƠ ĐỒ LỚP (CLASS DIAGRAM - DOMAIN & ARCHITECTURE)

```mermaid
classDiagram
    direction TB

    class User {
        +int userId
        +string fullName
        +string email
        +string phone
        +string passwordHash
        +string role
        +register()
        +login()
        +changePassword()
    }

    class PhotographerProfile {
        +int photographerId
        +int userId
        +string location
        +string experience
        +string equipment
        +string status
        +submitProfile()
        +updateProfile()
        +getMonthlyBookings()
    }

    class PhotographerPhoto {
        +int photoId
        +int photographerId
        +string photoUrl
    }

    class Service {
        +int serviceId
        +string serviceName
        +boolean isActive
    }

    class Package {
        +int packageId
        +int serviceId
        +string packageName
        +decimal price
        +int durationMinutes
        +int maxEditedPhotos
        +boolean isActive
        +getDetails()
    }

    class Booking {
        +int bookingId
        +string bookingCode
        +int userId
        +int packageId
        +int photographerId
        +date bookingDate
        +time startTime
        +string location
        +string notes
        +string status
        +createBooking()
        +confirm()
        +cancel(reason)
        +complete()
    }

    class Payment {
        +int paymentId
        +int bookingId
        +decimal amount
        +string paymentType
        +string paymentMethod
        +string status
        +processPayment()
    }

    class BookingDeliverable {
        +int deliverableId
        +int bookingId
        +string rawPhotosLink
        +string editedPhotosLink
        +timestamp deliveredAt
    }

    class Review {
        +int reviewId
        +int bookingId
        +int photographerId
        +int userId
        +int rating
        +string comment
        +submitReview()
    }

    User "1" --> "0..1" PhotographerProfile : mở rộng vai trò
    User "1" --> "0..*" Booking : đặt lịch (Client)
    User "1" --> "0..*" Review : gửi đánh giá

    PhotographerProfile "1" *-- "0..*" PhotographerPhoto : sở hữu ảnh (Composition)
    PhotographerProfile "1" --> "0..*" Booking : nhận lịch (Photographer)
    PhotographerProfile "1" --> "0..*" Review : nhận đánh giá

    Service "1" *-- "1..*" Package : chứa gói chụp (Composition)
    Package "1" --> "0..*" Booking : áp dụng gói

    Booking "1" *-- "0..*" Payment : thanh toán (Composition)
    Booking "1" --> "0..1" BookingDeliverable : bàn giao ảnh
    Booking "1" --> "0..1" Review : đánh giá
```

---

## 3. SƠ ĐỒ MÁY TRẠNG THÁI (STATE MACHINE DIAGRAM)

### 3.1. Vòng đời của Đơn đặt lịch (`Booking`)

```mermaid
stateDiagram-v2
    [*] --> Pending : Khách bấm gửi form đặt lịch\n[Gói active, thợ active]

    Pending --> Confirmed : Thợ ảnh xác nhận\n[status == 'pending']
    Pending --> Cancelled : Khách hủy đơn\n[Lý do 5-500 ký tự]
    Pending --> Cancelled : Quá hạn phản hồi / Thợ từ chối

    Confirmed --> InProgress : Bắt đầu buổi chụp thực tế\n[Tới ngày & giờ hẹn]
    Confirmed --> Cancelled : Khách hủy đơn trước giờ chụp\n[Lý do 5-500 ký tự]

    InProgress --> Completed : Bàn giao link ảnh\n(uploadDeliverables)

    Completed --> [*] : Khách gửi đánh giá (Review)\n/ Kết thúc vòng đời
    Cancelled --> [*] : Ghi nhận lịch sử hủy\n/ Đóng đơn
```

### 3.2. Vòng đời Hồ sơ Nhiếp ảnh gia (`PhotographerProfile`)

```mermaid
stateDiagram-v2
    [*] --> Pending : Thợ đăng ký tài khoản & Nạp portfolio

    Pending --> Active : Admin kiểm tra thiết bị & Phê duyệt
    Pending --> Inactive : Admin từ chối do portfolio không đạt

    Active --> Inactive : Admin tạm khóa (vi phạm chính sách)
    Inactive --> Active : Admin khôi phục quyền hoạt động

    Active --> [*]
    Inactive --> [*]
```

---

## 4. SƠ ĐỒ HOẠT ĐỘNG PHÂN LÀN (ACTIVITY DIAGRAM WITH SWIMLANES)

Quy trình phối hợp 3 làn: **Khách hàng – Máy chủ/Hệ thống – Nhiếp ảnh gia**:

```mermaid
flowchart TD
    subgraph ClientLane["Làn 1: Khách hàng (Client)"]
        A1["Tìm kiếm & Chọn thợ ảnh"]
        A2["Điền thông tin đặt lịch & Ngân sách"]
        A3{"Quyết định hủy lịch?"}
        A4["Bấm Hủy lịch & Nhập lý do"]
        A5["Tham gia buổi chụp"]
        A6["Nhận link ảnh & Đánh giá sao"]
    end

    subgraph SystemLane["Làn 2: Hệ thống (Backend API)"]
        B1["Kiểm tra ràng buộc: Gói & Lịch trống"]
        B2["Tạo bản ghi: status = 'pending'"]
        B3["Cập nhật status = 'confirmed'"]
        B4["Ghi nhận lý do hủy: status = 'cancelled'"]
        B5["Lưu link ảnh: status = 'completed'"]
    end

    subgraph PhotogLane["Làn 3: Thợ ảnh (Photographer)"]
        C1["Nhận thông báo lịch mới trên Big Calendar"]
        C2{"Đồng ý nhận lịch?"}
        C3["Bấm Xác nhận buổi chụp"]
        C4["Từ chối lịch chụp"]
        C5["Tiến hành chụp ảnh thực tế"]
        C6["Upload link Drive ảnh gốc & ảnh sửa"]
    end

    A1 --> A2
    A2 --> B1
    B1 --> B2
    B2 --> C1
    C1 --> C2
    C2 -- "Đồng ý" --> C3
    C2 -- "Từ chối" --> C4
    C4 --> B4
    C3 --> B3
    B3 --> A3

    A3 -- "Có việc đột xuất" --> A4
    A4 --> B4
    B4 --> EndNode(("Kết thúc: Đã hủy"))

    A3 -- "Không hủy" --> A5
    A5 --> C5
    C5 --> C6
    C6 --> B5
    B5 --> A6
    A6 --> SuccessNode(("Kết thúc: Hoàn tất"))
```

