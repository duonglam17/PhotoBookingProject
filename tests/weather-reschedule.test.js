const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const weatherService = require("../services/weatherService");
const weatherController = require("../controllers/weatherController");
const weatherScanner = require("../services/weatherScanner");

const originalExecute = db.execute;

let mockBookings;
let mockPackages;
let mockProfiles;
let mockUnavailable;
let mockRescheduleRequests;
let mockNotifications;
let emittedEvents;

function futureIso(daysAhead) {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysAhead);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildMockForecast(rainyDateIso, sunnyDateIso) {
  const hours = [];
  const temps = [];
  const rainProbs = [];
  const precip = [];
  const codes = [];
  const winds = [];
  const clouds = [];
  const dailyDates = [];
  const dailyCodes = [];
  const dailyMaxT = [];
  const dailyMinT = [];
  const dailyMaxRain = [];
  const dailySunrise = [];
  const dailySunset = [];

  for (let d = 0; d <= 14; d += 1) {
    const dateIso = futureIso(d);
    const isRainy = dateIso === rainyDateIso;
    dailyDates.push(dateIso);
    dailyCodes.push(isRainy ? 95 : 0);
    dailyMaxT.push(isRainy ? 25 : 29);
    dailyMinT.push(21);
    dailyMaxRain.push(isRainy ? 90 : 5);
    dailySunrise.push(`${dateIso}T05:45`);
    dailySunset.push(`${dateIso}T17:45`);

    for (let h = 0; h < 24; h += 1) {
      const hh = String(h).padStart(2, "0");
      hours.push(`${dateIso}T${hh}:00`);
      temps.push(isRainy ? 23 : (h >= 11 && h <= 14 ? 30 : 25));
      rainProbs.push(isRainy ? 88 : (dateIso === sunnyDateIso ? 5 : 12));
      precip.push(isRainy ? 12.4 : 0);
      codes.push(isRainy ? 95 : 0);
      winds.push(isRainy ? 28 : 9);
      clouds.push(isRainy ? 90 : 15);
    }
  }

  return {
    hourly: {
      time: hours,
      temperature_2m: temps,
      precipitation_probability: rainProbs,
      precipitation: precip,
      weather_code: codes,
      wind_speed_10m: winds,
      cloud_cover: clouds,
    },
    daily: {
      time: dailyDates,
      weather_code: dailyCodes,
      temperature_2m_max: dailyMaxT,
      temperature_2m_min: dailyMinT,
      precipitation_probability_max: dailyMaxRain,
      sunrise: dailySunrise,
      sunset: dailySunset,
    },
  };
}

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

function createReq(overrides = {}) {
  return {
    params: {},
    query: {},
    body: {},
    auth: { userId: 10, role: "client" },
    app: {
      get(key) {
        if (key === "io") {
          return {
            to(room) {
              return {
                emit(event, payload) {
                  emittedEvents.push({ room, event, payload });
                },
              };
            },
          };
        }
        return null;
      },
    },
    ...overrides,
  };
}

