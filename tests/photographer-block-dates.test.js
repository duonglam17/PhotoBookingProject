const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const photographerController = require("../controllers/photographerController");
const bookingController = require("../controllers/bookingController");

const originalExecute = db.execute;

let mockSlots = [];
let mockProfiles = [];
let mockUsers = [];
let mockPackages = [];
let mockBookings = [];

function createRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

beforeEach(() => {
  mockProfiles = [
    { photographer_id: 10, user_id: 20, status: "active" },
    { photographer_id: 11, user_id: 21, status: "active" },
  ];
  mockUsers = [
    { user_id: 30, role: "client", full_name: "Khách hàng A", email: "client@test.com" },
  ];
  mockPackages = [
    { package_id: 1, package_name: "Gói Ngoại cảnh", price: 1500000, duration_minutes: 90, is_active: 1 },
  ];
  mockBookings = [];
  mockSlots = [
    {
      slot_id: 1,
      photographer_id: 10,
      slot_date: "2026-12-01",
      start_time: null,
      end_time: null,
      is_all_day: 1,
      reason: "Nghỉ phép",
      created_at: new Date().toISOString(),
    },
    {
      slot_id: 2,
      photographer_id: 10,
      slot_date: "2026-12-05",
      start_time: "14:00:00",
      end_time: "17:00:00",
      is_all_day: 0,
      reason: "Quay dự án ngoài",
      created_at: new Date().toISOString(),
    },
  ];

  db.execute = async (query, params = []) => {
    const q = query.replace(/\s+/g, " ").trim();

    // 1. Photographer profiles by user_id
    if (q.includes("FROM photographer_profiles WHERE user_id = ?")) {
      const p = mockProfiles.filter((item) => item.user_id === Number(params[0]));
      return [p, []];
    }
    // 2. Photographer profiles by photographer_id
    if (q.includes("FROM photographer_profiles WHERE photographer_id = ?")) {
      const p = mockProfiles.filter((item) => item.photographer_id === Number(params[0]));
      return [p, []];
    }
    // 3. Select unavailable slots for photographer
    if (q.includes("FROM photographer_unavailable_slots WHERE photographer_id = ? AND slot_date = ?")) {
      const pId = Number(params[0]);
      const sDate = String(params[1]);
      const filtered = mockSlots.filter(
        (s) => s.photographer_id === pId && s.slot_date === sDate
      );
      return [filtered, []];
    }
    if (q.includes("FROM photographer_unavailable_slots WHERE photographer_id = ?")) {
      const pId = Number(params[0]);
      const filtered = mockSlots.filter((s) => s.photographer_id === pId);
      return [filtered, []];
    }
    // 4. Delete slot
    if (q.startsWith("DELETE FROM photographer_unavailable_slots WHERE slot_id = ?")) {
      const sId = Number(params[0]);
      mockSlots = mockSlots.filter((s) => s.slot_id !== sId);
      return [{ affectedRows: 1 }, []];
    }
    // 5. Select single slot by slot_id
    if (q.includes("SELECT slot_id, photographer_id FROM photographer_unavailable_slots WHERE slot_id = ?")) {
      const sId = Number(params[0]);
      const filtered = mockSlots.filter((s) => s.slot_id === sId);
      return [filtered, []];
    }
    // 6. Insert slot
    if (q.startsWith("INSERT INTO photographer_unavailable_slots")) {
      const newSlot = {
        slot_id: mockSlots.length + 10,
        photographer_id: Number(params[0]),
        slot_date: params[1],
        start_time: params[2],
        end_time: params[3],
        is_all_day: Number(params[4]),
        reason: params[5],
      };
      mockSlots.push(newSlot);
      return [{ insertId: newSlot.slot_id }, []];
    }
    // 7. Users
    if (q.includes("FROM users WHERE user_id = ?")) {
      const u = mockUsers.filter((item) => item.user_id === Number(params[0]));
      return [u, []];
    }
    // 8. Packages
    if (q.includes("FROM packages WHERE package_id = ?")) {
      const pkg = mockPackages.filter((item) => item.package_id === Number(params[0]));
      return [pkg, []];
    }
    // 9. Bookings select
    if (q.includes("FROM bookings b")) {
      return [mockBookings, []];
    }
    // 10. Insert booking
    if (q.startsWith("INSERT INTO bookings")) {
      return [{ insertId: 999 }, []];
    }
    // Default fallback
    return [[], []];
  };
});

after(() => {
  db.execute = originalExecute;
});

test("getOwnUnavailableSlots returns list of blocked slots for authenticated photographer", async () => {
  const req = { auth: { userId: 20, role: "photographer" } };
  const res = createRes();

  await photographerController.getOwnUnavailableSlots(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.length, 2);
  assert.equal(res.body.data[0].slotDate, "2026-12-01");
  assert.equal(res.body.data[0].isAllDay, true);
});

test("getOwnUnavailableSlots rejects non-photographer with HTTP 403", async () => {
  const req = { auth: { userId: 999, role: "client" } };
  const res = createRes();

  await photographerController.getOwnUnavailableSlots(req, res);

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});

