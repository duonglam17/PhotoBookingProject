const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const moodboardService = require("../services/moodboardService");
const moodboardController = require("../controllers/moodboardController");

const originalExecute = db.execute;

let mockBookings;
let mockMoodboards;
let mockShotItems;
let mockUsers;
let mockProfiles;
let mockPackages;

function createRes() {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    setHeader(key, val) {
      headers[key] = val;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send(data) {
      this.body = data;
      return this;
    },
  };
}

function createReq(overrides = {}) {
  return {
    params: {},
    query: {},
    body: {},
    headers: {},
    auth: undefined,
    protocol: "http",
    get(headerName) {
      if (headerName === "host") return "localhost:5000";
      return "";
    },
    ...overrides,
  };
}

beforeEach(() => {
  mockUsers = [
    { user_id: 10, full_name: "Nguyễn Thị Hà Linh", role: "client" },
    { user_id: 20, full_name: "Phan Văn Hải", role: "photographer" },
    { user_id: 99, full_name: "Người Lạ", role: "client" },
  ];

  mockProfiles = [
    { photographer_id: 6, user_id: 20 },
  ];

  mockPackages = [
    { package_id: 1, package_name: "Gói Ảnh Cưới VIP", price: 5000000 },
  ];

  mockBookings = [
    {
      booking_id: 201,
      booking_code: "BK-WED01",
      user_id: 10,
      photographer_id: 6,
      package_id: 1,
      status: "confirmed",
    },
  ];

  mockMoodboards = [];
  mockShotItems = [];

  db.execute = async (sql, params = []) => {
    const s = String(sql).trim();

    // 1. SELECT bookings join packages & profiles
    if (s.includes("FROM bookings b") && s.includes("WHERE b.booking_id = ?")) {
      const bId = Number(params[0]);
      const b = mockBookings.find((x) => x.booking_id === bId);
      if (!b) return [[]];
      const pkg = mockPackages.find((x) => x.package_id === b.package_id) || {};
      const pp = mockProfiles.find((x) => x.photographer_id === b.photographer_id) || {};
      return [[{
        booking_id: b.booking_id,
        booking_code: b.booking_code,
        client_user_id: b.user_id,
        photographer_id: b.photographer_id,
        booking_notes: b.notes || "",
        booking_status: b.status,
        package_name: pkg.package_name,
        photographer_user_id: pp.user_id,
      }]];
    }

    // 1b. SELECT client_gallery_photos
    if (s.includes("FROM client_gallery_photos")) {
      return [[]];
    }

    // 2. SELECT booking_moodboards WHERE booking_id = ?
    if (s.includes("FROM booking_moodboards") && s.includes("WHERE booking_id = ?")) {
      const bId = Number(params[0]);
      const row = mockMoodboards.find((m) => m.booking_id === bId);
      return [row ? [{ ...row }] : []];
    }

    // 3. INSERT INTO booking_moodboards
    if (s.includes("INSERT INTO booking_moodboards")) {
      const newId = mockMoodboards.length + 1;
      const [booking_id, concept_key, concept_title, category, color_palette, outfit_tips, notes, pinned_photos] = params;
      const newRow = {
        moodboard_id: newId,
        booking_id: Number(booking_id),
        concept_key,
        concept_title,
        category,
        color_palette,
        outfit_tips,
        notes,
        pinned_photos,
        created_at: new Date(),
        updated_at: new Date(),
      };
      mockMoodboards.push(newRow);
      return [{ insertId: newId }];
    }

    // 4. SELECT booking_moodboards WHERE moodboard_id = ?
    if (s.includes("FROM booking_moodboards") && s.includes("WHERE moodboard_id = ?")) {
      const mId = Number(params[0]);
      const row = mockMoodboards.find((m) => m.moodboard_id === mId);
      return [row ? [{ ...row }] : []];
    }

    // 5. SELECT booking_shot_items WHERE booking_id = ?
    if (s.includes("FROM booking_shot_items") && s.includes("WHERE booking_id = ?")) {
      const bId = Number(params[0]);
      const rows = mockShotItems.filter((x) => x.booking_id === bId);
      return [rows.map((x) => ({
        shotId: x.shot_id,
        bookingId: x.booking_id,
        title: x.title,
        category: x.category,
        lensTip: x.lens_tip,
        poseTip: x.pose_tip,
        referencePhotoUrl: x.reference_photo_url,
        isCompleted: Boolean(x.is_completed),
        completedAt: x.completed_at,
        sortOrder: x.sort_order,
        createdBy: x.created_by,
      }))];
    }

    // 6. INSERT INTO booking_shot_items
    if (s.includes("INSERT INTO booking_shot_items")) {
      const newId = mockShotItems.length + 1;
      const [booking_id, title, category, lens_tip, pose_tip, reference_photo_url, is_completed, sort_order, created_by] = params;
      const newItem = {
        shot_id: newId,
        booking_id: Number(booking_id),
        title,
        category,
        lens_tip,
        pose_tip,
        reference_photo_url,
        is_completed: Number(is_completed) || 0,
        completed_at: null,
        sort_order: Number(sort_order) || 0,
        created_by: created_by || "system",
      };
      mockShotItems.push(newItem);
      return [{ insertId: newId }];
    }

    // 7. UPDATE booking_moodboards
    if (s.startsWith("UPDATE booking_moodboards")) {
      const bId = Number(params[params.length - 1]);
      const row = mockMoodboards.find((m) => m.booking_id === bId);
      if (row) {
        if (s.includes("pinned_photos = ?")) {
          row.pinned_photos = params[0];
        } else if (s.includes("concept_key = ?")) {
          row.concept_key = params[0];
          row.concept_title = params[1];
          row.category = params[2];
          row.color_palette = params[3];
          row.outfit_tips = params[4];
        }
      }
      return [{ affectedRows: 1 }];
    }

    // 8. SELECT booking_shot_items WHERE shot_id = ?
    if (s.includes("FROM booking_shot_items WHERE shot_id = ?")) {
      const sId = Number(params[0]);
      const row = mockShotItems.find((x) => x.shot_id === sId);
      return [row ? [{ ...row }] : []];
    }

    // 9. UPDATE booking_shot_items (toggle)
    if (s.startsWith("UPDATE booking_shot_items")) {
      const sId = Number(params[params.length - 1]);
      const row = mockShotItems.find((x) => x.shot_id === sId);
      if (row) {
        row.is_completed = params[0];
        row.completed_at = params[1];
      }
      return [{ affectedRows: 1 }];
    }

    // 10. SELECT COUNT(*) AS total FROM booking_shot_items
    if (s.includes("COUNT(*) AS total") && s.includes("FROM booking_shot_items")) {
      const bId = Number(params[0]);
      const items = mockShotItems.filter((x) => x.booking_id === bId);
      const total = items.length;
      const completed = items.filter((x) => x.is_completed).length;
      return [[{ total, completed }]];
    }

    // 11. DELETE FROM booking_shot_items
    if (s.startsWith("DELETE FROM booking_shot_items")) {
      const sId = Number(params[0]);
      const idx = mockShotItems.findIndex((x) => x.shot_id === sId);
      if (idx !== -1) mockShotItems.splice(idx, 1);
      return [{ affectedRows: 1 }];
    }

    return [[]];
  };
});

