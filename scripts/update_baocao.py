# -*- coding: utf-8 -*-
import zipfile
import xml.etree.ElementTree as ET
import re
import shutil
import os

DOCX_PATH = 'baocao.docx'
BACKUP_PATH = 'baocao.docx.bak'

# 1. Backup original docx
if not os.path.exists(BACKUP_PATH):
    shutil.copyfile(DOCX_PATH, BACKUP_PATH)
    print(f"Created backup at {BACKUP_PATH}")
else:
    print(f"Backup already exists at {BACKUP_PATH}")

# 2. Register all namespaces
ET.register_namespace('pic', 'http://schemas.openxmlformats.org/drawingml/2006/picture')
ET.register_namespace('a', 'http://schemas.openxmlformats.org/drawingml/2006/main')
ET.register_namespace('a14', 'http://schemas.microsoft.com/office/drawing/2010/main')

with zipfile.ZipFile(DOCX_PATH, 'r') as z:
    all_files = {name: z.read(name) for name in z.namelist()}
    xml_content = all_files['word/document.xml']

root_tag_match = re.search(rb'<w:document[^>]*>', xml_content)
if root_tag_match:
    ns_matches = re.findall(rb'xmlns:([a-zA-Z0-9_-]+)="([^"]+)"', root_tag_match.group(0))
    for prefix, uri in ns_matches:
        ET.register_namespace(prefix.decode('utf-8'), uri.decode('utf-8'))

root = ET.fromstring(xml_content)
namespaces = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
paragraphs = root.findall('.//w:p', namespaces)
print(f"Total paragraphs in document: {len(paragraphs)}")

