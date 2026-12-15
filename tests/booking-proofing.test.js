const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const proofingController = require("../controllers/proofingController");

const originalExecute = db.execute;

let mockBookings;
let mockSessions;
let mockProofPhotos;
let emittedEvents;
let notificationsCreated;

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
    params: { bookingId: "101" },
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
  notificationsCreated = [];
  mockBookings = [
    {
      bookingId: 101,
      bookingCode: "BK-PROOF01",
      clientId: 10,
      photographerId: 5,
      status: "confirmed",
      bookingDate: "2026-12-10",
      packageName: "Gói Chân dung",
      maxEditedPhotos: 2,
      clientName: "Khách Test",
      clientEmail: "",
      photographerUserId: 20,
      photographerName: "Thợ Ảnh Pro",
      photographerEmail: "",
    },
    {
      bookingId: 102,
      bookingCode: "BK-CANCEL02",
      clientId: 10,
      photographerId: 5,
      status: "cancelled",
      bookingDate: "2026-12-12",
      packageName: "Gói Cặp đôi",
      maxEditedPhotos: 5,
      clientName: "Khách Test",
      clientEmail: "",
      photographerUserId: 20,
      photographerName: "Thợ Ảnh Pro",
      photographerEmail: "",
    },
  ];
  mockSessions = [
    {
      bookingId: 101,
      status: "open",
      maxSelect: 2,
      submittedAt: null,
      clientSummaryNote: null,
    },
  ];
  mockProofPhotos = [
    {
      proof_id: 1,
      booking_id: 101,
      photo_url: "/images/uploads/demo-1.jpg",
      photo_label: "IMG_001.jpg",
      is_selected: 0,
      client_note: null,
      selected_at: null,
      created_at: new Date().toISOString(),
    },
    {
      proof_id: 2,
      booking_id: 101,
      photo_url: "/images/uploads/demo-2.jpg",
      photo_label: "IMG_002.jpg",
      is_selected: 0,
      client_note: null,
      selected_at: null,
      created_at: new Date().toISOString(),
    },
    {
      proof_id: 3,
      booking_id: 101,
      photo_url: "/images/uploads/demo-3.jpg",
      photo_label: "IMG_003.jpg",
      is_selected: 0,
      client_note: null,
      selected_at: null,
      created_at: new Date().toISOString(),
    },
  ];

  db.execute = async (query, params = []) => {
    const q = query.replace(/\s+/g, " ").trim();

    if (q.includes("FROM bookings b") && q.includes("WHERE b.booking_id = ?")) {
      const bId = Number(params[0]);
      return [mockBookings.filter((b) => b.bookingId === bId), []];
    }

    if (q.includes("FROM booking_proofing_sessions WHERE booking_id = ?")) {
      const bId = Number(params[0]);
      const found = mockSessions
        .filter((s) => s.bookingId === bId)
        .map((s) => ({ ...s, max_select: s.maxSelect }));
      return [found, []];
    }

    if (q.includes("COUNT(*) AS selectedCount FROM booking_proof_photos")) {
      const bId = Number(params[0]);
      const count = mockProofPhotos.filter((p) => p.booking_id === bId && p.is_selected === 1).length;
      return [[{ selectedCount: count }], []];
    }

    if (q.includes("SELECT proof_id, photo_label FROM booking_proof_photos WHERE booking_id = ? AND is_selected = 1")) {
      const bId = Number(params[0]);
      return [mockProofPhotos.filter((p) => p.booking_id === bId && p.is_selected === 1), []];
    }

    if (q.includes("FROM booking_proof_photos WHERE proof_id = ? AND booking_id = ?") && q.startsWith("SELECT")) {
      const pId = Number(params[0]);
      const bId = Number(params[1]);
      return [mockProofPhotos.filter((p) => p.proof_id === pId && p.booking_id === bId), []];
    }

    if (q.includes("FROM booking_proof_photos WHERE booking_id = ?")) {
      const bId = Number(params[0]);
      return [mockProofPhotos.filter((p) => p.booking_id === bId), []];
    }

    if (q.startsWith("INSERT INTO booking_proofing_sessions")) {
      const bId = Number(params[0]);
      let session = mockSessions.find((s) => s.bookingId === bId);
      if (q.includes("'submitted'")) {
        if (!session) {
          session = { bookingId: bId, status: "submitted", maxSelect: Number(params[1]) || 0, submittedAt: new Date().toISOString(), clientSummaryNote: params[2] || "" };
          mockSessions.push(session);
        } else {
          session.status = "submitted";
          session.submittedAt = new Date().toISOString();
          if (params[2]) session.clientSummaryNote = params[2];
        }
      } else {
        if (!session) {
          session = { bookingId: bId, status: "open", maxSelect: Number(params[1]) || 0, submittedAt: null, clientSummaryNote: "" };
          mockSessions.push(session);
        } else if (q.includes("VALUES(max_select)") && !q.includes("NULLIF")) {
          session.maxSelect = Number(params[1]);
        } else if (Number(params[1]) > 0) {
          session.maxSelect = Number(params[1]);
        }
      }
      return [{ affectedRows: 1 }, []];
    }

    if (q.startsWith("UPDATE booking_proofing_sessions SET status = 'open'")) {
      const bId = Number(params[0]);
      const session = mockSessions.find((s) => s.bookingId === bId);
      if (session) {
        session.status = "open";
        session.submittedAt = null;
      }
      return [{ affectedRows: 1 }, []];
    }

    if (q.startsWith("INSERT INTO booking_proof_photos")) {
      const nextId = mockProofPhotos.length ? Math.max(...mockProofPhotos.map((p) => p.proof_id)) + 1 : 1;
      mockProofPhotos.push({
        proof_id: nextId,
        booking_id: Number(params[0]),
        photo_url: params[1],
        photo_label: params[2],
        is_selected: 0,
        client_note: null,
        selected_at: null,
        created_at: new Date().toISOString(),
      });
      return [{ insertId: nextId }, []];
    }

    if (q.startsWith("UPDATE booking_proof_photos SET is_selected = ?, client_note = ?, selected_at = ?")) {
      const [isSel, note, selAt, pId, bId] = params;
      const photo = mockProofPhotos.find((p) => p.proof_id === Number(pId) && p.booking_id === Number(bId));
      if (photo) {
        photo.is_selected = Number(isSel);
        photo.client_note = note;
        photo.selected_at = selAt;
      }
      return [{ affectedRows: 1 }, []];
    }

    if (q.startsWith("UPDATE booking_proof_photos SET is_selected = ?, client_note = ?")) {
      const [isSel, note, pId, bId] = params;
      const photo = mockProofPhotos.find((p) => p.proof_id === Number(pId) && p.booking_id === Number(bId));
      if (photo) {
        photo.is_selected = Number(isSel);
        photo.client_note = note;
      }
      return [{ affectedRows: 1 }, []];
    }

    if (q.startsWith("DELETE FROM booking_proof_photos WHERE proof_id = ? AND booking_id = ?")) {
      const pId = Number(params[0]);
      const bId = Number(params[1]);
      mockProofPhotos = mockProofPhotos.filter((p) => !(p.proof_id === pId && p.booking_id === bId));
      return [{ affectedRows: 1 }, []];
    }

    if (q.startsWith("INSERT INTO notifications")) {
      notificationsCreated.push({ userId: params[0], title: params[1], message: params[2], type: params[3] });
      return [{ insertId: notificationsCreated.length }, []];
    }

    if (q.includes("COUNT(*) AS unreadCount FROM notifications")) {
      return [[{ unreadCount: 1 }], []];
    }

    return [[], []];
  };
});