beforeEach(() => {
  emittedEvents = [];
  mockNotifications = [];
  mockRescheduleRequests = [];

  const targetRainDate = futureIso(2);
  const sunnyNextDate = futureIso(3);

  mockPackages = [
    { package_id: 1, package_name: "Gói Ngoại Cảnh", duration_minutes: 90 },
  ];
  mockProfiles = [
    { photographer_id: 5, user_id: 20, full_name: "Thợ Ảnh Hải", email: "hai@test.com" },
  ];
  mockBookings = [
    {
      bookingId: 101,
      booking_id: 101,
      bookingCode: "BK-RAIN01",
      booking_code: "BK-RAIN01",
      clientId: 10,
      user_id: 10,
      photographerId: 5,
      photographer_id: 5,
      packageId: 1,
      package_id: 1,
      bookingDate: targetRainDate,
      booking_date: targetRainDate,
      startTime: "09:00:00",
      start_time: "09:00:00",
      location: "Hồ Tây, Hà Nội",
      notes: JSON.stringify({ title: "Chụp ngoại cảnh Hồ Tây", description: "Concept nắng thu" }),
      status: "confirmed",
      packageName: "Gói Ngoại Cảnh",
      package_name: "Gói Ngoại Cảnh",
      durationMinutes: 90,
      duration_minutes: 90,
      clientName: "Nguyễn Thị Lan",
      clientEmail: "lan@test.com",
      photographerUserId: 20,
      photographerName: "Thợ Ảnh Hải",
      photographerEmail: "hai@test.com",
    },
    {
      bookingId: 102,
      booking_id: 102,
      bookingCode: "BK-BUSY02",
      booking_code: "BK-BUSY02",
      user_id: 11,
      photographer_id: 5,
      package_id: 1,
      booking_date: sunnyNextDate,
      start_time: "08:00:00",
      duration_minutes: 90,
      package_name: "Gói Ngoại Cảnh",
      status: "confirmed",
      notes: "{}",
    },
  ];
  mockUnavailable = [
    { slot_id: 1, photographer_id: 5, slot_date: sunnyNextDate, start_time: "09:30:00", end_time: "12:00:00", is_all_day: 0, reason: "Bận việc riêng" },
  ];

  const mockForecast = buildMockForecast(targetRainDate, sunnyNextDate);
  weatherService.setCustomWeatherProvider(async () => mockForecast);

  db.execute = async (query, params = []) => {
    const q = query.replace(/\s+/g, " ").trim();

    if (q.includes("FROM bookings b INNER JOIN packages pkg ON pkg.package_id = b.package_id") && q.includes("WHERE b.booking_id = ?")) {
      const bid = Number(params[0]);
      return [mockBookings.filter((b) => b.booking_id === bid), []];
    }

    if (q.includes("FROM bookings b INNER JOIN packages pkg ON pkg.package_id = b.package_id") && q.includes("BETWEEN CURDATE() AND DATE_ADD")) {
      const rDate = futureIso(2);
      return [mockBookings.filter((b) => b.booking_id === 101 && b.booking_date === rDate), []];
    }

    if (q.includes("FROM photographer_unavailable_slots WHERE photographer_id = ? AND slot_date = ?")) {
      const pid = Number(params[0]);
      const d = String(params[1]);
      return [mockUnavailable.filter((u) => u.photographer_id === pid && u.slot_date === d), []];
    }

    if (q.includes("FROM bookings b JOIN packages p ON p.package_id = b.package_id WHERE b.photographer_id = ?")) {
      const pid = Number(params[0]);
      const d = String(params[1]);
      const exId = params[2] ? Number(params[2]) : null;
      return [
        mockBookings.filter(
          (b) => b.photographer_id === pid && b.booking_date === d && (!exId || b.booking_id !== exId) && ["pending", "confirmed", "in_progress"].includes(b.status),
        ),
        [],
      ];
    }

    if (q.includes("FROM packages WHERE package_id = ?")) {
      return [mockPackages.filter((p) => p.package_id === Number(params[0])), []];
    }

    if (q.includes("FROM booking_reschedule_requests r INNER JOIN users u") && q.includes("WHERE r.booking_id = ?")) {
      const bid = Number(params[0]);
      return [
        mockRescheduleRequests
          .filter((r) => r.bookingId === bid)
          .sort((a, b) => b.rescheduleId - a.rescheduleId),
        [],
      ];
    }

    if (q.includes("FROM booking_reschedule_requests WHERE reschedule_id = ? AND booking_id = ?")) {
      const [rid, bid] = params;
      return [mockRescheduleRequests.filter((r) => r.rescheduleId === Number(rid) && r.bookingId === Number(bid)), []];
    }

    if (q.startsWith("UPDATE booking_reschedule_requests SET status = 'cancelled'")) {
      const bid = Number(params[0]);
      mockRescheduleRequests.forEach((r) => {
        if (r.bookingId === bid && r.status === "pending") r.status = "cancelled";
      });
      return [{ affectedRows: 1 }, []];
    }

    if (q.startsWith("INSERT INTO booking_reschedule_requests")) {
      const [bid, uid, role, oldD, oldT, propD, propT, reason, score] = params;
      const nextId = mockRescheduleRequests.length + 1;
      mockRescheduleRequests.push({
        rescheduleId: nextId,
        bookingId: Number(bid),
        requestedByUserId: Number(uid),
        requestedByRole: role,
        requesterName: Number(uid) === 20 ? "Thợ Ảnh Hải" : "Nguyễn Thị Lan",
        oldDate: oldD,
        oldTime: oldT,
        proposedDate: propD,
        proposedTime: propT,
        weatherReason: reason,
        suitabilityScore: score,
        status: "pending",
        createdAt: new Date().toISOString(),
      });
      return [{ insertId: nextId }, []];
    }

    if (q.startsWith("UPDATE bookings SET booking_date = ?, start_time = ? WHERE booking_id = ?")) {
      const [nd, nt, bid] = params;
      const b = mockBookings.find((x) => x.booking_id === Number(bid));
      if (b) {
        b.bookingDate = nd;
        b.booking_date = nd;
        b.startTime = nt;
        b.start_time = nt;
      }
      return [{ affectedRows: 1 }, []];
    }

    if (q.startsWith("UPDATE booking_reschedule_requests SET status =")) {
      const rid = Number(params[params.length - 1]);
      const r = mockRescheduleRequests.find((x) => x.rescheduleId === rid);
      if (r) r.status = q.includes("'accepted'") ? "accepted" : "declined";
      return [{ affectedRows: 1 }, []];
    }

    if (q.includes("FROM notifications WHERE user_id = ? AND reference_id = ? AND title LIKE")) {
      const [uid, bid] = params;
      return [mockNotifications.filter((n) => n.userId === Number(uid) && n.referenceId === Number(bid) && n.title.includes("Cảnh báo thời tiết")), []];
    }

    if (q.startsWith("INSERT INTO notifications")) {
      const [uid, title, message, type, refId] = params;
      mockNotifications.push({ userId: Number(uid), title, message, type, referenceId: refId });
      return [{ insertId: mockNotifications.length }, []];
    }

    if (q.includes("COUNT(*) AS unreadCount FROM notifications")) {
      return [[{ unreadCount: 1 }], []];
    }

    return [[], []];
  };
});