after(() => {
  db.execute = originalExecute;
});

test("moodboardService returns Pinterest concepts by category", () => {
  const all = moodboardService.getAllConcepts();
  assert.ok(all.length >= 4);

  const weddingOnly = moodboardService.getAllConcepts("wedding");
  assert.ok(weddingOnly.length >= 2);
  assert.ok(weddingOnly.every((c) => c.category === "wedding"));

  const gradOnly = moodboardService.getAllConcepts("graduation");
  assert.ok(gradOnly.length >= 2);
  assert.ok(gradOnly.every((c) => c.category === "graduation"));

  const single = moodboardService.getConceptByKey("grad_cap_gown");
  assert.ok(single);
  assert.equal(single.category, "graduation");
  assert.ok(single.recommendedShots.length > 0);
  assert.ok(single.colorPalette.length > 0);
});

test("getConcepts returns full concept catalog via API", async () => {
  const req = createReq({ query: { category: "all" } });
  const res = createRes();

  await moodboardController.getConcepts(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.data.length >= 4);
});

test("getBookingMoodboard rejects unauthorized third-party user with HTTP 403", async () => {
  const req = createReq({
    params: { bookingId: "201" },
    auth: { userId: 99, role: "client" },
  });
  const res = createRes();

  await moodboardController.getBookingMoodboard(req, res);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});