after(() => {
  db.execute = originalExecute;
});

test("getBookingProofing returns photos, quota, and role for authorized client", async () => {
  const req = createReq({ auth: { userId: 10, role: "client" } });
  const res = createRes();

  await proofingController.getBookingProofing(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.viewerRole, "client");
  assert.equal(res.body.data.photos.length, 3);
  assert.equal(res.body.data.session.maxSelect, 2);
});

test("getBookingProofing rejects unauthorized third-party user with HTTP 403", async () => {
  const req = createReq({ auth: { userId: 999, role: "client" } });
  const res = createRes();

  await proofingController.getBookingProofing(req, res);

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});

test("addProofingPhotos allows assigned photographer to upload demo photos and notifies client", async () => {
  const req = createReq({
    auth: { userId: 20, role: "photographer" },
    body: {
      photos: [
        { url: "/images/uploads/demo-4.jpg", label: "IMG_004.jpg" },
        { url: "/images/uploads/demo-5.jpg", label: "IMG_005.jpg" },
      ],
    },
  });
  const res = createRes();

  await proofingController.addProofingPhotos(req, res);

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.photos.length, 5);
  assert.equal(notificationsCreated.length, 1);
  assert.equal(notificationsCreated[0].userId, 10);
  assert.ok(emittedEvents.some((e) => e.event === "proofing_updated"));
});

test("addProofingPhotos rejects client upload attempt with HTTP 403", async () => {
  const req = createReq({
    auth: { userId: 10, role: "client" },
    body: { photos: ["/images/uploads/hack.jpg"] },
  });
  const res = createRes();

  await proofingController.addProofingPhotos(req, res);

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});

