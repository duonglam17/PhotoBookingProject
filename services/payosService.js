const crypto = require("crypto");

class PayosService {
  constructor() {
    this.clientId = process.env.PAYOS_CLIENT_ID || "";
    this.apiKey = process.env.PAYOS_API_KEY || "";
    this.checksumKey = process.env.PAYOS_CHECKSUM_KEY || "pdun_payos_checksum_secret_2026";
    this.apiUrl = "https://api-merchant.payos.vn/v2/payment-requests";
  }

  // Thuật toán tạo chữ ký số HMAC-SHA256 theo chuẩn PayOS
  createSignature(data) {
    if (!data || typeof data !== "object") return "";
    const sortedKeys = Object.keys(data)
      .filter((k) => k !== "signature" && data[k] !== undefined && data[k] !== null)
      .sort();

    const signString = sortedKeys
      .map((key) => `${key}=${data[key]}`)
      .join("&");

    return crypto.createHmac("sha256", this.checksumKey).update(signString).digest("hex");
  }

  // Xác thực chữ ký số Webhook từ PayOS gửi về
  verifyWebhookSignature(data, receivedSignature) {
    if (!data || !receivedSignature) return false;
    try {
      const computedSignature = this.createSignature(data);
      const computedBuf = Buffer.from(computedSignature, "utf8");
      const receivedBuf = Buffer.from(String(receivedSignature).trim(), "utf8");

      if (computedBuf.length !== receivedBuf.length) return false;
      return crypto.timingSafeEqual(computedBuf, receivedBuf);
    } catch {
      return false;
    }
  }

  // Khởi tạo link thanh toán VietQR động
  async createPaymentLink({ orderCode, amount, description, cancelUrl, returnUrl, items = [] }) {
    const paymentData = {
      orderCode: Number(orderCode),
      amount: Number(amount),
      description: String(description || "").slice(0, 25),
      cancelUrl: cancelUrl || `${(process.env.APP_URL || "http://localhost:5000").replace(/\/+$/, "")}/pages/my-bookings.html`,
      returnUrl: returnUrl || `${(process.env.APP_URL || "http://localhost:5000").replace(/\/+$/, "")}/pages/my-bookings.html`,
      items,
    };

    paymentData.signature = this.createSignature(paymentData);

    // Nếu có API key thật từ đối tác PayOS thì gọi trực tiếp API
    if (this.clientId && this.apiKey && process.env.NODE_ENV === "production") {
      try {
        const response = await fetch(this.apiUrl, {
          method: "POST",
          headers: {
            "x-client-id": this.clientId,
            "x-api-key": this.apiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(paymentData),
        });
        const result = await response.json();
        if (result.code === "00" && result.data) {
          return {
            success: true,
            data: result.data,
          };
        }
      } catch (err) {
        console.warn("Lỗi kết nối PayOS Gateway, chuyển sang chế độ dự phòng:", err.message);
      }
    }

    // Chế độ mô phỏng thông minh (Sandbox / Local Dev / Academic Demo)
    const qrData = `00020101021238540010A00000072701240006970422011001234567890208QRIBFTTA5303704540${amount}5802VN62${description.length}${description}6304`;
    const vietQrImageUrl = `https://img.vietqr.io/image/MB-0123456789-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(description)}&accountName=PDUN%20FOTO%20POTONOW`;

    return {
      success: true,
      data: {
        orderCode: paymentData.orderCode,
        amount: paymentData.amount,
        description: paymentData.description,
        accountNumber: "0123456789",
        accountName: "PDUN FOTO POTONOW",
        qrCode: qrData,
        vietQrImageUrl,
        checkoutUrl: `https://pay.payos.vn/web/${paymentData.orderCode}`,
        status: "PENDING",
      },
    };
  }

  // Tiện ích tạo payload Webhook hợp lệ kèm chữ ký số phục vụ kiểm thử và mô phỏng
  createMockWebhookPayload({ orderCode, amount, bookingCode, description = "Thanh toan don chup" }) {
    const data = {
      orderCode: Number(orderCode),
      amount: Number(amount),
      description: String(description).slice(0, 25),
      accountNumber: "0123456789",
      reference: `PAYOS_${orderCode}`,
      transactionDateTime: new Date().toISOString(),
      currency: "VND",
      paymentLinkId: `pl_${orderCode}`,
      code: "00",
      desc: "Success",
    };
    const signature = this.createSignature(data);
    return {
      code: "00",
      desc: "Success",
      data,
      signature,
    };
  }
}

module.exports = new PayosService();