test("getBookingMoodboard auto-initializes moodboard and recommended shot list", async () => {
  const req = createReq({
    params: { bookingId: "201" },
    auth: { userId: 10, role: "client" },
  });
  const res = createRes();

  await moodboardController.getBookingMoodboard(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.bookingId, 201);
  assert.equal(res.body.data.conceptKey, "wedding_korean_minimal"); // Auto-matched from "Gói Ảnh Cưới"
  assert.ok(res.body.data.shots.length > 0);
  assert.equal(res.body.data.stats.progressPercent, 0);
});

test("applyConceptToBooking switches concept and updates recommended shots", async () => {
  const req = createReq({
    params: { bookingId: "201" },
    body: { conceptKey: "wedding_sunset_boho" },
    auth: { userId: 20, role: "photographer" },
  });
  const res = createRes();

  await moodboardController.applyConceptToBooking(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.conceptKey, "wedding_sunset_boho");
});

test("pinInspirationPhoto and deletePinnedPhoto manage Pinterest photos", async () => {
  // Pin photo
  const reqPin = createReq({
    params: { bookingId: "201" },
    body: { photoUrl: "https://example.com/pinterest-pin-1.jpg", caption: "Góc chụp ngược sáng tuyệt đẹp" },
    auth: { userId: 10, role: "client" },
  });
  const resPin = createRes();

  await moodboardController.pinInspirationPhoto(reqPin, resPin);
  assert.equal(resPin.statusCode, 200);
  assert.equal(resPin.body.success, true);
  assert.ok(resPin.body.data.pinnedPhotos.length > 0);

  // Delete photo at index 0
  const reqDel = createReq({
    params: { bookingId: "201", index: "0" },
    auth: { userId: 10, role: "client" },
  });
  const resDel = createRes();

  await moodboardController.deletePinnedPhoto(reqDel, resDel);
  assert.equal(resDel.statusCode, 200);
  assert.equal(resDel.body.success, true);
});

test("addShotItem and toggleShotItem manage live on-site shoot checklist", async () => {
  // Add custom shot
  const reqAdd = createReq({
    params: { bookingId: "201" },
    body: {
      title: "Chụp cận nụ cười với pháo sáng hoàng hôn",
      category: "Khoảnh khắc đặc biệt",
      lensTip: "85mm f/1.8",
      poseTip: "Cầm pháo sáng quay vòng tròn",
    },
    auth: { userId: 10, role: "client" },
  });
  const resAdd = createRes();

  await moodboardController.addShotItem(reqAdd, resAdd);
  assert.equal(resAdd.statusCode, 200);
  assert.equal(resAdd.body.success, true);
  const shotId = resAdd.body.data.shotId;

  // Toggle shot item completed (1st click)
  const reqToggle1 = createReq({
    params: { shotId: String(shotId) },
    auth: { userId: 20, role: "photographer" },
  });
  const resToggle1 = createRes();

  await moodboardController.toggleShotItem(reqToggle1, resToggle1);
  assert.equal(resToggle1.statusCode, 200);
  assert.equal(resToggle1.body.data.isCompleted, true);

  // Toggle shot item uncompleted (2nd click)
  const resToggle2 = createRes();
  await moodboardController.toggleShotItem(reqToggle1, resToggle2);
  assert.equal(resToggle2.statusCode, 200);
  assert.equal(resToggle2.body.data.isCompleted, false);

  // Delete shot item
  const resDelete = createRes();
  await moodboardController.deleteShotItem(reqToggle1, resDelete);
  assert.equal(resDelete.statusCode, 200);
  assert.equal(resDelete.body.success, true);
});

