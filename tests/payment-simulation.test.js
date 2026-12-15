const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const paymentController = require("../controllers/paymentController");

const originalExecute = db.execute;
const originalNodeEnv = process.env.NODE_ENV;
const originalSimulationFlag = process.env.ENABLE_PAYMENT_SIMULATION;
let payment;
let updateResult;
let updateQueries;

db.execute = async (query) => {
  if (query.trimStart().startsWith("SELECT")) {
    return [[payment], []];
  }
  if (query.trimStart().startsWith("UPDATE")) {
    updateQueries.push(query);
    return [{ affectedRows: updateResult }, []];
  }
  throw new Error(`Unexpected query: ${query}`);
};

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.ENABLE_PAYMENT_SIMULATION = "true";
  payment = { payment_id: 12, booking_id: 44, user_id: 7, status: "pending" };
  updateResult = 1;
  updateQueries = [];
});

after(() => {
  db.execute = originalExecute;
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
  if (originalSimulationFlag === undefined) delete process.env.ENABLE_PAYMENT_SIMULATION;
  else process.env.ENABLE_PAYMENT_SIMULATION = originalSimulationFlag;
});

function makeRequest(role = "client", userId = 7) {
  const emittedEvents = [];
  let statusCode;
  let responseBody;
  const req = {
    params: { paymentId: "12" },
    auth: { role, userId },
    app: {
      get: () => ({ emit: (...args) => emittedEvents.push(args) }),
    },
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
    emittedEvents,
    get statusCode() { return statusCode; },
    get responseBody() { return responseBody; },
  };
}

test("simulation is disabled by default and in production", async (t) => {
  const originalFlag = process.env.ENABLE_PAYMENT_SIMULATION;
  const scenario = makeRequest();
  try {
    delete process.env.ENABLE_PAYMENT_SIMULATION;
    await paymentController.simulatePaymentSuccess(scenario.req, scenario.res);
    assert.equal(scenario.statusCode, 403);
    assert.equal(updateQueries.length, 0);

    process.env.ENABLE_PAYMENT_SIMULATION = "true";
    process.env.NODE_ENV = "production";
    await paymentController.simulatePaymentSuccess(scenario.req, scenario.res);
    assert.equal(scenario.statusCode, 403);
    assert.equal(updateQueries.length, 0);
  } finally {
    if (originalFlag === undefined) delete process.env.ENABLE_PAYMENT_SIMULATION;
    else process.env.ENABLE_PAYMENT_SIMULATION = originalFlag;
  }
});

test("a client cannot simulate another client's payment", async () => {
  const scenario = makeRequest("client", 8);
  await paymentController.simulatePaymentSuccess(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 403);
  assert.equal(updateQueries.length, 0);
});

test("photographers cannot simulate payment success", async () => {
  const scenario = makeRequest("photographer", 7);
  await paymentController.simulatePaymentSuccess(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 403);
  assert.equal(updateQueries.length, 0);
});

test("only pending payments can be simulated", async () => {
  payment.status = "failed";
  const scenario = makeRequest();
  await paymentController.simulatePaymentSuccess(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 409);
  assert.equal(updateQueries.length, 0);
});

test("the booking owner can simulate a pending payment once", async () => {
  const scenario = makeRequest();
  await paymentController.simulatePaymentSuccess(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 200);
  assert.equal(scenario.responseBody.data.status, "success");
  assert.equal(updateQueries.length, 1);
  assert.match(updateQueries[0], /status = 'pending'/);
  assert.equal(scenario.emittedEvents.length, 1);
});

test("a concurrent payment update is rejected", async () => {
  updateResult = 0;
  const scenario = makeRequest();
  await paymentController.simulatePaymentSuccess(scenario.req, scenario.res);
  assert.equal(scenario.statusCode, 409);
  assert.equal(scenario.emittedEvents.length, 0);
});