test("addProofingPhotos rejects cancelled booking with HTTP 400", async () => {
  const req = createReq({
    params: { bookingId: "102" },
    auth: { userId: 20, role: "photographer" },
    body: { photos: ["/images/uploads/demo.jpg"] },
  });
  const res = createRes();

  await proofingController.addProofingPhotos(req, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("toggleProofingPhoto lets client select photo with retouch note and enforces maxSelect quota", async () => {
  // Select photo 1 + note
  const res1 = createRes();
  await proofingController.toggleProofingPhoto(
    createReq({ params: { bookingId: "101", proofId: "1" }, body: { isSelected: true, clientNote: "Làm mịn da nhẹ" } }),
    res1,
  );
  assert.equal(res1.statusCode, 200);
  assert.equal(res1.body.data.stats.selectedCount, 1);
  assert.equal(res1.body.data.photos[0].clientNote, "Làm mịn da nhẹ");

  // Select photo 2 (reaches quota = 2)
  const res2 = createRes();
  await proofingController.toggleProofingPhoto(
    createReq({ params: { bookingId: "101", proofId: "2" }, body: { isSelected: true } }),
    res2,
  );
  assert.equal(res2.statusCode, 200);
  assert.equal(res2.body.data.stats.selectedCount, 2);

  // Updating note on already selected photo 1 still works when quota full
  const resNote = createRes();
  await proofingController.toggleProofingPhoto(
    createReq({ params: { bookingId: "101", proofId: "1" }, body: { clientNote: "Xóa người phía sau" } }),
    resNote,
  );
  assert.equal(resNote.statusCode, 200);
  assert.equal(resNote.body.data.photos[0].clientNote, "Xóa người phía sau");

  // Selecting photo 3 exceeds maxSelect = 2 -> HTTP 400
  const res3 = createRes();
  await proofingController.toggleProofingPhoto(
    createReq({ params: { bookingId: "101", proofId: "3" }, body: { isSelected: true } }),
    res3,
  );
  assert.equal(res3.statusCode, 400);
  assert.match(res3.body.message, /tối đa 2 ảnh/);
});

test("toggleProofingPhoto rejects photographer attempt with HTTP 403", async () => {
  const res = createRes();
  await proofingController.toggleProofingPhoto(
    createReq({ auth: { userId: 20, role: "photographer" }, params: { bookingId: "101", proofId: "1" }, body: { isSelected: true } }),
    res,
  );
  assert.equal(res.statusCode, 403);
});

test("submitProofingSelection requires at least 1 selected photo, then locks selection and notifies photographer", async () => {
  // Submit when 0 selected -> HTTP 400
  const resEmpty = createRes();
  await proofingController.submitProofingSelection(createReq(), resEmpty);
  assert.equal(resEmpty.statusCode, 400);

  // Heart photo 1 and submit
  await proofingController.toggleProofingPhoto(
    createReq({ params: { bookingId: "101", proofId: "1" }, body: { isSelected: true } }),
    createRes(),
  );

  const resSubmit = createRes();
  await proofingController.submitProofingSelection(
    createReq({ body: { summaryNote: "Giữ tone màu ấm giúp em" } }),
    resSubmit,
  );
  assert.equal(resSubmit.statusCode, 200);
  assert.equal(resSubmit.body.data.session.status, "submitted");
  assert.equal(resSubmit.body.data.session.clientSummaryNote, "Giữ tone màu ấm giúp em");
  assert.ok(notificationsCreated.some((n) => n.userId === 20));
  assert.ok(emittedEvents.some((e) => e.event === "proofing_submitted"));

  // Further edits by client are blocked with HTTP 409
  const resBlocked = createRes();
  await proofingController.toggleProofingPhoto(
    createReq({ params: { bookingId: "101", proofId: "2" }, body: { isSelected: true } }),
    resBlocked,
  );
  assert.equal(resBlocked.statusCode, 409);

  // Photographer deleting photo while submitted is blocked with HTTP 409
  const resDeleteBlocked = createRes();
  await proofingController.deleteProofingPhoto(
    createReq({ auth: { userId: 20, role: "photographer" }, params: { bookingId: "101", proofId: "2" } }),
    resDeleteBlocked,
  );
  assert.equal(resDeleteBlocked.statusCode, 409);
});

test("reopenProofingSession lets photographer unlock submitted session so client can edit again", async () => {
  mockSessions[0].status = "submitted";

  // Client cannot reopen
  const resClient = createRes();
  await proofingController.reopenProofingSession(createReq({ auth: { userId: 10, role: "client" } }), resClient);
  assert.equal(resClient.statusCode, 403);

  // Photographer reopens
  const resPhotog = createRes();
  await proofingController.reopenProofingSession(createReq({ auth: { userId: 20, role: "photographer" } }), resPhotog);
  assert.equal(resPhotog.statusCode, 200);
  assert.equal(resPhotog.body.data.session.status, "open");

  // Client can now select again
  const resSelect = createRes();
  await proofingController.toggleProofingPhoto(
    createReq({ params: { bookingId: "101", proofId: "2" }, body: { isSelected: true } }),
    resSelect,
  );
  assert.equal(resSelect.statusCode, 200);
  assert.equal(resSelect.body.data.stats.selectedCount, 1);
});

test("updateProofingSettings allows photographer to update maxSelect quota", async () => {
  const res = createRes();
  await proofingController.updateProofingSettings(
    createReq({ auth: { userId: 20, role: "photographer" }, body: { maxSelect: 10 } }),
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.session.maxSelect, 10);
});