test("moodboardService.matchPinterestInspirationByKeyword matches 'Góc chụp ngang người' to valid Pinterest photo", () => {
  const matched = moodboardService.matchPinterestInspirationByKeyword("Góc chụp ngang người");
  assert.ok(matched);
  assert.ok(matched.photoUrl.startsWith("http"));
  assert.ok(matched.title.includes("ngang người") || matched.title.includes("Bán thân"));
  assert.ok(matched.lensTip);
  assert.ok(matched.poseTip);
});

test("moodboardService.extractInspirationsFromNotes parses notes and extracts matching Pinterest shots", () => {
  const notes = JSON.stringify({
    title: "Chụp ảnh cưới Hàn Quốc",
    description: "Em muốn chụp góc ngang người và ngược sáng hoàng hôn",
    note: "Có chụp với bó hoa cưới",
  });
  const galleryNotes = [{ edit_note: "Góc cận mặt nụ cười", caption: "" }];

  const extracted = moodboardService.extractInspirationsFromNotes(notes, galleryNotes);
  assert.ok(extracted.length >= 2);
  assert.ok(extracted.some((s) => s.referencePhotoUrl && s.referencePhotoUrl.startsWith("http")));
});

test("pinInspirationPhoto with keyword input automatically resolves to Pinterest photo and adds to shot list", async () => {
  // First initialize moodboard
  const reqInit = createReq({
    params: { bookingId: "201" },
    auth: { userId: 10, role: "client" },
  });
  const resInit = createRes();
  await moodboardController.getBookingMoodboard(reqInit, resInit);

  // Pin using keyword "Góc chụp ngang người" instead of an http URL
  const reqPin = createReq({
    params: { bookingId: "201" },
    body: { photoUrl: "Góc chụp ngang người", caption: "Góc chụp ngang người" },
    auth: { userId: 10, role: "client" },
  });
  const resPin = createRes();
  await moodboardController.pinInspirationPhoto(reqPin, resPin);

  assert.equal(resPin.statusCode, 200);
  assert.equal(resPin.body.success, true);
  // Pinned photo URL must be converted to real http URL
  assert.ok(resPin.body.data.pinnedPhotos[0].url.startsWith("http"));
  // And insertedShot must be populated in Live Shot-List
  assert.ok(resPin.body.data.insertedShot);
  assert.ok(resPin.body.data.insertedShot.referencePhotoUrl.startsWith("http"));
});

test("matchKeyword endpoint returns matching Pinterest inspiration by keyword query", async () => {
  const req = createReq({
    query: { q: "ngược sáng hoàng hôn" },
  });
  const res = createRes();

  await moodboardController.matchKeyword(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.data.photoUrl.startsWith("http"));
  assert.ok(res.body.data.title.includes("ngược sáng") || res.body.data.title.includes("hoàng hôn"));
});

test("moodboardService.extractPinterestImage extracts real HD image from Pinterest pin link or falls back cleanly", async () => {
  const testUrl = "https://www.pinterest.com/pin/1041105638873383220/";
  const result = await moodboardService.extractPinterestImage(testUrl);
  assert.ok(result);
  assert.ok(result.photoUrl.startsWith("http"));
  assert.ok(result.title);
  assert.ok(result.lensTip);
});

test("pinInspirationPhoto with Pinterest pin URL resolves to real Pinterest HD photo", async () => {
  const reqPin = createReq({
    params: { bookingId: "201" },
    body: { photoUrl: "https://www.pinterest.com/pin/1041105638873383220/" },
    auth: { userId: 10, role: "client" },
  });
  const resPin = createRes();
  await moodboardController.pinInspirationPhoto(reqPin, resPin);

  assert.equal(resPin.statusCode, 200);
  assert.equal(resPin.body.success, true);
  const pinnedUrl = resPin.body.data.pinnedPhotos[0].url;
  // Pinned photo URL must be an image URL (e.g. i.pinimg.com or images.unsplash.com), NOT the webpage URL!
  assert.ok(pinnedUrl.startsWith("http"));
  assert.ok(!pinnedUrl.endsWith("/pin/1041105638873383220/"));
});
