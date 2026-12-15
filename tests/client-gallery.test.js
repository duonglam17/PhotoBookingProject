const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const clientGalleryController = require("../controllers/clientGalleryController");

const originalExecute = db.execute;

let mockUsers;
let mockProfiles;
let mockBookings;
let mockGalleryPhotos;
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
    params: {},
    query: {},
    body: {},
    auth: undefined,
    get() {
      return "";
    },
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
  mockUsers = [
    {
      userId: 10,
      user_id: 10,
      fullName: "Nguyễn Thị Lan",
      full_name: "Nguyễn Thị Lan",
      email: "lan@test.com",
      phone: "0912345678",
      dob: "1998-05-12",
      role: "client",
      createdAt: "2026-10-01T00:00:00.000Z",
    },
    {
      userId: 11,
      user_id: 11,
      fullName: "Khách Lạ",
      full_name: "Khách Lạ",
      email: "stranger@test.com",
      phone: "0988888888",
      dob: null,
      role: "client",
      createdAt: "2026-10-02T00:00:00.000Z",
    },
  ];
  mockProfiles = [
    { photographerId: 5, user_id: 20, fullName: "Thợ Ảnh A" },
    { photographerId: 6, user_id: 21, fullName: "Thợ Ảnh B" },
  ];
  mockBookings = [
    {
      bookingId: 101,
      bookingCode: "BK-001",
      user_id: 10,
      photographer_id: 5,
      bookingDate: "2026-11-20",
      bookingStatus: "completed",
      packageName: "Gói Chân dung",
    },
  ];
  mockGalleryPhotos = [
    {
      photoId: 1,
      clientUserId: 10,
      photographerId: 5,
      bookingId: 101,
      bookingCode: "BK-001",
      albumTitle: "Thu Hà Nội",
      photoUrl: "/images/uploads/gal-1.jpg",
      caption: "Góc nắng chiều",
      visibility: "public",
      photographerName: "Thợ Ảnh A",
      createdAt: "2026-11-21T10:00:00.000Z",
    },
    {
      photoId: 2,
      clientUserId: 10,
      photographerId: 5,
      bookingId: 101,
      bookingCode: "BK-001",
      albumTitle: "Thu Hà Nội",
      photoUrl: "/images/uploads/gal-2.jpg",
      caption: "Ảnh riêng tư",
      visibility: "private",
      photographerName: "Thợ Ảnh A",
      createdAt: "2026-11-21T10:05:00.000Z",
    },
    {
      photoId: 3,
      clientUserId: 10,
      photographerId: 6,
      bookingId: null,
      bookingCode: null,
      albumTitle: "Studio",
      photoUrl: "/images/uploads/gal-3.jpg",
      caption: "Riêng tư của thợ khác",
      visibility: "private",
      photographerName: "Thợ Ảnh B",
      createdAt: "2026-11-22T10:00:00.000Z",
    },
  ];

  db.execute = async (query, params = []) => {
    const q = query.replace(/\s+/g, " ").trim();

    if (q.includes("FROM photographer_profiles p INNER JOIN users u ON u.user_id = p.user_id WHERE p.user_id = ?")) {
      const uid = Number(params[0]);
      return [mockProfiles.filter((p) => p.user_id === uid), []];
    }

    if (q.includes("FROM bookings b INNER JOIN users u ON u.user_id = b.user_id")) {
      const pId = Number(params[0]);
      const matched = mockBookings
        .filter((b) => b.photographer_id === pId)
        .map((b) => {
          const u = mockUsers.find((usr) => usr.userId === b.user_id);
          const count = mockGalleryPhotos.filter((g) => g.clientUserId === b.user_id && g.photographerId === pId).length;
          const favCount = mockGalleryPhotos.filter((g) => g.clientUserId === b.user_id && g.photographerId === pId && Number(g.isFavorite) === 1).length;
          const subCount = mockGalleryPhotos.filter((g) => g.clientUserId === b.user_id && g.photographerId === pId && Number(g.isFavorite) === 1 && g.selectionStatus === "submitted").length;
          const noteCount = mockGalleryPhotos.filter((g) => g.clientUserId === b.user_id && g.photographerId === pId && g.editNote && g.editNote.trim()).length;
          return {
            userId: u.userId,
            fullName: u.fullName,
            email: u.email,
            phone: u.phone,
            joinedAt: u.createdAt,
            bookingId: b.bookingId,
            bookingCode: b.bookingCode,
            bookingDate: b.bookingDate,
            bookingStatus: b.bookingStatus,
            packageName: b.packageName,
            uploadedByMeCount: count,
            favoriteByMeCount: favCount,
            submittedByMeCount: subCount,
            notedByMeCount: noteCount,
            totalGalleryCount: mockGalleryPhotos.filter((g) => g.clientUserId === b.user_id).length,
          };
        });
      return [matched, []];
    }

    if (q.includes("FROM users WHERE user_id = ?")) {
      const uid = Number(params[0]);
      return [mockUsers.filter((u) => u.userId === uid), []];
    }

    if (q.includes("FROM bookings WHERE user_id = ? AND photographer_id = ?")) {
      const uid = Number(params[0]);
      const pid = Number(params[1]);
      return [mockBookings.filter((b) => b.user_id === uid && b.photographer_id === pid).map((b) => ({ booking_id: b.bookingId })), []];
    }

    if (q.includes("FROM bookings WHERE booking_id = ? AND user_id = ? AND photographer_id = ?")) {
      const [bid, uid, pid] = params;
      return [mockBookings.filter((b) => b.bookingId === Number(bid) && b.user_id === Number(uid) && b.photographer_id === Number(pid)).map((b) => ({ booking_id: b.bookingId })), []];
    }

    if (q.includes("FROM client_gallery_photos g") && q.includes("WHERE (g.is_favorite = 1 OR")) {
      const pid = q.includes("AND g.photographer_id = ?") ? Number(params[0]) : null;
      const items = mockGalleryPhotos
        .filter((g) => (!pid || g.photographerId === pid) && (Number(g.isFavorite) === 1 || (g.editNote && g.editNote.trim())))
        .map((g) => {
          const client = mockUsers.find((u) => u.userId === g.clientUserId);
          return {
            ...g,
            clientName: client?.fullName || "Khách hàng",
            clientEmail: client?.email || "",
            clientPhone: client?.phone || "",
          };
        });
      return [items, []];
    }

    if (q.includes("FROM client_gallery_photos g") && q.includes("WHERE g.client_user_id = ? AND g.album_title = ?")) {
      const [cid, alb] = params;
      return [mockGalleryPhotos.filter((g) => g.clientUserId === Number(cid) && g.albumTitle === alb).map((g) => ({
        ...g,
        clientName: "Nguyễn Thị Lan",
        photographerUserId: g.photographerId === 5 ? 20 : 21,
        photographerEmail: "photog@test.com",
      })), []];
    }

    if (q.includes("FROM client_gallery_photos g")) {
      const clientId = Number(params[0]);
      let items = mockGalleryPhotos.filter((g) => g.clientUserId === clientId);
      if (q.includes("AND (g.visibility = 'public' OR g.photographer_id = ?)")) {
        const pid = Number(params[1]);
        items = items.filter((g) => g.visibility === "public" || g.photographerId === pid);
      } else if (q.includes("AND g.visibility = 'public'")) {
        items = items.filter((g) => g.visibility === "public");
      }
      return [items, []];
    }

    if (q.includes("COUNT(*) AS favCount FROM client_gallery_photos")) {
      const [cid, alb] = params;
      const count = mockGalleryPhotos.filter(
        (g) => g.clientUserId === Number(cid) && g.albumTitle === alb && Number(g.isFavorite) === 1,
      ).length;
      return [[{ favCount: count }], []];
    }

    if (q.startsWith("SELECT") && q.includes("FROM client_gallery_photos WHERE gallery_photo_id = ?")) {
      const gid = Number(params[0]);
      return [mockGalleryPhotos.filter((g) => g.photoId === gid), []];
    }

    if (q.startsWith("INSERT INTO client_gallery_photos")) {
      const [clientUserId, photographerId, bookingId, albumTitle, photoUrl, caption, visibility] = params;
      const nextId = mockGalleryPhotos.length ? Math.max(...mockGalleryPhotos.map((p) => p.photoId)) + 1 : 1;
      mockGalleryPhotos.push({
        photoId: nextId,
        clientUserId: Number(clientUserId),
        photographerId: Number(photographerId),
        bookingId: bookingId ? Number(bookingId) : null,
        albumTitle,
        photoUrl,
        caption,
        visibility,
        isFavorite: 0,
        editNote: "",
        selectionStatus: "selecting",
        photographerName: "Thợ Ảnh A",
        createdAt: new Date().toISOString(),
      });
      return [{ insertId: nextId }, []];
    }

    if (q.startsWith("UPDATE client_gallery_photos SET visibility = ?, album_title = ?, caption = ?, is_favorite = ?")) {
      const [vis, album, cap, fav, note, favAt, pid] = params;
      const target = mockGalleryPhotos.find((g) => g.photoId === Number(pid));
      if (target) {
        target.visibility = vis;
        target.albumTitle = album;
        target.caption = cap;
        target.isFavorite = Number(fav);
        target.editNote = note || "";
        target.favoritedAt = favAt;
      }
      return [{ affectedRows: 1 }, []];
    }

    if (q.startsWith("UPDATE client_gallery_photos SET selection_status =")) {
      const nextStatus = q.includes("'submitted'") ? "submitted" : "selecting";
      const [cid, alb, pid] = params;
      mockGalleryPhotos.forEach((g) => {
        if (g.clientUserId === Number(cid) && g.albumTitle === alb && (!pid || g.photographerId === Number(pid))) {
          g.selectionStatus = nextStatus;
        }
      });
      return [{ affectedRows: 1 }, []];
    }

    if (q.startsWith("DELETE FROM client_gallery_photos WHERE gallery_photo_id = ?")) {
      const pid = Number(params[0]);
      mockGalleryPhotos = mockGalleryPhotos.filter((g) => g.photoId !== pid);
      return [{ affectedRows: 1 }, []];
    }

    if (q.startsWith("INSERT INTO notifications")) {
      notificationsCreated.push({ userId: params[0], title: params[1], message: params[2] });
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

test("getPhotographerClients returns booked clients and supports search filter", async () => {
  const res = createRes();
  await clientGalleryController.getPhotographerClients(
    createReq({ auth: { userId: 20, role: "photographer" }, query: { search: "Lan" } }),
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.length, 1);
  assert.equal(res.body.data[0].fullName, "Nguyễn Thị Lan");
  assert.equal(res.body.data[0].uploadedByMeCount, 2);

  // Rejects client role
  const resForbidden = createRes();
  await clientGalleryController.getPhotographerClients(
    createReq({ auth: { userId: 10, role: "client" } }),
    resForbidden,
  );
  assert.equal(resForbidden.statusCode, 403);
});

test("getClientGallery enforces visibility & PII privacy based on viewer identity", async () => {
  // 1. Owner sees all photos + email/phone
  const resOwner = createRes();
  await clientGalleryController.getClientGallery(
    createReq({ params: { clientId: "10" }, auth: { userId: 10, role: "client" } }),
    resOwner,
  );
  assert.equal(resOwner.statusCode, 200);
  assert.equal(resOwner.body.data.photos.length, 3);
  assert.equal(resOwner.body.data.profile.email, "lan@test.com");

  // 2. Related photographer sees public photos + own private photos, NOT other photographer's private photos
  const resPhotog = createRes();
  await clientGalleryController.getClientGallery(
    createReq({ params: { clientId: "10" }, auth: { userId: 20, role: "photographer" } }),
    resPhotog,
  );
  assert.equal(resPhotog.statusCode, 200);
  assert.equal(resPhotog.body.data.photos.length, 2);
  assert.ok(resPhotog.body.data.photos.every((p) => p.visibility === "public" || p.photographerId === 5));

  // 3. Public visitor sees ONLY public photos and NO PII
  const resGuest = createRes();
  await clientGalleryController.getClientGallery(
    createReq({ params: { clientId: "10" } }),
    resGuest,
  );
  assert.equal(resGuest.statusCode, 200);
  assert.equal(resGuest.body.data.photos.length, 1);
  assert.equal(resGuest.body.data.photos[0].visibility, "public");
  assert.equal(resGuest.body.data.profile.email, undefined);
  assert.equal(resGuest.body.data.profile.phone, undefined);
});

test("pushPhotosToClient allows related photographer to push photos and notifies client", async () => {
  const res = createRes();
  await clientGalleryController.pushPhotosToClient(
    createReq({
      params: { clientId: "10" },
      auth: { userId: 20, role: "photographer" },
      body: {
        albumTitle: "Kỷ niệm Đà Lạt",
        bookingId: 101,
        visibility: "public",
        caption: "Tặng bạn bộ ảnh đẹp!",
        photos: ["/images/uploads/new-1.jpg", "/images/uploads/new-2.jpg"],
      },
    }),
    res,
  );
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.insertedCount, 2);
  assert.equal(mockGalleryPhotos.length, 5);
  assert.equal(notificationsCreated.length, 1);
  assert.equal(notificationsCreated[0].userId, 10);
  assert.ok(emittedEvents.some((e) => e.event === "client_gallery_updated"));
});

test("pushPhotosToClient rejects photographer without booking relationship and rejects non-photographer", async () => {
  // Photographer 6 has no booking with client 10 -> HTTP 403
  const resNoBooking = createRes();
  await clientGalleryController.pushPhotosToClient(
    createReq({
      params: { clientId: "10" },
      auth: { userId: 21, role: "photographer" },
      body: { photos: ["/images/uploads/spam.jpg"] },
    }),
    resNoBooking,
  );
  assert.equal(resNoBooking.statusCode, 403);

  // Client trying to push -> HTTP 403
  const resClient = createRes();
  await clientGalleryController.pushPhotosToClient(
    createReq({
      params: { clientId: "10" },
      auth: { userId: 10, role: "client" },
      body: { photos: ["/images/uploads/x.jpg"] },
    }),
    resClient,
  );
  assert.equal(resClient.statusCode, 403);
});

test("updateClientGalleryPhoto and deleteClientGalleryPhoto enforce ownership permissions", async () => {
  // Client owner toggles photo 2 to public
  const resToggle = createRes();
  await clientGalleryController.updateClientGalleryPhoto(
    createReq({ params: { photoId: "2" }, auth: { userId: 10, role: "client" }, body: { visibility: "public" } }),
    resToggle,
  );
  assert.equal(resToggle.statusCode, 200);
  assert.equal(resToggle.body.data.visibility, "public");

  // Unrelated client cannot update or delete
  const resForbiddenEdit = createRes();
  await clientGalleryController.updateClientGalleryPhoto(
    createReq({ params: { photoId: "2" }, auth: { userId: 11, role: "client" }, body: { visibility: "private" } }),
    resForbiddenEdit,
  );
  assert.equal(resForbiddenEdit.statusCode, 403);

  const resForbiddenDel = createRes();
  await clientGalleryController.deleteClientGalleryPhoto(
    createReq({ params: { photoId: "2" }, auth: { userId: 11, role: "client" } }),
    resForbiddenDel,
  );
  assert.equal(resForbiddenDel.statusCode, 403);

  // Uploading photographer can delete own pushed photo
  const resDel = createRes();
  await clientGalleryController.deleteClientGalleryPhoto(
    createReq({ params: { photoId: "2" }, auth: { userId: 20, role: "photographer" } }),
    resDel,
  );
  assert.equal(resDel.statusCode, 200);
  assert.equal(mockGalleryPhotos.find((g) => g.photoId === 2), undefined);
});

test("client can favorite up to 10 photos per album, write per-photo editNote, and 11th favorite is rejected", async () => {
  // Seed 11 photos in Album "Đà Lạt 2026"
  for (let i = 1; i <= 11; i += 1) {
    mockGalleryPhotos.push({
      photoId: 100 + i,
      clientUserId: 10,
      photographerId: 5,
      bookingId: 101,
      albumTitle: "Đà Lạt 2026",
      photoUrl: `/images/uploads/dl-${i}.jpg`,
      caption: "",
      visibility: "private",
      isFavorite: 0,
      editNote: "",
      selectionStatus: "selecting",
      photographerName: "Thợ Ảnh A",
      createdAt: new Date().toISOString(),
    });
  }

  // Select first 10 photos with individual edit notes
  for (let i = 1; i <= 10; i += 1) {
    const res = createRes();
    await clientGalleryController.updateClientGalleryPhoto(
      createReq({
        params: { photoId: String(100 + i) },
        auth: { userId: 10, role: "client" },
        body: { isFavorite: true, editNote: `Ghi chú chỉnh ảnh ${i}` },
      }),
      res,
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.isFavorite, true);
    assert.equal(res.body.data.editNote, `Ghi chú chỉnh ảnh ${i}`);
    assert.equal(res.body.data.albumFavoriteCount, i);
  }

  // Attempting to select 11th photo in same album must fail with HTTP 400
  const res11 = createRes();
  await clientGalleryController.updateClientGalleryPhoto(
    createReq({
      params: { photoId: "111" },
      auth: { userId: 10, role: "client" },
      body: { isFavorite: true },
    }),
    res11,
  );
  assert.equal(res11.statusCode, 400);
  assert.match(res11.body.message, /tối đa 10 ảnh/);

  // Selecting photo in a DIFFERENT album ("Thu Hà Nội") is still allowed
  const resOtherAlb = createRes();
  await clientGalleryController.updateClientGalleryPhoto(
    createReq({
      params: { photoId: "1" },
      auth: { userId: 10, role: "client" },
      body: { isFavorite: true, editNote: "Làm sáng bầu trời" },
    }),
    resOtherAlb,
  );
  assert.equal(resOtherAlb.statusCode, 200);

  // Guest visitor sees public photo 1 WITHOUT exposing client's private editNote
  const resGuest = createRes();
  await clientGalleryController.getClientGallery(
    createReq({ params: { clientId: "10" } }),
    resGuest,
  );
  assert.equal(resGuest.statusCode, 200);
  assert.equal(resGuest.body.data.photos[0].editNote, "");
  assert.equal(resGuest.body.data.photos[0].isFavorite, false);

  // Uploading photographer DOES see the client's favorite & editNote
  const resPhotog = createRes();
  await clientGalleryController.getClientGallery(
    createReq({ params: { clientId: "10" }, auth: { userId: 20, role: "photographer" } }),
    resPhotog,
  );
  const photo1 = resPhotog.body.data.photos.find((p) => p.photoId === 1);
  assert.equal(photo1.isFavorite, true);
  assert.equal(photo1.editNote, "Làm sáng bầu trời");
});

test("submitAlbumSelection locks album selection and notifies photographer, and reopenAlbumSelection unlocks it", async () => {
  // Submit album "Thu Hà Nội" with 0 favorites -> HTTP 400
  const resEmpty = createRes();
  await clientGalleryController.submitAlbumSelection(
    createReq({ params: { clientId: "10" }, auth: { userId: 10, role: "client" }, body: { albumTitle: "Thu Hà Nội" } }),
    resEmpty,
  );
  assert.equal(resEmpty.statusCode, 400);

  // Heart photo 1 with editNote and submit
  await clientGalleryController.updateClientGalleryPhoto(
    createReq({ params: { photoId: "1" }, auth: { userId: 10, role: "client" }, body: { isFavorite: true, editNote: "Xóa rác góc phải" } }),
    createRes(),
  );

  const resSubmit = createRes();
  await clientGalleryController.submitAlbumSelection(
    createReq({ params: { clientId: "10" }, auth: { userId: 10, role: "client" }, body: { albumTitle: "Thu Hà Nội" } }),
    resSubmit,
  );
  assert.equal(resSubmit.statusCode, 200);
  assert.equal(resSubmit.body.data.selectionStatus, "submitted");
  assert.equal(resSubmit.body.data.selectedCount, 1);
  assert.ok(notificationsCreated.some((n) => n.userId === 20));
  assert.ok(emittedEvents.some((e) => e.event === "client_gallery_selection_submitted"));

  // Further heart edits blocked with HTTP 409
  const resLocked = createRes();
  await clientGalleryController.updateClientGalleryPhoto(
    createReq({ params: { photoId: "2" }, auth: { userId: 10, role: "client" }, body: { isFavorite: true } }),
    resLocked,
  );
  assert.equal(resLocked.statusCode, 409);

  // Client cannot reopen -> HTTP 403
  const resReopenClient = createRes();
  await clientGalleryController.reopenAlbumSelection(
    createReq({ params: { clientId: "10" }, auth: { userId: 10, role: "client" }, body: { albumTitle: "Thu Hà Nội" } }),
    resReopenClient,
  );
  assert.equal(resReopenClient.statusCode, 403);

  // Photographer reopens -> HTTP 200 and client can edit again
  const resReopenPhotog = createRes();
  await clientGalleryController.reopenAlbumSelection(
    createReq({ params: { clientId: "10" }, auth: { userId: 20, role: "photographer" }, body: { albumTitle: "Thu Hà Nội" } }),
    resReopenPhotog,
  );
  assert.equal(resReopenPhotog.statusCode, 200);

  const resEditAgain = createRes();
  await clientGalleryController.updateClientGalleryPhoto(
    createReq({ params: { photoId: "2" }, auth: { userId: 10, role: "client" }, body: { isFavorite: true } }),
    resEditAgain,
  );
  assert.equal(resEditAgain.statusCode, 200);
});

test("getPhotographerEditRequests returns only favorite or noted client photos scoped to photographer", async () => {
  // Non-photographer rejected with 403
  const resClient = createRes();
  await clientGalleryController.getPhotographerEditRequests(
    createReq({ auth: { userId: 10, role: "client" } }),
    resClient,
  );
  assert.equal(resClient.statusCode, 403);

  // Client selects photo 1 (Photographer 5, submitted) and writes note on photo 2 (Photographer 5),
  // and also has photo 3 favorited for Photographer 6.
  await clientGalleryController.updateClientGalleryPhoto(
    createReq({ params: { photoId: "1" }, auth: { userId: 10, role: "client" }, body: { isFavorite: true, editNote: "Chỉnh sáng da nhẹ" } }),
    createRes(),
  );
  await clientGalleryController.submitAlbumSelection(
    createReq({ params: { clientId: "10" }, auth: { userId: 10, role: "client" }, body: { albumTitle: "Thu Hà Nội" } }),
    createRes(),
  );
  mockGalleryPhotos.find((g) => g.photoId === 3).isFavorite = 1;
  mockGalleryPhotos.find((g) => g.photoId === 3).editNote = "Ảnh của thợ 6";

  const resPhotog5 = createRes();
  await clientGalleryController.getPhotographerEditRequests(
    createReq({ auth: { userId: 20, role: "photographer" } }),
    resPhotog5,
  );
  assert.equal(resPhotog5.statusCode, 200);
  assert.equal(resPhotog5.body.data.length, 1);
  assert.equal(resPhotog5.body.data[0].albumTitle, "Thu Hà Nội");
  assert.equal(resPhotog5.body.data[0].selectionStatus, "submitted");
  assert.equal(resPhotog5.body.data[0].selectedCount, 1);
  assert.equal(resPhotog5.body.data[0].photos.length, 1);
  assert.equal(resPhotog5.body.data[0].photos[0].photoId, 1);
  assert.equal(resPhotog5.body.data[0].photos[0].editNote, "Chỉnh sáng da nhẹ");
  assert.equal(resPhotog5.body.data[0].photos[0].fileName, "gal-1.jpg");
});
