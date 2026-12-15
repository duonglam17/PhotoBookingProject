const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const photographerController = require("../controllers/photographerController");

const originalExecute = db.execute;
const originalGetConnection = db.getConnection;
let profileRows;
let connectionQueries;
let getConnectionCalls;
let transactionEvents;

db.execute = async (query, params) => {
  connectionQueries.push({ query: query.replace(/\s+/g, " ").trim(), params });
  if (query.includes("WHERE p.user_id = ?")) return [profileRows, []];
  if (query.includes("SELECT photographer_id FROM photographer_profiles WHERE user_id = ?")) {
    return [[{ photographer_id: 9 }], []];
  }
  if (query.includes("FROM photographer_payment_settings WHERE photographer_id = ?")) {
    return [[{
      photographer_id: 9,
      deposit_percent: "30.00",
      bank_transfer_enabled: 1,
      bank_code: "MB",
      bank_name: "MB Bank",
      bank_account_number: "0987654321",
      bank_account_name: "PHAN VAN HAI",
      momo_enabled: 0,
      momo_phone: "",
      momo_account_name: "",
      cash_enabled: 1,
    }], []];
  }
  if (query.includes("AND p.photographer_id = ?")) {
    return [[{
      id: 9,
      name: "Photographer",
      gender: "Nam",
      rating: 5,
      reviewCount: 1,
      bookingCount: 2,
      isVerified: 1,
      locations: [],
      status: "active",
    }], []];
  }
  if (query.includes("SELECT photo_url AS url")) return [[], []];
  return [[], []];
};

db.getConnection = async () => {
  getConnectionCalls += 1;
  return {
    beginTransaction: async () => transactionEvents.push("begin"),
    execute: async (query, params) => {
      connectionQueries.push({ query: query.replace(/\s+/g, " ").trim(), params });
      if (query.includes("SELECT photographer_id FROM photographer_profiles")) {
        return [[{ photographer_id: 9 }], []];
      }
      return [{ affectedRows: 1 }, []];
    },
    commit: async () => transactionEvents.push("commit"),
    rollback: async () => transactionEvents.push("rollback"),
    release: () => transactionEvents.push("release"),
  };
};

beforeEach(() => {
  profileRows = [{
    id: 9,
    name: "Photographer",
    gender: "Nam",
    rating: 5,
    reviewCount: 1,
    bookingCount: 2,
    isVerified: 1,
    locations: "[]",
    status: "active",
    depositPercent: "25.00",
    bankTransferEnabled: 1,
    bankCode: "MB",
    bankName: "MB Bank",
    bankAccountNumber: "0123456789",
    bankAccountName: "Photographer Name",
    momoEnabled: 0,
    momoPhone: "",
    momoAccountName: "",
    cashEnabled: 1,
  }];
  connectionQueries = [];
  getConnectionCalls = 0;
  transactionEvents = [];
});

after(() => {
  db.execute = originalExecute;
  db.getConnection = originalGetConnection;
});

function makeResponse() {
  let statusCode = 200;
  let body;
  return {
    status(code) {
      statusCode = code;
      return this;
    },
    json(value) {
      body = value;
      return this;
    },
    get statusCode() { return statusCode; },
    get body() { return body; },
  };
}

function validProfileBody() {
  return {
    location: "Hà Nội",
    experience: "Từ 1-3 năm",
    equipment: "Camera",
    bio: "",
    specialties: "Chân dung",
    languages: "Tiếng Việt",
    workStyle: "Cá nhân",
    coverUrl: null,
    photoUrls: [],
    depositPercent: 25,
    bankTransferEnabled: true,
    bankCode: "MB",
    bankName: "MB Bank",
    bankAccountNumber: "0123456789",
    bankAccountName: "Photographer Name",
    momoEnabled: false,
    momoPhone: "",
    momoAccountName: "",
    cashEnabled: true,
  };
}

test("only a photographer can read their own private payment settings", async () => {
  const res = makeResponse();
  await photographerController.getOwnPhotographerProfile(
    { auth: { role: "photographer", userId: 7 } },
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.bankAccountNumber, "0123456789");
  assert.equal(res.body.data.depositPercent, 25);
  assert.equal(res.body.data.bankTransferEnabled, true);
});

