/**
 * services/contractService.js
 * Dịch vụ xử lý Hợp đồng Dịch vụ Chụp ảnh Điện tử & Chữ ký số (E-Contract & Digital Signature).
 * Cung cấp khuôn mẫu pháp lý chuẩn, băm mật mã học SHA-256 xác thực toàn vẹn, và tạo mã QR tra cứu.
 */

const crypto = require("crypto");
const qrCodeService = require("./qrCodeService");

/**
 * Sinh mã hợp đồng duy nhất theo định dạng HD-YYYYMM-BKID
 */
function generateContractCode(bookingId, bookingCode) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const cleanBookingCode = String(bookingCode || "").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const suffix = cleanBookingCode || String(bookingId).padStart(4, "0");
  return `HD-${year}${month}-${suffix}`;
}

/**
 * Sinh nội dung điều khoản pháp lý chuẩn cho Hợp đồng dịch vụ chụp ảnh
 */
function buildContractTerms(params = {}) {
  const {
    packageName = "Gói chụp chuyên nghiệp",
    price = 0,
    depositAmount = 0,
    remainingAmount = 0,
    bookingDate = "",
    startTime = "",
    location = "",
    durationMinutes = 120,
    maxEditedPhotos = 10,
    deliverableDeadlineDays = 7,
    allowCommercialUse = false,
    customClauses = "",
  } = params;

  const formattedPrice = Number(price).toLocaleString("vi-VN");
  const formattedDeposit = Number(depositAmount).toLocaleString("vi-VN");
  const formattedRemaining = Number(remainingAmount).toLocaleString("vi-VN");

  const privacyClause = allowCommercialUse
    ? `Bên A (Khách hàng) ĐỒNG Ý cho phép Bên B (Nhiếp ảnh gia) sử dụng một số hình ảnh đẹp của buổi chụp để đăng tải lên Portfolio, trang cá nhân hoặc kênh truyền thông chính thức của Bên B nhằm mục đích phi thương mại (quảng bá tác phẩm nghệ thuật).`
    : `BẢO MẬT TUYỆT ĐỐI HÌNH ẢNH: Bên A (Khách hàng) KHÔNG ĐỒNG Ý cho phép công khai hình ảnh. Bên B cam kết giữ bí mật toàn bộ file ảnh gốc và ảnh chỉnh sửa của buổi chụp; tuyệt đối không đăng tải lên bất kỳ trang mạng xã hội, phương tiện truyền thông hay chia sẻ cho bên thứ ba nào khi chưa có sự đồng ý bằng văn bản của Bên A.`;

  return `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
--------------------------------------------------

HỢP ĐỒNG DỊCH VỤ NHIẾP ẢNH & BÀN GIAO TÁC PHẨM ĐIỆN TỬ

Căn cứ Bộ luật Dân sự số 91/2015/QH13 và Luật Giao dịch Điện tử số 20/2023/QH15 của nước Cộng hòa Xã hội Chủ nghĩa Việt Nam;
Hôm nay, hai bên thống nhất ký kết Hợp đồng Dịch vụ Nhiếp ảnh điện tử trên nền tảng PDUN.FOTO với các điều khoản sau:

ĐIỀU 1: PHẠM VI DỊCH VỤ VÀ CHI TIẾT BUỔI CHỤP
1.1. Gói dịch vụ: ${packageName}
1.2. Thời gian tác nghiệp: ${startTime || "Theo lịch hẹn"}, ngày ${bookingDate || "Theo lịch chốt"}
1.3. Thời lượng buổi chụp: ${durationMinutes} phút
1.4. Địa điểm thực hiện: ${location}
1.5. Sản phẩm bàn giao cam kết:
     - Toàn bộ file ảnh gốc chất lượng cao được lưu trữ an toàn trên nền tảng.
     - Tối đa ${maxEditedPhotos} ảnh được chỉnh sửa màu sắc và hậu kỳ chuyên nghiệp theo yêu cầu của Bên A.

ĐIỀU 2: PHÍ DỊCH VỤ VÀ PHƯƠNG THỨC THANH TOÁN
2.1. Tổng giá trị hợp đồng: ${formattedPrice} VNĐ
2.2. Tiền đặt cọc đã xác nhận: ${formattedDeposit} VNĐ
2.3. Số tiền còn lại phải thanh toán: ${formattedRemaining} VNĐ
2.4. Thời hạn thanh toán số tiền còn lại: Bên A thanh toán cho Bên B ngay sau khi kết thúc buổi chụp hoặc trước khi nhận bàn giao bộ ảnh hoàn thiện đã chỉnh sửa.

ĐIỀU 3: THỜI HẠN VÀ TIÊU CHUẨN BÀN GIAO SẢN PHẨM
3.1. Bàn giao file gốc: Bên B có trách nhiệm tải toàn bộ ảnh gốc lên thư viện ảnh khách hàng trên PDUN.FOTO trong vòng 24 - 48 giờ kể từ khi kết thúc buổi chụp.
3.2. Bàn giao ảnh chỉnh sửa: Bên B cam kết hoàn thiện và bàn giao đủ ${maxEditedPhotos} ảnh đã chỉnh sửa trong thời hạn không quá ${deliverableDeadlineDays} ngày làm việc kể từ thời điểm Bên A chốt danh sách ảnh sửa.

ĐIỀU 4: QUYỀN SỞ HỮU TÁC PHẨM VÀ BẢO VỆ QUYỀN RIÊNG TƯ
4.1. Bên A là chủ sở hữu quyền hình ảnh cá nhân đối với tất cả tác phẩm được tạo ra từ buổi chụp.
4.2. Điều khoản bảo mật truyền thông:
${privacyClause}

ĐIỀU 5: SỰ KIỆN BẤT KHẢ KHÁNG VÀ ĐIỀU KIỆN THỜI TIẾT
5.1. Trường hợp thời tiết mưa bão (xác nhận nguy cơ mưa từ 70% trở lên qua Trợ lý thời tiết PDUN.FOTO) hoặc sự kiện bất khả kháng, hai bên sẽ thỏa thuận dời lịch chụp sang một ngày phù hợp mà không phát sinh thêm chi phí và bảo lưu 100% tiền cọc.
5.2. Nếu một bên đơn phương hủy lịch vi phạm chính sách hủy đơn, tiền cọc sẽ được xử lý theo Quy chế hoạt động đã công bố của sàn PDUN.FOTO.

ĐIỀU 6: HIỆU LỰC HỢP ĐỒNG VÀ CHỮ KÝ SỐ XÁC THỰC
6.1. Hợp đồng này được khởi tạo và ký kết dưới dạng thông điệp dữ liệu điện tử, có giá trị pháp lý đầy đủ tương đương hợp đồng văn bản giấy theo quy định của Luật Giao dịch Điện tử.
6.2. Chữ ký tay điện tử của hai bên (kèm mã băm mật mã học SHA-256 và dấu thời gian Timestamp) là bằng chứng không thể chối bỏ về việc giao kết hợp đồng.
${customClauses ? `\nĐIỀU KHOẢN BỔ SUNG ĐẶC BIỆT:\n${customClauses}` : ""}`;
}

