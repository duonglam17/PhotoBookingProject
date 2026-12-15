const assert = require("node:assert/strict");
const { test, beforeEach, after } = require("node:test");
const db = require("../config/db");
const bookingController = require("../controllers/bookingController");

const originalExecute = db.execute;
let mockBookings;
let mockPackages;
let mockProfiles;
let mockUsers;

beforeEach(() => {
  mockPackages = [
    { package_id: 1, package_name: "Gói Chân dung", price: 1000000, duration_minutes: 90, is_active: 1 },
    { package_id: 2, package_name: "Gói Gia đình", price: 2000000, duration_minutes: 120, is_active: 1 },
  ];
  mockProfiles = [
    { photographer_id: 5, user_id: 20, status: "active" },
  ];
  mockUsers = [
    { user_id: 10, role: "client", full_name: "Khách hàng Test" },
  ];
  mockBookings = [
    {
      booking_id: 101,
      booking_code: "BK-EXISTING1",
      user_id: 11,
      package_id: 1,
      photographer_id: 5,
      booking_date: "2026-11-20",
      start_time: "09:00:00",
      duration_minutes: 90,
      package_name: "Gói Chân dung",
      status: "confirmed",
      notes: "{}",
    },
  ];

  db.execute = async (query, params = []) => {
    // 1. Packages lookup
    if (query.includes("FROM packages WHERE package_id = ?")) {
      const pkg = mockPackages.filter((p) => p.package_id === Number(params[0]));
      return [pkg, []];
    }
    // 2. Users lookup
    if (query.includes("FROM users WHERE user_id = ?")) {
      const user = mockUsers.filter((u) => u.user_id === Number(params[0]));
      return [user, []];
    }
    // 3. Photographer profiles lookup
    if (query.includes("FROM photographer_profiles WHERE photographer_id = ?")) {
      const prof = mockProfiles.filter((p) => p.photographer_id === Number(params[0]));
      return [prof, []];
    }
    if (query.includes("FROM photographer_profiles WHERE user_id = ?")) {
      const prof = mockProfiles
        .filter((p) => p.user_id === Number(params[0]))
        .map((p) => ({ id: p.photographer_id, photographer_id: p.photographer_id, ...p }));
      return [prof, []];
    }
    // 4. Existing bookings conflict check query
    if (query.includes("FROM bookings b") && query.includes("JOIN packages p")) {
      const photographerId = Number(params[0]);
      const date = String(params[1]);
      const active = mockBookings.filter((b) =>
        b.photographer_id === photographerId &&
        b.booking_date === date &&
        ["pending", "confirmed", "in_progress"].includes(b.status)
      );
      return [active, []];
    }
    // 5. Query single booking by id (and optionally photographer_id)
    if (query.includes("FROM bookings WHERE booking_id = ?")) {
      const bookingId = Number(params[0]);
      let found = mockBookings.filter((b) => b.booking_id === bookingId);
      if (params[1] !== undefined) {
        const photographerId = Number(params[1]);
        found = found.filter((b) => b.photographer_id === photographerId);
      }
      return [found, []];
    }
    // 6. Insert new booking
    if (query.includes("INSERT INTO bookings")) {
      const newId = mockBookings.length + 200;
      mockBookings.push({
        booking_id: newId,
        booking_code: params[0],
        user_id: params[1],
        package_id: params[2],
        photographer_id: params[3],
        booking_date: params[4],
        start_time: params[5],
        status: "pending",
        notes: params[7],
      });
      return [{ insertId: newId, affectedRows: 1 }, []];
    }
    // 7. Update booking
    if (query.includes("UPDATE bookings SET status = 'rejected'")) {
      const bookingId = Number(params[1]);
      const b = mockBookings.find((x) => x.booking_id === bookingId);
      if (b) {
        b.status = "rejected";
        b.notes = params[0];
        return [{ affectedRows: 1 }, []];
      }
      return [{ affectedRows: 0 }, []];
    }
    // 8. Notifications insert
    if (query.includes("INSERT INTO notifications")) {
      return [{ insertId: 999 }, []];
    }
    if (query.includes("SELECT COUNT(*) AS unreadCount FROM notifications")) {
      return [[{ unreadCount: 1 }], []];
    }

    return [[], []];
  };
});

after(() => {
  db.execute = originalExecute;
});