after(() => {
  db.execute = originalExecute;
  weatherService.setCustomWeatherProvider(null);
});

test("weatherService resolves Vietnam locations and distinguishes outdoor vs indoor shoots", async () => {
  const hn = await weatherService.resolveLocationCoordinates("Hồ Tây, Hà Nội");
  assert.equal(hn.name, "Hà Nội");
  assert.equal(hn.matchedBy, "dictionary");

  const dl = await weatherService.resolveLocationCoordinates("Đồi chè Cầu Đất, Đà Lạt");
  assert.equal(dl.name, "Đà Lạt");

  const outdoor = weatherService.detectOutdoorShoot({ location: "Phố cổ Hội An" });
  assert.equal(outdoor.isOutdoor, true);

  const indoor = weatherService.detectOutdoorShoot({ location: "Studio kín Quận 1", packageName: "Trong nhà" });
  assert.equal(indoor.isOutdoor, false);
});

test("getBookingWeatherAndReschedule flags >=70% rain risk, avoids busy/blocked slots, and ranks Golden Hour highest", async () => {
  const res = createRes();
  await weatherController.getBookingWeatherAndReschedule(
    createReq({ params: { bookingId: "101" }, auth: { userId: 20, role: "photographer" } }),
    res,
  );
  assert.equal(res.statusCode, 200);
  const data = res.body.data;

  // Original slot has 88% rain -> high risk & shouldReschedule = true
  assert.equal(data.currentAssessment.riskLevel, "high");
  assert.equal(data.currentAssessment.shouldReschedule, true);
  assert.equal(data.currentAssessment.weather.rainProbability, 88);

  // Must have avoided conflicts (BK-BUSY02 at 08:00 & unavailable 09:30-12:00 on day +3)
  assert.ok(data.algorithmStats.skippedConflicts >= 2);
  assert.ok(data.algorithmStats.skippedBadWeather >= 1);
  assert.ok(data.suggestions.length >= 3);

  const sunnyDate = futureIso(3);
  assert.ok(!data.suggestions.some((s) => s.date === sunnyDate && (s.time === "08:00" || s.time === "09:30" || s.time === "11:00")));

  // Top suggestions on sunny days should include Golden Hour (16:30)
  assert.ok(data.suggestions.some((s) => s.isGoldenHour === true && s.time === "16:30"));

  // Unauthorized third party is rejected with HTTP 403
  const resForbidden = createRes();
  await weatherController.getBookingWeatherAndReschedule(
    createReq({ params: { bookingId: "101" }, auth: { userId: 99, role: "client" } }),
    resForbidden,
  );
  assert.equal(resForbidden.statusCode, 403);
});

