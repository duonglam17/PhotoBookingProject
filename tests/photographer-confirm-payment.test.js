const assert = require("node:assert/strict");
const { test, beforeEach, after } = require("node:test");
const db = require("../config/db");
const paymentController = require("../controllers/paymentController");

const originalExecute = db.execute;
let paymentRecord;
let bookingRecord;
let updateQueries = [];
let emittedEvents = [];

beforeEach(() => {
  paymentRecord = {
    payment_id: 101,
    booking_id: 202,
    amount: 300000,
    status: "pending",
    photographer_id: 5,
  };
  bookingRecord = {
    booking_id: 202,
    photographer_id: 5,
    user_id: 10,
    booking_code: "BK-TEST202",
    status: "pending",
  };
  updateQueries = [];
  emittedEvents = [];

  db.execute = async (query, params) => {
    const q = query.replace(/\s+/g, " ").trim();
    if (q.includes("FROM payments p") && q.includes("INNER JOIN bookings b")) {
      return [[paymentRecord], []];
    }
    if (q.includes("FROM photographer_profiles WHERE user_id = ?")) {
      return [[{ id: 5 }], []];
    }
    if (q.startsWith("UPDATE payments SET status = 'success'")) {
      updateQueries.push({ query: q, params });
      return [{ affectedRows: 1 }, []];
    }
    if (q.startsWith("UPDATE bookings SET status = 'confirmed'")) {
      updateQueries.push({ query: q, params });
      return [{ affectedRows: 1 }, []];
    }
    if (q.includes("FROM bookings b LEFT JOIN photographer_profiles pp")) {
      return [[{ clientId: 10, photographer_id: 5, photoUserId: 88, booking_code: "BK-TEST202" }], []];
    }
    if (q.startsWith("INSERT INTO notifications")) {
      return [{ insertId: 999 }, []];
    }
    if (q.includes("COUNT(*) AS unreadCount FROM notifications")) {
      return [[{ unreadCount: 1 }], []];
    }
    throw new Error(`Unexpected query in test: ${q}`);
  };
});

after(() => {
  db.execute = originalExecute;
});

function makeScenario(userId = 88, role = "photographer") {
  let statusCode = 200;
  let body = null;
  const req = {
    params: { paymentId: "101" },
    auth: { userId, role },
    app: {
      get: (key) => (key === "io" ? {
        emit: (event, payload) => emittedEvents.push({ event, payload }),
        to: () => ({ emit: (event, payload) => emittedEvents.push({ event, payload }) }),
      } : null),
    },
  };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      body = data;
      return this;
    },
  };
  return {
    req,
    res,
    get statusCode() { return statusCode; },
    get body() { return body; },
  };
}

test("photographer can confirm a pending deposit payment and auto-confirms booking", async () => {
  const scenario = makeScenario(88, "photographer");
  await paymentController.confirmManualPayment(scenario.req, scenario.res);

  assert.equal(scenario.statusCode, 200);
  assert.equal(scenario.body.success, true);
  assert.equal(scenario.body.data.status, "success");

  // Verify payments table was updated to success
  const paymentUpdate = updateQueries.find((u) => u.query.includes("UPDATE payments"));
  assert.ok(paymentUpdate, "Payment status should be updated");

  // Verify bookings table was updated to confirmed
  const bookingUpdate = updateQueries.find((u) => u.query.includes("UPDATE bookings"));
  assert.ok(bookingUpdate, "Booking status should be updated to confirmed");

  // Verify socket payment_updated was emitted
  const socketEvent = emittedEvents.find((e) => e.event === "payment_updated");
  assert.ok(socketEvent, "Socket payment_updated event should be emitted");
  assert.equal(socketEvent.payload.bookingId, 202);
});

test("unauthorized user cannot confirm a payment", async () => {
  // User 999 is neither the photographer nor admin
  db.execute = async (query) => {
    const q = query.replace(/\s+/g, " ").trim();
    if (q.includes("FROM payments p")) {
      return [[paymentRecord], []];
    }
    if (q.includes("FROM photographer_profiles")) {
      return [[{ id: 999 }], []];
    }
    throw new Error(`Unexpected query: ${q}`);
  };

  const scenario = makeScenario(999, "photographer");
  await paymentController.confirmManualPayment(scenario.req, scenario.res);

  assert.equal(scenario.statusCode, 403);
  assert.equal(scenario.body.success, false);
});

