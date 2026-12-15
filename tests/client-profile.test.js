const assert = require("node:assert/strict");
const { test, beforeEach, after } = require("node:test");
const bcrypt = require("bcryptjs");
const db = require("../config/db");
const authController = require("../controllers/authController");

const originalExecute = db.execute;
const originalQuery = db.query;
let mockUsers;

beforeEach(async () => {
  const passwordHash = await bcrypt.hash("OldPassword123!", 8);
  mockUsers = [
    {
      user_id: 10,
      full_name: "Nguyễn Văn Client",
      email: "client@test.com",
      phone: "0912345678",
      dob: "1998-05-15",
      password_hash: passwordHash,
      role: "client",
    },
    {
      user_id: 11,
      full_name: "Trần Thị B",
      email: "b@test.com",
      phone: "0988888888",
      dob: "2000-01-01",
      password_hash: passwordHash,
      role: "client",
    },
  ];

  db.query = async (query, params = []) => {
    if (query.includes("FROM users WHERE user_id = ?")) {
      const uid = Number(params[0]);
      const found = mockUsers.filter((u) => u.user_id === uid);
      return [found, []];
    }
    return [[], []];
  };

  db.execute = async (query, params = []) => {
    // 1. SELECT users WHERE phone = ? AND user_id != ?
    if (query.includes("FROM users WHERE phone = ?")) {
      const phone = String(params[0]);
      const excludeUid = Number(params[1]);
      const found = mockUsers.filter((u) => u.phone === phone && u.user_id !== excludeUid);
      return [found, []];
    }
    // 2. UPDATE users SET full_name = ?
    if (query.includes("UPDATE users SET full_name = ?")) {
      const uid = Number(params[3]);
      const u = mockUsers.find((x) => x.user_id === uid);
      if (u) {
        u.full_name = params[0];
        u.phone = params[1];
        u.dob = params[2];
        return [{ affectedRows: 1 }, []];
      }
      return [{ affectedRows: 0 }, []];
    }
    // 3. SELECT password_hash FROM users WHERE user_id = ?
    if (query.includes("SELECT password_hash FROM users WHERE user_id = ?")) {
      const uid = Number(params[0]);
      const u = mockUsers.find((x) => x.user_id === uid);
      return [u ? [{ password_hash: u.password_hash }] : [], []];
    }
    // 4. UPDATE users SET password_hash = ?
    if (query.includes("UPDATE users SET password_hash = ?")) {
      const uid = Number(params[1]);
      const u = mockUsers.find((x) => x.user_id === uid);
      if (u) {
        u.password_hash = params[0];
        return [{ affectedRows: 1 }, []];
      }
      return [{ affectedRows: 0 }, []];
    }

    return [[], []];
  };
});

after(() => {
  db.execute = originalExecute;
  db.query = originalQuery;
});

function createMockReqRes(body = {}, auth = { userId: 10, role: "client" }, params = {}) {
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
  };
  return { req, res, getStatus: () => statusCode, getData: () => responseData };
}

test("getCurrentUser returns user profile with phone and dob", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({}, { userId: 10, role: "client" });
  await authController.getCurrentUser(req, res);

  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.user.fullName, "Nguyễn Văn Client");
  assert.equal(data.user.phone, "0912345678");
  assert.equal(data.user.dob, "1998-05-15");
});

test("updateProfile successfully updates client name, phone and dob", async () => {
  const { req, res, getStatus, getData } = createMockReqRes(
    { fullName: "Nguyễn Văn Đã Đổi Tên", phone: "0933333333", dob: "1999-12-31" },
    { userId: 10, role: "client" }
  );

  await authController.updateProfile(req, res);
  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.user.fullName, "Nguyễn Văn Đã Đổi Tên");
  assert.equal(data.user.phone, "0933333333");

  const u = mockUsers.find((x) => x.user_id === 10);
  assert.equal(u.full_name, "Nguyễn Văn Đã Đổi Tên");
});

test("updateProfile rejects invalid Vietnamese phone format", async () => {
  const { req, res, getStatus, getData } = createMockReqRes(
    { fullName: "Nguyễn Văn", phone: "12345" },
    { userId: 10, role: "client" }
  );

  await authController.updateProfile(req, res);
  assert.equal(getStatus(), 400);
  assert.match(getData().message, /Số điện thoại không đúng định dạng/i);
});

test("updateProfile rejects duplicate phone number belonging to another user", async () => {
  const { req, res, getStatus, getData } = createMockReqRes(
    { fullName: "Nguyễn Văn", phone: "0988888888" }, // Already used by user 11
    { userId: 10, role: "client" }
  );

  await authController.updateProfile(req, res);
  assert.equal(getStatus(), 400);
  assert.match(getData().message, /đã được sử dụng/i);
});

test("changePassword successfully changes password when current password is correct", async () => {
  const { req, res, getStatus, getData } = createMockReqRes(
    { currentPassword: "OldPassword123!", newPassword: "NewSecretPassword2026!" },
    { userId: 10, role: "client" }
  );

  await authController.changePassword(req, res);
  assert.equal(getStatus(), 200);
  assert.equal(getData().success, true);

  const u = mockUsers.find((x) => x.user_id === 10);
  const isMatchNew = await bcrypt.compare("NewSecretPassword2026!", u.password_hash);
  assert.equal(isMatchNew, true);
});

test("changePassword rejects when current password is wrong", async () => {
  const { req, res, getStatus, getData } = createMockReqRes(
    { currentPassword: "WrongPassword999!", newPassword: "NewSecretPassword2026!" },
    { userId: 10, role: "client" }
  );

  await authController.changePassword(req, res);
  assert.equal(getStatus(), 400);
  assert.match(getData().message, /Mật khẩu hiện tại không chính xác/i);
});

