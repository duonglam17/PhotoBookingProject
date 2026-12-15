const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const showcaseController = require("../controllers/showcaseController");
const qrCodeService = require("../services/qrCodeService");

const originalExecute = db.execute;

let mockUsers;
let mockProfiles;
let mockGalleryPhotos;
let mockShowcaseAlbums;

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
      if (headerName === "host") return "localhost:3000";
      return "";
    },
    ...overrides,
  };
}

beforeEach(() => {
  mockUsers = [
    {
      user_id: 10,
      full_name: "Nguyễn Thị Hà Linh",
      avatar: "https://example.com/avatar-linh.jpg",
      role: "client",
      created_at: "2026-10-01T00:00:00.000Z",
    },
    {
      user_id: 20,
      full_name: "Phan Văn Hải",
      avatar: "https://example.com/avatar-hai.jpg",
      role: "photographer",
      created_at: "2026-09-01T00:00:00.000Z",
    },
  ];

  mockProfiles = [
    {
      photographerId: 5,
      photographer_id: 5,
      user_id: 20,
      fullName: "Phan Văn Hải",
      avatar: "https://example.com/avatar-hai.jpg",
      location: "Hà Nội",
      experience: "Trên 3 năm",
      startingPrice: 800000,
      rating: "4.9",
    },
  ];

  mockGalleryPhotos = [
    {
      gallery_photo_id: 1,
      client_user_id: 10,
      photographer_id: 5,
      booking_id: 101,
      album_title: "Bộ ảnh kỷ niệm",
      photo_url: "https://images.unsplash.com/photo-1.jpg",
      caption: "Nụ cười rạng rỡ",
      created_at: "2026-11-20T10:00:00.000Z",
    },
    {
      gallery_photo_id: 2,
      client_user_id: 10,
      photographer_id: 5,
      booking_id: 101,
      album_title: "Bộ ảnh kỷ niệm",
      photo_url: "https://images.unsplash.com/photo-2.jpg",
      caption: "Khoảnh khắc hoàng hôn",
      created_at: "2026-11-20T10:05:00.000Z",
    },
  ];

  mockShowcaseAlbums = [
    {
      showcase_id: 1,
      share_token: "testtoken1234567890abcdef123456",
      client_user_id: 10,
      album_title: "Bộ ảnh kỷ niệm",
      booking_id: 101,
      photographer_id: 5,
      pin_code: null,
      theme: "editorial",
      music_url: null,
      allow_download: 1,
      view_count: 5,
      created_at: "2026-11-21T08:00:00.000Z",
      updated_at: "2026-11-21T08:00:00.000Z",
    },
  ];

  db.execute = async (sql, params = []) => {
    const s = sql.toLowerCase().trim();

    // 1. Kiểm tra ảnh trong album
    if (s.includes("from client_gallery_photos") && s.includes("where client_user_id = ? and album_title = ?")) {
      const [uId, title] = params;
      const found = mockGalleryPhotos.filter(
        (p) => Number(p.client_user_id) === Number(uId) && p.album_title === title
      );
      return [
        found.map((p) => ({
          gallery_photo_id: p.gallery_photo_id,
          photoId: p.gallery_photo_id,
          photo_url: p.photo_url,
          photoUrl: p.photo_url,
          caption: p.caption,
          created_at: p.created_at,
          createdAt: p.created_at,
          photographer_id: p.photographer_id,
        })),
      ];
    }

    // 2. Tìm showcase theo client và album_title
    if (s.includes("from client_showcase_albums") && s.includes("where client_user_id = ? and album_title = ?")) {
      const [uId, title] = params;
      const found = mockShowcaseAlbums.filter(
        (a) => Number(a.client_user_id) === Number(uId) && a.album_title === title
      );
      return [found.map((a) => ({ ...a }))];
    }

    // 3. Tìm showcase theo share_token
    if (s.includes("from client_showcase_albums") && s.includes("where share_token = ?")) {
      const [token] = params;
      const found = mockShowcaseAlbums.filter((a) => a.share_token === token);
      return [found.map((a) => ({ ...a }))];
    }

    // 4. Tìm showcase theo showcase_id
    if (s.includes("from client_showcase_albums") && s.includes("where showcase_id = ?")) {
      const [id] = params;
      const found = mockShowcaseAlbums.filter((a) => a.showcase_id === Number(id));
      return [found.map((a) => ({ ...a }))];
    }

    // 5. Insert showcase album
    if (s.startsWith("insert into client_showcase_albums")) {
      const [token, cId, title, bId, pId, pin, theme, music, dl] = params;
      const newId = mockShowcaseAlbums.length + 1;
      const newRec = {
        showcase_id: newId,
        share_token: token,
        client_user_id: Number(cId),
        album_title: title,
        booking_id: bId ? Number(bId) : null,
        photographer_id: pId ? Number(pId) : null,
        pin_code: pin || null,
        theme: theme || "editorial",
        music_url: music || null,
        allow_download: Number(dl),
        view_count: 0,
        created_at: new Date().toISOString(),
      };
      mockShowcaseAlbums.push(newRec);
      return [{ insertId: newId }];
    }

    // 6. Update showcase album
    if (s.startsWith("update client_showcase_albums")) {
      if (s.includes("view_count = view_count + 1")) {
        const [id] = params;
        const found = mockShowcaseAlbums.find((a) => a.showcase_id === Number(id));
        if (found) found.view_count += 1;
        return [{ affectedRows: 1 }];
      }

      if (s.includes("set pin_code = ?")) {
        const [pin, theme, dl, music, id] = params;
        const found = mockShowcaseAlbums.find((a) => a.showcase_id === Number(id));
        if (found) {
          found.pin_code = pin;
          found.theme = theme;
          found.allow_download = dl;
          found.music_url = music;
        }
        return [{ affectedRows: 1 }];
      }
    }

    // 7. Users
    if (s.includes("from users where user_id = ?")) {
      const [uId] = params;
      const found = mockUsers.filter((u) => u.user_id === Number(uId));
      return [found.map((u) => ({ ...u }))];
    }

    // 8. Photographer Profile
    if (s.includes("from photographer_profiles p") && s.includes("where p.photographer_id = ?")) {
      const [pId] = params;
      const found = mockProfiles.filter((p) => p.photographer_id === Number(pId));
      return [
        found.map((p) => ({
          photographerId: p.photographer_id,
          fullName: p.fullName,
          avatar: p.avatar,
          location: p.location,
          experience: p.experience,
          startingPrice: p.startingPrice,
          rating: p.rating,
        })),
      ];
    }

    return [[]];
  };
});

