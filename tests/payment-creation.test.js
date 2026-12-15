const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const paymentController = require("../controllers/paymentController");

const originalExecute = db.execute;
const originalGetConnection = db.getConnection;
let pendingPayments;
let insertedPayment;
let booking;
let transactionEvents;
let transactionQueries;

db.execute = async (query, params) => {
  const normalizedQuery = query.replace(/\s+/g, " ").trim();
  if (normalizedQuery.includes("FROM bookings b")) {
    return [[booking], []];
  }
  throw new Error(`Unexpected query: ${normalizedQuery}`);
};

db.getConnection = async () => ({
  beginTransaction: async () => transactionEvents.push("begin"),
  execute: async (query, params) => {
    const normalizedQuery = query.replace(/\s+/g, " ").trim();
    transactionQueries.push(normalizedQuery);
    if (normalizedQuery.includes("FOR UPDATE")) return [[{ booking_id: 44 }], []];
    if (normalizedQuery.includes("FROM payments") && normalizedQuery.includes("status = 'success'")) {
      return [[], []];
    }
    if (normalizedQuery.includes("FROM payments") && normalizedQuery.includes("status = 'pending'")) {
      return [pendingPayments, []];
    }
    if (normalizedQuery.startsWith("INSERT INTO payments")) {
      insertedPayment = { query: normalizedQuery, params };
      return [{ insertId: 55 }, []];
    }
    throw new Error(`Unexpected query: ${normalizedQuery}`);
  },
  commit: async () => transactionEvents.push("commit"),
  rollback: async () => transactionEvents.push("rollback"),
  release: () => transactionEvents.push("release"),
});

beforeEach(() => {
  pendingPayments = [];
  insertedPayment = null;
  booking = {
    booking_id: 44,
    booking_code: "BK-TEST44",
    user_id: 7,
    photographer_id: 9,
    status: "confirmed",
    package_price: 1000000,
    package_name: "Test Package",
    deposit_percent: 30,
    bank_transfer_enabled: 1,
    bank_code: "MB",
    bank_name: "MB Bank",
    bank_account_number: "01 234-56789",
    bank_account_name: "Photographer Name",
    momo_enabled: 1,
    cash_enabled: 1,
  };
  transactionEvents = [];
  transactionQueries = [];
});

after(() => {
  db.execute = originalExecute;
  db.getConnection = originalGetConnection;
});

function makeScenario() {
  let statusCode;
  let responseBody;
  const req = {
    body: { bookingId: "44", paymentType: "deposit", paymentMethod: "momo" },
    auth: { userId: 7, role: "client" },
  };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };
  return {
    req,
    res,
    get statusCode() { return statusCode; },
    get responseBody() { return responseBody; },
  };
}

test("a pending installment prevents creation of another installment", async () => {
  pendingPayments = [{ payment_id: 91, payment_type: "deposit" }];
  const scenario = makeScenario();
  scenario.req.body.paymentType = "final_balance";
  await paymentController.createPayment(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 409);
  assert.equal(scenario.responseBody.data.paymentId, 91);
  assert.equal(insertedPayment, null);
  assert.ok(transactionEvents.includes("rollback"));
});

test("final balance cannot be created before a confirmed deposit", async () => {
  const scenario = makeScenario();
  scenario.req.body.paymentType = "final_balance";
  await paymentController.createPayment(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 400);
  assert.equal(insertedPayment, null);
  assert.ok(transactionEvents.includes("rollback"));
});

test("a new payment request is created pending, not successful", async () => {
  const scenario = makeScenario();
  await paymentController.createPayment(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 201);
  assert.equal(scenario.responseBody.data.status, "pending");
  assert.equal(scenario.responseBody.data.amount, 300000);
  assert.match(scenario.responseBody.data.vietqrUrl, /MB-0123456789-compact2\.png/);
  assert.match(insertedPayment.query, /'pending', NULL/);
  assert.ok(transactionQueries[0].includes("FOR UPDATE"));
  assert.deepEqual(transactionEvents, ["begin", "commit", "release"]);
});

test("payment cannot be created before the photographer confirms the booking", async () => {
  booking.status = "pending";
  const scenario = makeScenario();
  await paymentController.createPayment(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 409);
  assert.equal(insertedPayment, null);
});

test("disabled photographer payment methods are rejected", async () => {
  booking.momo_enabled = 0;
  const scenario = makeScenario();
  await paymentController.createPayment(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 400);
  assert.equal(insertedPayment, null);
});

test("the photographer's deposit percentage determines the amount", async () => {
  booking.deposit_percent = 25;
  const scenario = makeScenario();
  await paymentController.createPayment(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 201);
  assert.equal(scenario.responseBody.data.amount, 250000);
});