const assert = require("node:assert/strict");
const { test, beforeEach, after } = require("node:test");
const db = require("../config/db");
const payosService = require("../services/payosService");
const paymentController = require("../controllers/paymentController");

const originalExecute = db.execute;
let mockPayments;
let mockBookings;
let mockUsers;

beforeEach(() => {
  mockPayments = [
    {
      payment_id: 10,
      booking_id: 100,
      amount: 500000,
      payment_type: "deposit",
      payment_method: "bank_transfer",
      transaction_code: "TXN-A1B2C3",
      provider_order_code: 88889999,
      status: "pending",
      paid_at: null,
    },
  ];

  mockBookings = [
    {
      booking_id: 100,
      booking_code: "BK-WEBHOOK1",
      user_id: 20,
      photographer_id: 5,
      package_id: 1,
      booking_date: "2026-11-25",
      start_time: "09:00:00",
      location: "Hà Nội",
      status: "confirmed",
    },
  ];

  mockUsers = [
    { user_id: 20, full_name: "Khách hàng Webhook", role: "client", phone: "0912345678", email: "client@test.com" },
    { user_id: 30, full_name: "Thợ ảnh Webhook", role: "photographer", phone: "0987654321", email: "photo@test.com" },
  ];

  db.execute = async (query, params = []) => {
    // 1. SELECT payments by provider_order_code or transaction_code
    if (query.includes("FROM payments") && (query.includes("provider_order_code = ?") || query.includes("transaction_code = ?"))) {
      const orderCode = Number(params[0]);
      const found = mockPayments.filter(
        (p) => p.provider_order_code === orderCode || p.transaction_code === String(params[1] || params[0])
      );
      return [found, []];
    }
    // 2. UPDATE payments SET status = 'success'
    if (query.includes("UPDATE payments SET status = 'success'")) {
      const paymentId = Number(params[1]);
      const p = mockPayments.find((x) => x.payment_id === paymentId);
      if (p) {
        p.status = "success";
        p.paid_at = params[0];
        return [{ affectedRows: 1 }, []];
      }
      return [{ affectedRows: 0 }, []];
    }
    // 3. SELECT payment invoice info
    if (query.includes("SELECT") && query.includes("FROM payments p") && query.includes("INNER JOIN bookings b")) {
      const id = Number(params[0]);
      const p = mockPayments.find((x) => x.payment_id === id || x.booking_id === id);
      if (!p) return [[], []];
      const b = mockBookings.find((x) => x.booking_id === p.booking_id);
      return [
        [
          {
            paymentId: p.payment_id,
            bookingId: p.booking_id,
            amount: p.amount,
            paymentType: p.payment_type,
            paymentMethod: p.payment_method,
            transactionCode: p.transaction_code,
            providerOrderCode: p.provider_order_code,
            status: p.status,
            paidAt: p.paid_at,
            bookingCode: b.booking_code,
            bookingDate: b.booking_date,
            startTime: b.start_time,
            location: b.location,
            clientId: b.user_id,
            photographerId: b.photographer_id,
            packageName: "Gói Chân dung",
            packagePrice: 1500000,
            clientName: "Khách hàng Webhook",
            clientPhone: "0912345678",
            clientEmail: "client@test.com",
            photographerName: "Thợ ảnh Webhook",
            photographerPhone: "0987654321",
          },
        ],
        [],
      ];
    }
    // 4. Booking info for notifications
    if (query.includes("SELECT b.user_id AS clientId, b.photographer_id")) {
      return [
        [
          {
            clientId: 20,
            photographer_id: 5,
            photoUserId: 30,
            booking_code: "BK-WEBHOOK1",
          },
        ],
        [],
      ];
    }
    // 5. Notifications insert
    if (query.includes("INSERT INTO notifications")) {
      return [{ insertId: 777, affectedRows: 1 }, []];
    }
    if (query.includes("SELECT COUNT(*) AS unreadCount FROM notifications")) {
      return [[{ unreadCount: 1 }], []];
    }
    // 6. Photographer profile lookup
    if (query.includes("FROM photographer_profiles WHERE user_id = ?")) {
      const uid = Number(params[0]);
      if (uid === 30) return [[{ id: 5, photographer_id: 5 }], []];
      return [[], []];
    }

    return [[], []];
  };
});