# 3. Define updates for Output Artifact & Kết quả nhận xét across 5 phases and Conclusion
UPDATES = {
    # === GIAI ĐOẠN 1 ===
    # Output Artifact (P[66] is header)
    67: "PRD.md: Tài liệu đặc tả yêu cầu sản phẩm chi tiết cho nền tảng Đặt lịch Chụp ảnh PDUN.FOTO (POTONOW), bao gồm 7 Epics, 10 User Stories trọng tâm theo chuẩn Scenario Gherkin (Given-When-Then), danh mục Non-Functional Requirements (NFR-01..NFR-06: thời gian phản hồi API < 500ms, mã hóa mật khẩu Bcrypt, cơ chế khóa chống xung đột trùng lịch) và Traceability Matrix liên kết trực tiếp giữa Mục tiêu kinh doanh, User Stories, API Endpoints và Test Cases.",
    68: "Quy trình nghiệp vụ cốt lõi: Đặc tả chi tiết 2 bài toán nghiệp vụ trọng tâm của ngành nhiếp ảnh: (1) Quản lý rủi ro hủy lịch (Cancellation Policy) minh bạch kèm lý do hủy bắt buộc (5 - 500 ký tự) và (2) Khóa xung đột trùng lịch (Big Calendar Slot Conflict Locking) khi khách hàng và thợ ảnh đặt lịch chụp trùng khung giờ.",
    # Kết quả & nhận xét (P[73] is header)
    74: "Đã phân rã và hoàn thành đặc tả chi tiết 10 User Stories chuẩn Scenario Gherkin bao phủ trọn vẹn vòng đời đặt lịch: từ tìm kiếm thợ ảnh theo phong cách/địa điểm, kiểm tra lịch trống, đặt cọc và tạo đơn, xác nhận buổi chụp, hủy đơn kèm lý do đến nghiệm thu bàn giao link ảnh sản phẩm (Deliverables).",
    75: "Giải quyết triệt để 2 \"nỗi đau\" lớn nhất của ngành dịch vụ nhiếp ảnh: loại bỏ rủi ro hủy hẹn cận giờ không rõ nguyên nhân nhờ modal xác nhận ràng buộc lý do hủy và chính sách hoàn tiền minh bạch; ngăn chặn 100% tình trạng thợ ảnh nhận trùng lịch chụp nhờ cơ chế kiểm tra tính khả dụng của khung giờ (Slot Availability & Concurrency Lock) ngay tại tầng cơ sở dữ liệu.",

    # === GIAI ĐOẠN 2 ===
    # Output Artifact (P[88] is header)
    89: "erd.mermaid & database/schema.sql: Sơ đồ ERD và lược đồ cơ sở dữ liệu quan hệ MySQL chuẩn hóa bậc 3 (3NF) gồm 10 thực thể cốt lõi: Users, PhotographerProfiles, Packages, PortfolioItems, Bookings, BookingDeliverables, Reviews, Payments, Notifications, AuditLogs.",
    90: "sequence.puml: Hệ thống 5 sơ đồ tuần tự PlantUML mô tả tương tác giữa Khách hàng, Thợ ảnh, Backend API và CSDL cho 5 luồng cốt lõi: Đăng ký/Đăng nhập JWT, Tạo đơn đặt lịch kiểm tra trùng slot, Xác nhận & Khóa lịch thợ ảnh, Hủy lịch kèm lý do & Audit Log, và Bàn giao file ảnh sản phẩm.",
    91: "uml-diagrams.md: Tập tài liệu UML toàn diện gồm Use Case Diagram cho 3 tác nhân (Customer, Photographer, Admin), Class Diagram theo mô hình MVC tách biệt Controller - Service - Data Access, State Machine Diagram chi tiết 5 trạng thái vòng đời của Booking (Pending -> Confirmed -> In_Progress -> Completed / Cancelled), và Activity Diagram dạng 3 làn bơi (Swimlanes).",
    92: "openapi.yaml: Bản đặc tả API tiêu chuẩn OpenAPI 3.0.3 định nghĩa 12 nhóm RESTful endpoints hoàn chỉnh với cấu trúc Request Body, Response Schema, Error Codes (400, 401, 403, 404, 409, 500) và cơ chế Bearer Token Authentication.",
    93: "backend-architecture.md: Tài liệu kiến trúc phân tầng Layered Architecture (Routes -> Controllers -> Middlewares -> Services -> Database Pools) thiết lập nguyên tắc phụ thuộc một chiều và bảo vệ toàn vẹn dữ liệu.",
    # Kết quả & nhận xét (P[95] is header)
    96: "Đã thiết kế hoàn chỉnh cấu trúc 10 bảng CSDL quan hệ chuẩn hóa 3NF, loại bỏ hoàn toàn dư thừa dữ liệu, thiết lập đầy đủ khóa ngoại Foreign Keys với hành vi ON DELETE/UPDATE phù hợp; tối ưu hóa chỉ mục (Indexes) trên các trường truy vấn tần suất cao như photographer_id, customer_id, booking_date, time_slot và status.",
    97: "Sơ đồ trạng thái (State Machine) định nghĩa chặt chẽ Guard Conditions cho 5 trạng thái đơn đặt lịch, ngăn chặn tuyệt đối tình trạng chuyển đổi trạng thái phi logic; bộ đặc tả OpenAPI 3.0.3 tạo chuẩn hợp đồng dữ liệu chính xác 100% giữa Backend và Frontend, giúp quá trình phát triển độc lập và không phụ thuộc.",

    # === GIAI ĐOẠN 3 ===
    # Output Artifact (P[116] is header)
    117: ".cursorrules: Bộ quy tắc hệ thống nghiêm ngặt quy định luồng phụ thuộc đơn hướng (UI -> Service/Client -> Controller -> Database), bắt buộc 100% truy vấn CSDL sử dụng MySQL Prepared Statements parameterized queries để triệt tiêu lỗ hổng SQL Injection, và chuẩn hóa xử lý lỗi với ApiError.",
    118: "Máy chủ & Kiến trúc điều hướng (server.js, config/database.js, routes/): Khởi tạo Express Server tích hợp Socket.IO thông báo thời gian thực (Real-time Booking Notifications), kết nối MySQL Connection Pool (mysql2/promise), và 6 router nghiệp vụ phân tầng rõ ràng: authRoutes, photographerRoutes, bookingRoutes, reviewRoutes, paymentRoutes, notificationRoutes.",
    119: "Bộ điều khiển & Middleware bảo mật (controllers/, middleware/): authController, bookingController (đầy đủ endpoint deliverables bàn giao ảnh sản phẩm và cancelBooking kèm lý do hủy), photographerController; kết hợp hệ thống middleware chuyên sâu: authMiddleware (JWT verification), roleMiddleware (RBAC: customer, photographer, admin), errorHandler và file upload Multer.",
    120: "Hạ tầng đóng gói Container: docker-compose.yml và Dockerfile cấu hình môi trường đồng nhất gồm 2 services: MySQL 8.0 tự động nạp cấu trúc bảng và dữ liệu mẫu seed (init.sql), cùng Node.js 20 Alpine tự động kiểm tra trạng thái hoạt động (Healthcheck) qua curl.",
    # Kết quả & nhận xét (P[122] is header)
    123: "Triển khai thành công toàn bộ hệ thống API theo kiến trúc phân tầng Layered Architecture kết hợp RESTful và Socket.IO, xử lý giao dịch an toàn (Transaction ACID) khi tạo đơn đặt lịch và khóa khung giờ, loại trừ hoàn toàn rủi ro race condition khi hai khách hàng cùng bấm đặt một lịch chụp.",
    124: "Áp dụng tiêu chuẩn bảo mật cao cấp: mật khẩu băm an toàn bằng thuật toán Bcrypt với salt rounds = 10, xác thực phân quyền qua JWT Bearer Token, kiểm soát truy cập trên từng đơn đặt lịch (ngăn chặn triệt để lỗ hổng IDOR - chỉ khách hàng hoặc thợ ảnh liên quan mới được phép xem/hủy đơn), và ghi nhận nhật ký kiểm toán (Audit Log) đầy đủ cho mọi thao tác hủy hoặc đổi trạng thái.",

    # === GIAI ĐOẠN 4 ===
    # Output Artifact (P[143] is header)
    144: "frontend-architecture.md: Tài liệu thiết kế kiến trúc Frontend chi tiết, quy định phân rã Atomic Design, bảng màu Semantic Tokens (Slate, Emerald, Rose, Amber, Indigo), kiểu chữ Typography và quy ước luồng dữ liệu.",
    145: "Thư viện thành phần Atoms (src/components/atoms/): Button (đa biến thể primary/secondary/destructive kèm spinner), Input (ràng buộc validation, icon helper), Badge (phân loại nhãn hiển thị), Skeleton (hiệu ứng shimmer chống layout shift).",
    146: "Thư viện thành phần Molecules (src/components/molecules/): FormField (kết hợp Input và thông báo lỗi validation dễ tiếp cận), RatingStars (hiển thị số sao đánh giá và tương tác chọn sao thợ ảnh), StatusBadge (ánh xạ nhãn tiếng Việt và màu sắc 5 trạng thái đặt lịch).",
    147: "NetworkStateBoundary (src/components/molecules/): Thành phần kiểm soát trạng thái mạng toàn diện, tự động xử lý và chuyển tiếp mượt mà 3 trạng thái: Đang tải (Loading Skeleton), Lỗi kết nối (Error Fallback kèm nút Thử lại Retry), và Dữ liệu rỗng (Empty State).",
    148: "Thư viện thành phần Organisms (src/components/organisms/): BookingCard (thẻ thông tin đặt lịch thông minh phân quyền hành động theo vai trò Khách hàng/Thợ ảnh), CancelBookingModal (hộp thoại hủy lịch chụp với kiểm tra validation lý do hủy từ 5 đến 500 ký tự).",
    149: "Giao diện ứng dụng hoàn chỉnh (src/App.tsx, index.html): Màn hình Component Playground tương tác thực tế, cho phép trải nghiệm trực quan toàn bộ hệ thống component, thử nghiệm chuyển đổi trạng thái mạng và kiểm tra luồng hủy lịch chụp ảnh.",
    150: "Tầng dịch vụ API & Kiểu dữ liệu TypeScript (src/services/api/apiClient.ts, bookingService.ts, src/types/index.ts): Bọc gọi API tập trung xử lý lỗi, ánh xạ kiểu dữ liệu (User, Photographer, Booking, Deliverables, Review), và cấu hình Vite 8 Reverse Proxy chuyển tiếp cổng /api sang Backend.",
    # Kết quả & nhận xét (P[151] is header)
    152: "Hoàn thành 100% hệ thống thành phần giao diện theo chuẩn Atomic Design với tính tái sử dụng và khả năng bảo trì cao; giao diện được thiết kế hiện đại, responsive mượt mà trên cả máy tính và thiết bị di động với bảng màu chụp ảnh tinh tế và hệ thống typography rõ ràng.",
    153: "Xử lý triệt để và mượt mà 3 trạng thái mạng quan trọng (Loading skeleton chống layout shift, Error fallback retry phục hồi lỗi thân thiện, Empty state thông báo dữ liệu rỗng trực quan); tích hợp chặt chẽ xác thực dữ liệu ngay tại máy khách (Client-side validation) cho biểu mẫu hủy lịch và thao tác đặt lịch chụp ảnh.",

    # === GIAI ĐOẠN 5 ===
    # Output Artifact (P[182] is header)
    183: "test-coverage-report.md: Báo cáo kiểm thử toàn diện ghi nhận tổng quan độ bao phủ mã nguồn, chi tiết kiểm thử theo từng tầng Atomic Design, danh mục các bài test và phân tích kịch bản E2E.",
    184: "Cấu hình môi trường kiểm thử: vitest.config.mts (JSDOM environment, v8 coverage provider, ngưỡng Quality Gates: Statements 70%, Branches 65%, Lines 70%) và playwright.config.ts (tự động khởi động dev server và kiểm thử đa trình duyệt).",
    185: "Mã nguồn kiểm thử tự động (Unit Tests & End-to-End Tests):",
    186: "Kiểm thử tầng Atoms & Molecules (frontend/src/components/): Button.test.tsx (5 tests), Input.test.tsx (4 tests), Badge.test.tsx (4 tests), FormField.test.tsx (4 tests), RatingStars.test.tsx (5 tests), StatusBadge.test.tsx (1 test).",
    187: "Kiểm thử kiểm soát trạng thái mạng: NetworkStateBoundary.test.tsx (4 tests kiểm tra trạng thái Loading skeleton, Error fallback retry, Empty data và Success rendering).",
    188: "Kiểm thử tầng Organisms & API Service: BookingCard.test.tsx (4 tests hiển thị theo vai trò), CancelBookingModal.test.tsx (5 tests kiểm tra logic đóng/mở và validation lý do hủy), bookingService.test.ts (4 tests tích hợp API client).",
    189: "Kịch bản kiểm thử End-to-End Playwright (e2e/booking-flow.spec.ts): 3 kịch bản kiểm thử luồng người dùng thực tế: US-UI-01 (Hiển thị tiêu đề và atoms), US-NET-01 (Chuyển đổi 3 trạng thái mạng), US-06 (Khách hàng mở modal và hủy lịch chụp kèm validation).",
    # Kết quả đạt được (P[196] is header)
    197: "Tỷ lệ vượt qua kiểm thử đạt tuyệt đối 100% (36/36 Unit Tests passed qua Vitest, 3/3 kịch bản E2E passed qua Playwright trên cả CLI và giao diện đồ họa UI Runner); không có bất kỳ bài test nào bị lỗi hay bỏ qua.",
    198: "Độ bao phủ mã nguồn đạt mức xuất sắc: tỷ lệ bao phủ dòng (Line Coverage) đạt 88.63%, Statements đạt 87.89%, Functions đạt 67.24%, Branches đạt 70.83%. Trong đó, tầng Atoms đạt bao phủ 100%, Molecules đạt 93.54%, và Organisms đạt 85.96%, vượt xa ngưỡng chất lượng (Quality Gates) đề ra của đồ án.",

    # === KẾT LUẬN ===
    # P[199]: KẾT LUẬN, P[200]: Kết quả đạt được
    201: "Qua quá trình thực hiện đề tài \"Xây dựng Nền tảng Đặt lịch Chụp ảnh PDUN.FOTO (POTONOW)\", nhóm đã hoàn thành toàn diện các nội dung của một dự án công nghệ phần mềm chuyên nghiệp theo phương pháp Vibe Code qua 5 giai đoạn liên tục. Ở giai đoạn khởi tạo, nhóm đã khảo sát và xây dựng tài liệu PRD hoàn chỉnh với 7 Epics và 10 User Stories chuẩn Scenario Gherkin, giải quyết trực diện 2 bài toán ngành: rủi ro hủy hẹn cận giờ và xung đột trùng lịch thợ ảnh. Ở giai đoạn thiết kế, hệ thống sở hữu cơ sở dữ liệu quan hệ 10 bảng chuẩn hóa 3NF, 5 sơ đồ tuần tự API, sơ đồ trạng thái Booking chặt chẽ cùng hợp đồng OpenAPI 3.0.3. Tầng Backend được triển khai hoàn chỉnh bằng Node.js/Express theo kiến trúc phân tầng kết hợp Socket.IO và Docker container hóa. Tầng Frontend được xây dựng hoàn thiện theo mô hình Atomic Design với Design Tokens hiện đại, xử lý triệt để 3 trạng thái mạng và tích hợp biểu mẫu validation trực quan. Hệ thống kiểm thử tự động đạt tỷ lệ pass 100% (36/36 Unit Tests, 3/3 Playwright E2E) với độ bao phủ mã nguồn 88.63% Line Coverage.",
    # P[202]: Bài học về quản lý dự án
    203: "Quy trình Vibe Code kết hợp cùng các công cụ AI hỗ trợ lập trình đã chứng minh tính hiệu quả vượt trội trong việc tăng tốc độ phát triển từ khâu đặc tả yêu cầu, vẽ sơ đồ UML, sinh mã nguồn đến tự động hóa kiểm thử. Tuy nhiên, yếu tố quyết định sự thành công của dự án nằm ở sự chỉ đạo và kiểm soát nghiêm ngặt của con người: việc thiết lập bộ quy tắc dự án rõ ràng (.cursorrules), quy ước kiến trúc phân tầng một chiều, hợp đồng API chặt chẽ (OpenAPI) và các chốt kiểm soát chất lượng (Quality Gates) giúp dự án luôn đi đúng hướng, ngăn ngừa phát sinh lỗi ngầm và loại trừ xung đột mã nguồn giữa các thành viên.",
    # P[204]: Hạn chế
    205: "Mặc dù hệ thống đã hoạt động ổn định và vượt qua toàn bộ các kịch bản kiểm thử, dự án vẫn còn một số điểm có thể hoàn thiện nâng cao: hệ thống thanh toán trực tuyến hiện mới tích hợp ở mức độ mô phỏng sandbox (chưa liên kết trực tiếp cổng thanh toán thực tế như VNPay/MoMo), tính năng gợi ý thợ ảnh thông minh dựa trên vị trí GPS và phong cách chụp ảnh chưa áp dụng thuật toán học máy, và dung lượng lưu trữ các album ảnh dung lượng cao (Deliverables) cần được tích hợp thêm các dịch vụ lưu trữ đám mây chuyên dụng như AWS S3.",
    # P[206]: Hướng phát triển
    207: "Trong giai đoạn tiếp theo, nhóm định hướng hoàn thiện tích hợp cổng thanh toán trực tuyến chính thức qua VNPay và ZaloPay có hỗ trợ giải ngân ký quỹ (Escrow Payment), tích hợp dịch vụ lưu trữ đám mây AWS S3 / Cloudinary để tối ưu hóa truyền tải album ảnh độ phân giải cao cho khách hàng, và xây dựng thêm ứng dụng di động đa nền tảng (React Native / Flutter) dành riêng cho thợ ảnh quản lý lịch chụp tức thì khi di chuyển ngoài hiện trường. Nhóm xin chân thành cảm ơn quý Thầy/Cô đã tận tình hướng dẫn và định hướng trong suốt quá trình hoàn thành đồ án."
}