/**
 * Tính toán mã băm SHA-256 bảo đảm tính toàn vẹn của hợp đồng
 */
function calculateVerificationHash(payload) {
  const {
    contractId,
    contractCode,
    bookingId,
    clientUserId,
    photographerId,
    clientSignedAt,
    photographerSignedAt,
    allowCommercialUse,
  } = payload;

  const raw = [
    contractId,
    contractCode,
    bookingId,
    clientUserId,
    photographerId,
    clientSignedAt ? new Date(clientSignedAt).toISOString() : "UNSIGNED_CLIENT",
    photographerSignedAt ? new Date(photographerSignedAt).toISOString() : "UNSIGNED_PHOTOGRAPHER",
    allowCommercialUse ? "ALLOW_COMMERCIAL" : "STRICT_PRIVACY",
  ].join("|");

  return crypto.createHash("sha256").update(raw).digest("hex");
}

/**
 * Tạo mã QR Data URL tra cứu tính xác thực hợp đồng
 */
function generateContractQrDataUrl(contractCode, host = "localhost:5000", protocol = "http") {
  const verifyUrl = `${protocol}://${host}/contract/${encodeURIComponent(contractCode)}`;
  return qrCodeService.generateQrDataUrl(verifyUrl, {
    label: `PDUN.FOTO CONTRACT - ${contractCode}`,
    margin: 2,
    cellSize: 8,
  });
}

module.exports = {
  generateContractCode,
  buildContractTerms,
  calculateVerificationHash,
  generateContractQrDataUrl,
};