after(() => {
  db.execute = originalExecute;
});

test("qrCodeService generates valid SVG and Data URL without errors", () => {
  const url = "http://localhost:3000/album/testtoken12345";
  const svg = qrCodeService.generateQrSvg(url);
  assert.ok(svg.startsWith("<?xml"));
  assert.ok(svg.includes("<svg"));
  assert.ok(svg.includes("<rect"));

  const dataUrl = qrCodeService.generateQrDataUrl(url);
  assert.ok(dataUrl.startsWith("data:image/svg+xml;base64,"));
});

test("createOrGetShowcase creates showcase token and returns QR data", async () => {
  const req = createReq({
    auth: { userId: 10, role: "client" },
    body: { albumTitle: "Bộ ảnh kỷ niệm", pinCode: "1234" },
  });
  const res = createRes();

  await showcaseController.createOrGetShowcase(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.data.shareToken);
  assert.ok(res.body.data.shortUrl.includes("/album/"));
  assert.ok(res.body.data.qrDataUrl.startsWith("data:image/svg+xml;base64,"));
  assert.equal(res.body.data.hasPin, true);
  assert.equal(res.body.data.pinCode, "1234");
});

test("createOrGetShowcase rejects missing albumTitle with HTTP 400", async () => {
  const req = createReq({
    auth: { userId: 10, role: "client" },
    body: { albumTitle: "" },
  });
  const res = createRes();

  await showcaseController.createOrGetShowcase(req, res);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("getShowcaseByToken returns public showcase and photographer spotlight", async () => {
  const req = createReq({
    params: { token: "testtoken1234567890abcdef123456" },
  });
  const res = createRes();

  await showcaseController.getShowcaseByToken(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.albumTitle, "Bộ ảnh kỷ niệm");
  assert.equal(res.body.data.clientName, "Nguyễn Thị Hà Linh");
  assert.ok(Array.isArray(res.body.data.photos));
  assert.equal(res.body.data.photos.length, 2);
  assert.equal(res.body.data.photographer.fullName, "Phan Văn Hải");
});

test("getShowcaseByToken enforces PIN code protection", async () => {
  // Đặt mã PIN 2026 cho showcase
  mockShowcaseAlbums[0].pin_code = "2026";

  // 1. Không nhập mã PIN -> HTTP 401
  const reqNoPin = createReq({
    params: { token: "testtoken1234567890abcdef123456" },
  });
  const resNoPin = createRes();
  await showcaseController.getShowcaseByToken(reqNoPin, resNoPin);

  assert.equal(resNoPin.statusCode, 401);
  assert.equal(resNoPin.body.requiresPin, true);

  // 2. Nhập sai mã PIN -> HTTP 403
  const reqWrongPin = createReq({
    params: { token: "testtoken1234567890abcdef123456" },
    query: { pin: "9999" },
  });
  const resWrongPin = createRes();
  await showcaseController.getShowcaseByToken(reqWrongPin, resWrongPin);

  assert.equal(resWrongPin.statusCode, 403);
  assert.equal(resWrongPin.body.invalidPin, true);

  // 3. Nhập đúng mã PIN -> HTTP 200
  const reqRightPin = createReq({
    params: { token: "testtoken1234567890abcdef123456" },
    query: { pin: "2026" },
  });
  const resRightPin = createRes();
  await showcaseController.getShowcaseByToken(reqRightPin, resRightPin);

  assert.equal(resRightPin.statusCode, 200);
  assert.equal(resRightPin.body.success, true);
  assert.equal(resRightPin.body.data.photos.length, 2);
});

test("updateShowcaseSettings allows owner to modify PIN code and rejects non-owner", async () => {
  // 1. Non-owner update -> HTTP 403
  const reqStranger = createReq({
    auth: { userId: 99, role: "client" },
    params: { token: "testtoken1234567890abcdef123456" },
    body: { pinCode: "8888" },
  });
  const resStranger = createRes();
  await showcaseController.updateShowcaseSettings(reqStranger, resStranger);

  assert.equal(resStranger.statusCode, 403);
  assert.equal(resStranger.body.success, false);

  // 2. Owner update -> HTTP 200
  const reqOwner = createReq({
    auth: { userId: 10, role: "client" },
    params: { token: "testtoken1234567890abcdef123456" },
    body: { pinCode: "8888", allowDownload: false },
  });
  const resOwner = createRes();
  await showcaseController.updateShowcaseSettings(reqOwner, resOwner);

  assert.equal(resOwner.statusCode, 200);
  assert.equal(resOwner.body.success, true);
  assert.equal(resOwner.body.data.pinCode, "8888");
  assert.equal(resOwner.body.data.allowDownload, false);
});