after(() => {
  db.execute = originalExecute;
});

function createMockReqRes(body = {}, auth = { userId: 20, role: "client" }, params = {}) {
  let statusCode = 200;
  let responseData = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      responseData = data;
      return this;
    },
  };
  const req = {
    body,
    auth,
    params,
    app: {
      get(key) {
        return key === "io" ? { to: () => ({ emit: () => {} }), emit: () => {} } : null;
      },
    },
  };
  return { req, res, getStatus: () => statusCode, getData: () => responseData };
}

test("payosService correctly creates and verifies HMAC-SHA256 signature", () => {
  const data = {
    orderCode: 123456,
    amount: 500000,
    description: "PDUN BK-TEST",
  };
  const sig = payosService.createSignature(data);
  assert.ok(sig && typeof sig === "string");
  assert.equal(payosService.verifyWebhookSignature(data, sig), true);
  assert.equal(payosService.verifyWebhookSignature(data, "invalid_fake_signature"), false);
});

test("handlePayosWebhook rejects invalid signature with HTTP 400", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({
    code: "00",
    data: { orderCode: 88889999, amount: 500000, description: "TXN-A1B2C3" },
    signature: "tampered_wrong_signature",
  });

  await paymentController.handlePayosWebhook(req, res);
  assert.equal(getStatus(), 400);
  assert.match(getData().message, /Chữ ký số Webhook không hợp lệ/i);
});

test("handlePayosWebhook successfully marks payment as success with valid signature", async () => {
  const payloadData = {
    orderCode: 88889999,
    amount: 500000,
    description: "TXN-A1B2C3",
  };
  const validSig = payosService.createSignature(payloadData);

  const { req, res, getStatus, getData } = createMockReqRes({
    code: "00",
    data: payloadData,
    signature: validSig,
  });

  await paymentController.handlePayosWebhook(req, res);
  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.data.status, "success");

  const p = mockPayments.find((x) => x.payment_id === 10);
  assert.equal(p.status, "success");
  assert.ok(p.paid_at);
});

test("getPaymentInvoice returns full structured invoice for authorized user", async () => {
  const { req, res, getStatus, getData } = createMockReqRes(
    {},
    { userId: 20, role: "client" },
    { paymentId: 10 }
  );

  await paymentController.getPaymentInvoice(req, res);
  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.data.invoiceNumber, "INV-000010");
  assert.equal(data.data.amount, 500000);
  assert.equal(data.data.client.name, "Khách hàng Webhook");
});

test("getPaymentInvoice rejects unauthorized third-party user with HTTP 403", async () => {
  const { req, res, getStatus, getData } = createMockReqRes(
    {},
    { userId: 999, role: "client" }, // User 999 does not own booking 100
    { paymentId: 10 }
  );

  await paymentController.getPaymentInvoice(req, res);
  assert.equal(getStatus(), 403);
  assert.equal(getData().success, false);
});

test("getBookingInvoice returns full structured invoice for authorized booking owner", async () => {
  const { req, res, getStatus, getData } = createMockReqRes(
    {},
    { userId: 20, role: "client" },
    { bookingId: 100 }
  );

  await paymentController.getBookingInvoice(req, res);
  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.data.bookingId, 100);
  assert.equal(data.data.client.name, "Khách hàng Webhook");
});

test("getBookingInvoice rejects unauthorized third-party user with HTTP 403", async () => {
  const { req, res, getStatus, getData } = createMockReqRes(
    {},
    { userId: 999, role: "client" },
    { bookingId: 100 }
  );

  await paymentController.getBookingInvoice(req, res);
  assert.equal(getStatus(), 403);
  assert.equal(getData().success, false);
});