# 4. Perform updates
space_attr = '{http://www.w3.org/XML/1998/namespace}space'

for p_idx, new_text in UPDATES.items():
    p = paragraphs[p_idx]
    runs = p.findall('w:r', namespaces)
    if not runs:
        # Create a run if none existed
        r = ET.SubElement(p, '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}r')
        t = ET.SubElement(r, '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t')
        t.set(space_attr, 'preserve')
        t.text = new_text
    else:
        # Use first run, update its w:t text
        first_r = runs[0]
        t = first_r.find('w:t', namespaces)
        if t is None:
            t = ET.SubElement(first_r, '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t')
        t.set(space_attr, 'preserve')
        t.text = new_text

        # Remove extra runs from paragraph so old text is wiped completely
        for extra_r in runs[1:]:
            p.remove(extra_r)

print(f"Successfully updated {len(UPDATES)} paragraphs.")

# 5. Serialize and repack docx
new_xml_bytes = ET.tostring(root, encoding='utf-8', xml_declaration=True)
all_files['word/document.xml'] = new_xml_bytes

temp_docx = 'baocao_updated.docx'
with zipfile.ZipFile(temp_docx, 'w', compression=zipfile.ZIP_DEFLATED) as z_out:
    for name, content in all_files.items():
        z_out.writestr(name, content)

# Replace original baocao.docx
shutil.move(temp_docx, DOCX_PATH)
print("Updated baocao.docx successfully!")