test("addUnavailableSlot creates all-day blocked slot with HTTP 201", async () => {
  const req = {
    auth: { userId: 20, role: "photographer" },
    body: {
      slotDate: "2026-12-15",
      isAllDay: true,
      reason: "Bận việc gia đình",
    },
  };
  const res = createRes();

  await photographerController.addUnavailableSlot(req, res);

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.slotDate, "2026-12-15");
  assert.equal(res.body.data.isAllDay, true);
  assert.equal(res.body.data.reason, "Bận việc gia đình");
});

test("addUnavailableSlot creates partial-day blocked slot with start/end time", async () => {
  const req = {
    auth: { userId: 20, role: "photographer" },
    body: {
      slotDate: "2026-12-20",
      isAllDay: false,
      startTime: "09:00",
      endTime: "12:00",
      reason: "Họp đối tác",
    },
  };
  const res = createRes();

  await photographerController.addUnavailableSlot(req, res);

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.isAllDay, false);
  assert.equal(res.body.data.startTime, "09:00:00");
  assert.equal(res.body.data.endTime, "12:00:00");
});

test("addUnavailableSlot rejects invalid date format with HTTP 400", async () => {
  const req = {
    auth: { userId: 20, role: "photographer" },
    body: {
      slotDate: "invalid-date",
      isAllDay: true,
    },
  };
  const res = createRes();

  await photographerController.addUnavailableSlot(req, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("addUnavailableSlot rejects missing start/end times when isAllDay is false", async () => {
  const req = {
    auth: { userId: 20, role: "photographer" },
    body: {
      slotDate: "2026-12-20",
      isAllDay: false,
      startTime: "",
      endTime: "",
    },
  };
  const res = createRes();

  await photographerController.addUnavailableSlot(req, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("deleteUnavailableSlot successfully removes slot owned by photographer", async () => {
  const req = {
    auth: { userId: 20, role: "photographer" },
    params: { slotId: "1" },
  };
  const res = createRes();

  await photographerController.deleteUnavailableSlot(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(mockSlots.find((s) => s.slot_id === 1), undefined);
});

test("deleteUnavailableSlot rejects deleting slot owned by another photographer with HTTP 403", async () => {
  const req = {
    auth: { userId: 21, role: "photographer" }, // photographer_id 11
    params: { slotId: "2" }, // belongs to photographer_id 10
  };
  const res = createRes();

  await photographerController.deleteUnavailableSlot(req, res);

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});

test("deleteUnavailableSlot returns HTTP 404 for non-existent slot", async () => {
  const req = {
    auth: { userId: 20, role: "photographer" },
    params: { slotId: "9999" },
  };
  const res = createRes();

  await photographerController.deleteUnavailableSlot(req, res);

  assert.equal(res.statusCode, 404);
  assert.equal(res.body.success, false);
});

test("getPhotographerUnavailableSlots returns public list of blocked slots", async () => {
  const req = { params: { id: "10" } };
  const res = createRes();

  await photographerController.getPhotographerUnavailableSlots(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.length, 2);
});

test("checkBookingConflict detects all-day block and returns conflict", async () => {
  const conflict = await bookingController.checkBookingConflict(10, "2026-12-01", "10:00:00", 90);

  assert.notEqual(conflict, null);
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.unavailableSlot, true);
  assert.equal(conflict.reason, "Nghỉ phép");
});

test("checkBookingConflict detects partial-day overlapping block", async () => {
  // Block is 14:00 - 17:00
  const conflict = await bookingController.checkBookingConflict(10, "2026-12-05", "15:00:00", 90);

  assert.notEqual(conflict, null);
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.unavailableSlot, true);
  assert.equal(conflict.busyFrom, "14:00");
  assert.equal(conflict.busyTo, "17:00");
});

test("checkBookingConflict allows shoot outside partial-day block", async () => {
  // Block is 14:00 - 17:00 on 2026-12-05
  // Shoot at 09:00:00 (90 mins + 30 mins buffer = 11:00) -> free!
  const conflict = await bookingController.checkBookingConflict(10, "2026-12-05", "09:00:00", 90);

  assert.equal(conflict, null);
});

test("createBooking returns HTTP 409 Conflict when client books a blocked date", async () => {
  const req = {
    auth: { userId: 30, role: "client" },
    body: {
      packageId: 1,
      bookingDate: "2026-12-01", // All day blocked
      startTime: "10:00:00",
      location: "Công viên Yên Sở",
      title: "Chụp ảnh gia đình",
      description: "Chụp kỷ niệm gia đình 4 người",
      minBudget: 1500000,
      maxBudget: 2000000,
      photographerId: 10,
    },
    app: { get: () => null },
  };
  const res = createRes();

  await bookingController.createBooking(req, res);

  assert.equal(res.statusCode, 409);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /Nhiếp ảnh gia có lịch bận trong thời gian này/);
  assert.equal(res.body.conflict.unavailableSlot, true);
});
