const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const paymentController = require("../controllers/paymentController");

const originalExecute = db.execute;
let booking;
let payments;
let settings;

db.execute = async (query) => {
  if (query.includes("FROM bookings b")) return [[booking], []];
  if (query.includes("FROM photographer_payment_settings")) return [[settings], []];
  if (query.includes("FROM payments")) return [payments, []];
  throw new Error(`Unexpected query: ${query}`);
};

beforeEach(() => {
  booking = {
    booking_id: 44,
    booking_code: "BK-TEST44",
    user_id: 7,
    photographer_id: 9,
    status: "confirmed",
    package_price: 1000000,
    package_name: "Test Package",
    clientName: "Client",
    clientPhone: "0900000000",
  };
  payments = [];
  settings = {
    deposit_percent: "25.00",
    bank_transfer_enabled: 1,
    bank_code: "MB",
    bank_name: "MB Bank",
    bank_account_number: "0123456789",
    bank_account_name: "Photographer Name",
    momo_enabled: 1,
    momo_phone: "0901234567",
    momo_account_name: "Photographer Name",
    cash_enabled: 0,
  };
});

after(() => {
  db.execute = originalExecute;
});

function makeScenario(userId = 7) {
  let statusCode = 200;
  let body;
  const req = { params: { bookingId: "44" }, auth: { userId, role: "client" } };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(value) {
      body = value;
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

test("receiving account details are hidden until the booking is confirmed", async () => {
  booking.status = "pending";
  const scenario = makeScenario();
  await paymentController.getBookingPayments(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 200);
  assert.equal(scenario.body.data.bankInfo, null);
  assert.equal(scenario.body.data.momoInfo, null);
  assert.equal(scenario.body.data.paymentMethods.bank_transfer, false);
  assert.equal(scenario.body.data.paymentMethods.momo, false);
});

test("confirmed booking returns the photographer's enabled methods and account details", async () => {
  const scenario = makeScenario();
  await paymentController.getBookingPayments(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 200);
  assert.equal(scenario.body.data.depositPercent, 25);
  assert.equal(scenario.body.data.depositAmount, 250000);
  assert.equal(scenario.body.data.bankInfo.accountNumber, "0123456789");
  assert.equal(scenario.body.data.momoInfo.accountNumber, "0901234567");
  assert.equal(scenario.body.data.paymentMethods.cash, false);
});

test("pending deposit keeps its original amount when the photographer changes their rate", async () => {
  payments = [{ paymentId: 55, paymentType: "deposit", amount: 300000, status: "pending" }];
  settings.deposit_percent = "25.00";
  const scenario = makeScenario();
  await paymentController.getBookingPayments(scenario.req, scenario.res);
  assert.equal(scenario.body.data.depositPercent, 25);
  assert.equal(scenario.body.data.depositAmount, 300000);
});

test("an existing pending method remains available after the photographer disables new requests for it", async () => {
  payments = [{
    paymentId: 55,
    paymentType: "deposit",
    paymentMethod: "bank_transfer",
    amount: 300000,
    status: "pending",
  }];
  settings.bank_transfer_enabled = 0;
  const scenario = makeScenario();
  await paymentController.getBookingPayments(scenario.req, scenario.res);
  assert.equal(scenario.body.data.paymentMethods.bank_transfer, true);
  assert.equal(scenario.body.data.bankInfo.accountNumber, "0123456789");
});

test("another client cannot read the booking's private payment settings", async () => {
  const scenario = makeScenario(8);
  await paymentController.getBookingPayments(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 403);
});