test("public photographer profiles do not expose receiving account details", async () => {
  const res = makeResponse();
  await photographerController.getPhotographer({ params: { id: "9" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(Object.hasOwn(res.body.data, "bankAccountNumber"), false);
  assert.equal(Object.hasOwn(res.body.data, "momoPhone"), false);
});

test("non-photographers cannot update photographer payment settings", async () => {
  const res = makeResponse();
  await photographerController.updateOwnPhotographerProfile(
    { auth: { role: "client", userId: 7 }, body: validProfileBody() },
    res,
  );
  assert.equal(res.statusCode, 403);
  assert.equal(getConnectionCalls, 0);
});

test("invalid deposit percentages are rejected before database access", async () => {
  const body = validProfileBody();
  body.depositPercent = 100.5;
  const res = makeResponse();
  await photographerController.updateOwnPhotographerProfile(
    { auth: { role: "photographer", userId: 7 }, body },
    res,
  );
  assert.equal(res.statusCode, 400);
  assert.equal(getConnectionCalls, 0);
});

test("a photographer's payment settings are saved with their own profile", async () => {
  const res = makeResponse();
  await photographerController.updateOwnPhotographerProfile(
    { auth: { role: "photographer", userId: 7 }, body: validProfileBody() },
    res,
  );
  const settingsInsert = connectionQueries.find(({ query }) => query.includes("INSERT INTO photographer_payment_settings"));
  assert.equal(res.statusCode, 200);
  assert.ok(settingsInsert);
  assert.equal(settingsInsert.params[0], 9);
  assert.equal(settingsInsert.params[1], 25);
  assert.equal(settingsInsert.params[2], true);
  assert.deepEqual(transactionEvents, ["begin", "commit", "release"]);
});

test("direct payment methods can all be disabled when platform VNPAY remains available", async () => {
  const body = validProfileBody();
  body.bankTransferEnabled = false;
  body.momoEnabled = false;
  body.cashEnabled = false;
  const res = makeResponse();
  await photographerController.updateOwnPhotographerProfile(
    { auth: { role: "photographer", userId: 7 }, body },
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.ok(connectionQueries.some(({ query }) => query.includes("INSERT INTO photographer_payment_settings")));
});

test("getOwnPaymentSettings returns photographer payment settings directly", async () => {
  const res = makeResponse();
  await photographerController.getOwnPaymentSettings(
    { auth: { role: "photographer", userId: 7 } },
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.bankAccountNumber, "0987654321");
  assert.equal(res.body.data.bankCode, "MB");
  assert.equal(res.body.data.depositPercent, 30);
});

test("getOwnPaymentSettings rejects non-photographer with HTTP 403", async () => {
  const res = makeResponse();
  await photographerController.getOwnPaymentSettings(
    { auth: { role: "client", userId: 7 } },
    res,
  );
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});

test("updateOwnPaymentSettings saves custom payment settings and VietQR info", async () => {
  const res = makeResponse();
  const payload = {
    depositPercent: 35,
    bankTransferEnabled: true,
    bankCode: "VCB",
    bankName: "Vietcombank",
    bankAccountNumber: "0071001234567",
    bankAccountName: "NGUYEN VAN A",
    momoEnabled: true,
    momoPhone: "0901234567",
    momoAccountName: "NGUYEN VAN A",
    cashEnabled: true,
  };
  await photographerController.updateOwnPaymentSettings(
    { auth: { role: "photographer", userId: 7 }, body: payload },
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.depositPercent, 35);
  assert.equal(res.body.data.bankCode, "VCB");
  assert.equal(res.body.data.bankAccountNumber, "0071001234567");

  const saveQuery = connectionQueries.find(({ query }) => query.includes("INSERT INTO photographer_payment_settings"));
  assert.ok(saveQuery);
  assert.equal(saveQuery.params[0], 9);
  assert.equal(saveQuery.params[1], 35);
  assert.equal(saveQuery.params[2], true);
  assert.equal(saveQuery.params[3], "VCB");
});

test("updateOwnPaymentSettings rejects invalid depositPercent with HTTP 400", async () => {
  const res = makeResponse();
  await photographerController.updateOwnPaymentSettings(
    { auth: { role: "photographer", userId: 7 }, body: { depositPercent: 150 } },
    res,
  );
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("updateOwnPaymentSettings rejects non-photographer with HTTP 403", async () => {
  const res = makeResponse();
  await photographerController.updateOwnPaymentSettings(
    { auth: { role: "client", userId: 7 }, body: { depositPercent: 30 } },
    res,
  );
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});