test("proposeBookingReschedule & respondBookingReschedule enforce conflicts, permissions, and update booking on acceptance", async () => {
  const sunnyDate = futureIso(3);

  // 1. Proposing a conflicting/blocked slot (09:30 blocked) fails with HTTP 409
  const resConflict = createRes();
  await weatherController.proposeBookingReschedule(
    createReq({
      params: { bookingId: "101" },
      auth: { userId: 20, role: "photographer" },
      body: { proposedDate: sunnyDate, proposedTime: "09:30", reason: "Đổi lịch" },
    }),
    resConflict,
  );
  assert.equal(resConflict.statusCode, 409);

  // 2. Photographer proposes free sunny Golden Hour slot (16:30) -> HTTP 201 + notification to client
  const resPropose = createRes();
  await weatherController.proposeBookingReschedule(
    createReq({
      params: { bookingId: "101" },
      auth: { userId: 20, role: "photographer" },
      body: { proposedDate: sunnyDate, proposedTime: "16:30", reason: "Tránh mưa sang giờ vàng nắng đẹp" },
    }),
    resPropose,
  );
  assert.equal(resPropose.statusCode, 201);
  const rescheduleId = resPropose.body.data.rescheduleId;
  assert.ok(mockNotifications.some((n) => n.userId === 10 && n.title.includes("Đề xuất dời lịch")));
  assert.ok(emittedEvents.some((e) => e.event === "reschedule_updated" && e.payload.action === "proposed"));

  // 3. Proposer cannot self-accept -> HTTP 403
  const resSelfAccept = createRes();
  await weatherController.respondBookingReschedule(
    createReq({
      params: { bookingId: "101", rescheduleId: String(rescheduleId) },
      auth: { userId: 20, role: "photographer" },
      body: { action: "accept" },
    }),
    resSelfAccept,
  );
  assert.equal(resSelfAccept.statusCode, 403);

  // 4. Client accepts -> updates bookings table, notifies photographer & emits Socket.IO
  const resAccept = createRes();
  await weatherController.respondBookingReschedule(
    createReq({
      params: { bookingId: "101", rescheduleId: String(rescheduleId) },
      auth: { userId: 10, role: "client" },
      body: { action: "accept" },
    }),
    resAccept,
  );
  assert.equal(resAccept.statusCode, 200);
  assert.equal(resAccept.body.data.bookingDate, sunnyDate);
  assert.equal(resAccept.body.data.startTime, "16:30");
  assert.equal(mockBookings[0].booking_date, sunnyDate);
  assert.equal(mockBookings[0].start_time, "16:30:00");
  assert.ok(mockNotifications.some((n) => n.userId === 20 && n.title.includes("đã được chấp nhận")));
});

test("getWeatherPreview supports demoRain simulation and scanUpcomingWeatherRisks deduplicates same-day alerts", async () => {
  const resPreview = createRes();
  await weatherController.getWeatherPreview(
    createReq({
      query: {
        date: futureIso(4),
        time: "15:00",
        location: "Đà Lạt",
        packageId: "1",
        demoRain: "1",
      },
    }),
    resPreview,
  );
  assert.equal(resPreview.statusCode, 200);
  assert.equal(resPreview.body.data.weather.source, "demo_simulation");
  assert.equal(resPreview.body.data.riskLevel, "high");
  assert.ok(Array.isArray(resPreview.body.data.quickSuggestions));

  // Proactive scanner sends 1 alert to photographer + 1 alert to client on first run
  const scan1 = await weatherScanner.scanUpcomingWeatherRisks(null);
  assert.equal(scan1.scanned, 1);
  assert.equal(scan1.alertsSent, 2);

  // Second run same day deduplicates -> 0 new alerts sent
  const scan2 = await weatherScanner.scanUpcomingWeatherRisks(null);
  assert.equal(scan2.alertsSent, 0);
});