function createMockReqRes(body = {}, auth = { userId: 10, role: "client" }, params = {}, query = {}) {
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
    query,
    app: {
      get(key) {
        return key === "io" ? { to: () => ({ emit: () => {} }), emit: () => {} } : null;
      },
    },
  };
  return { req, res, getStatus: () => statusCode, getData: () => responseData };
}

test("checkBookingConflict detects overlapping time intervals on same date", async () => {
  // Existing shoot: 09:00, 90 mins duration + 30 mins buffer -> busy until 11:00
  const conflict = await bookingController.checkBookingConflict(5, "2026-11-20", "09:30", 60);
  assert.ok(conflict, "Should detect conflict when requested time starts during existing shoot");
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.bookingCode, "BK-EXISTING1");
});

test("checkBookingConflict allows non-overlapping shoot on same date after buffer", async () => {
  // Existing shoot: 09:00 - 10:30 (+ 30 mins buffer = 11:00).
  // New shoot at 11:00 should NOT conflict.
  const conflict = await bookingController.checkBookingConflict(5, "2026-11-20", "11:00", 60);
  assert.equal(conflict, null, "Should not conflict after previous shoot and buffer ends");
});

test("checkBookingConflict allows shoot on a different date", async () => {
  const conflict = await bookingController.checkBookingConflict(5, "2026-11-21", "09:00", 60);
  assert.equal(conflict, null, "Should not conflict on different date");
});

test("createBooking returns HTTP 409 Conflict when requested slot is busy", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({
    packageId: 1,
    photographerId: 5,
    bookingDate: "2026-11-20",
    startTime: "09:30:00",
    location: "Hà Nội",
    title: "Chụp ảnh chân dung",
    description: "Bộ ảnh kỷ niệm ngoài trời",
    minBudget: 1000000,
    maxBudget: 2000000,
  });

  await bookingController.createBooking(req, res);
  assert.equal(getStatus(), 409, "Must return HTTP 409 Conflict on overlap");
  const data = getData();
  assert.equal(data.success, false);
  assert.match(data.message, /đã có lịch chụp trong khung giờ này/i);
});

test("createBooking succeeds with HTTP 201 when slot is free", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({
    packageId: 1,
    photographerId: 5,
    bookingDate: "2026-11-20",
    startTime: "13:30:00",
    location: "Hà Nội",
    title: "Chụp ảnh chiều",
    description: "Bộ ảnh ngoại cảnh",
    minBudget: 1000000,
    maxBudget: 2000000,
  });

  await bookingController.createBooking(req, res);
  assert.equal(getStatus(), 201, "Must return HTTP 201 Created on available slot");
  const data = getData();
  assert.equal(data.success, true);
  assert.ok(data.data.bookingId);
});

test("rejectPhotographerBooking validates reason length and updates status to rejected", async () => {
  // 1. Reject with short reason fails 400
  const shortTest = createMockReqRes(
    { reason: "Bận" },
    { userId: 20, role: "photographer" },
    { bookingId: 101 }
  );
  // Set booking status to pending for rejection test
  mockBookings[0].status = "pending";
  await bookingController.rejectPhotographerBooking(shortTest.req, shortTest.res);
  assert.equal(shortTest.getStatus(), 400);

  // 2. Reject with valid reason succeeds
  const validTest = createMockReqRes(
    { reason: "Nhiếp ảnh gia có lịch đi công tác đột xuất vào ngày này" },
    { userId: 20, role: "photographer" },
    { bookingId: 101 }
  );
  await bookingController.rejectPhotographerBooking(validTest.req, validTest.res);
  assert.equal(validTest.getStatus(), 200);
  assert.equal(mockBookings[0].status, "rejected");
  assert.match(mockBookings[0].notes, /rejectionReason/);
});

test("getAvailableSlots returns slots with availability flags", async () => {
  // Existing booking is 09:00 - 10:30 (+ buffer = 11:00).
  mockBookings[0].status = "confirmed";
  const { req, res, getStatus, getData } = createMockReqRes(
    {},
    { userId: 10, role: "client" },
    { id: 5 },
    { date: "2026-11-20", packageId: 1 }
  );

  await bookingController.getAvailableSlots(req, res);
  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.ok(Array.isArray(data.slots));

  const slot0930 = data.slots.find((s) => s.time === "09:30");
  assert.ok(slot0930);
  assert.equal(slot0930.isAvailable, false, "Slot 09:30 should be unavailable due to conflict");

  const slot1330 = data.slots.find((s) => s.time === "13:30");
  assert.ok(slot1330);
  assert.equal(slot1330.isAvailable, true, "Slot 13:30 should be available");
});
