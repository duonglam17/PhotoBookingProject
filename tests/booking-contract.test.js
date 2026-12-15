const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const contractService = require("../services/contractService");
const contractController = require("../controllers/contractController");

const originalExecute = db.execute;

let mockBookings;
let mockContracts;
let mockUsers;
let mockProfiles;
let mockPackages;
let mockPayments;
let mockNotifications;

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

async function createSampleContract() {
  const req = createReq({ params: { bookingId: "101" }, auth: { userId: 10, role: "client" } });
  const res = createRes();
  await contractController.getOrCreateContractByBooking(req, res);
  return res.body.data;
}

beforeEach(() => {
  mockUsers = [
    { user_id: 10, full_name: "Nguyễn Thị Hà Linh", email: "linh@test.com", phone: "0912345678", role: "client" },
    { user_id: 20, full_name: "Phan Văn Hải", email: "hai@test.com", phone: "0987654321", role: "photographer" },
    { user_id: 99, full_name: "Người Lạ", email: "stranger@test.com", phone: "0900000000", role: "client" },
  ];

  mockProfiles = [
    { photographer_id: 6, user_id: 20, location: "Hà Nội", experience: "5 năm chuyên nghiệp" },
  ];

  mockPackages = [
    { package_id: 1, package_name: "Gói Kỷ Yếu VIP", price: 1500000, duration_minutes: 180, max_edited_photos: 15 },
  ];

  mockBookings = [
    {
      booking_id: 101,
      booking_code: "BK-KY01",
      user_id: 10,
      photographer_id: 6,
      package_id: 1,
      booking_date: "2026-12-10",
      start_time: "08:30:00",
      location: "Đại học Quốc gia Hà Nội",
      status: "confirmed",
    },
  ];

  mockContracts = [];
  mockPayments = [
    { payment_id: 1, booking_id: 101, amount: 450000, status: "success" },
  ];
  mockNotifications = [];

  db.execute = async (sql, params = []) => {
    const s = String(sql).trim();

    // 1. SELECT bookings join packages & users
    if (s.includes("FROM bookings b") && s.includes("WHERE b.booking_id = ?")) {
      const bId = Number(params[0]);
      const b = mockBookings.find((x) => x.booking_id === bId);
      if (!b) return [[]];
      const pkg = mockPackages.find((x) => x.package_id === b.package_id) || {};
      const cu = mockUsers.find((x) => x.user_id === b.user_id) || {};
      const pp = mockProfiles.find((x) => x.photographer_id === b.photographer_id) || {};
      const pu = mockUsers.find((x) => x.user_id === pp.user_id) || {};

      return [[{
        booking_id: b.booking_id,
        booking_code: b.booking_code,
        client_user_id: b.user_id,
        photographer_id: b.photographer_id,
        package_id: b.package_id,
        booking_date: b.booking_date,
        start_time: b.start_time,
        location: b.location,
        notes: "",
        booking_status: b.status,
        package_name: pkg.package_name,
        price: pkg.price,
        duration_minutes: pkg.duration_minutes,
        max_edited_photos: pkg.max_edited_photos,
        client_name: cu.full_name,
        client_email: cu.email,
        client_phone: cu.phone,
        photographer_name: pu.full_name,
        photographer_email: pu.email,
        photographer_phone: pu.phone,
        photographer_location: pp.location,
        photographer_user_id: pp.user_id,
      }]];
    }

    // 2. SELECT payments sum
    if (s.includes("FROM payments") && s.includes("booking_id = ?")) {
      const bId = Number(params[0]);
      const total = mockPayments
        .filter((p) => p.booking_id === bId && p.status === "success")
        .reduce((sum, p) => sum + Number(p.amount), 0);
      return [[{ total_deposit: total }]];
    }

    // 3. SELECT booking_contracts WHERE booking_id = ?
    if (s.includes("FROM booking_contracts") && s.includes("WHERE booking_id = ?")) {
      const bId = Number(params[0]);
      const row = mockContracts.find((c) => c.booking_id === bId);
      return [row ? [{ ...row }] : []];
    }

    // 4. INSERT INTO booking_contracts
    if (s.includes("INSERT INTO booking_contracts")) {
      const newId = mockContracts.length + 1;
      const [contract_code, booking_id, client_user_id, photographer_id, contract_title, package_snapshot, terms_content] = params;
      const newContract = {
        contract_id: newId,
        contract_code,
        booking_id: Number(booking_id),
        client_user_id: Number(client_user_id),
        photographer_id: Number(photographer_id),
        contract_title,
        package_snapshot,
        terms_content,
        client_signature_data: null,
        client_signed_at: null,
        photographer_signature_data: null,
        photographer_signed_at: null,
        contract_status: "draft",
        verification_hash: null,
        allow_commercial_use: 0,
        deliverable_deadline_days: 7,
        custom_clauses: null,
        created_at: new Date(),
        updated_at: new Date(),
      };
      mockContracts.push(newContract);
      return [{ insertId: newId }];
    }

    // 5. SELECT booking_contracts WHERE contract_id = ?
    if (s.includes("FROM booking_contracts") && s.includes("WHERE contract_id = ?") || s.includes("WHERE c.contract_id = ?")) {
      const cId = Number(params[0]);
      const row = mockContracts.find((c) => c.contract_id === cId);
      if (!row) return [[]];
      const pp = mockProfiles.find((p) => p.photographer_id === row.photographer_id) || {};
      return [[{ ...row, photographer_user_id: pp.user_id }]];
    }

    // 6. UPDATE booking_contracts (Sign or Terms)
    if (s.startsWith("UPDATE booking_contracts")) {
      const cId = Number(params[params.length - 1]);
      const row = mockContracts.find((c) => c.contract_id === cId);
      if (row) {
        if (s.includes("client_signature_data = ?")) {
          row.client_signature_data = params[0];
          row.client_signed_at = params[1];
          row.photographer_signature_data = params[2];
          row.photographer_signed_at = params[3];
          row.contract_status = params[4];
          row.verification_hash = params[5];
          row.allow_commercial_use = params[6];
          row.terms_content = params[7];
        } else if (s.includes("allow_commercial_use = ?")) {
          row.allow_commercial_use = params[0];
          row.deliverable_deadline_days = params[1];
          row.custom_clauses = params[2];
          row.terms_content = params[3];
        }
      }
      return [{ affectedRows: 1 }];
    }

    // 7. SELECT public contract by code
    if (s.includes("FROM booking_contracts c") && s.includes("WHERE c.contract_code = ?")) {
      const code = String(params[0]).trim();
      const c = mockContracts.find((x) => x.contract_code === code);
      if (!c) return [[]];
      const b = mockBookings.find((x) => x.booking_id === c.booking_id) || {};
      const cu = mockUsers.find((x) => x.user_id === c.client_user_id) || {};
      const pp = mockProfiles.find((x) => x.photographer_id === c.photographer_id) || {};
      const pu = mockUsers.find((x) => x.user_id === pp.user_id) || {};

      return [[{
        contract_id: c.contract_id,
        contract_code: c.contract_code,
        contract_title: c.contract_title,
        contract_status: c.contract_status,
        allow_commercial_use: c.allow_commercial_use,
        deliverable_deadline_days: c.deliverable_deadline_days,
        terms_content: c.terms_content,
        verification_hash: c.verification_hash,
        client_signed_at: c.client_signed_at,
        photographer_signed_at: c.photographer_signed_at,
        client_signature_data: c.client_signature_data,
        photographer_signature_data: c.photographer_signature_data,
        created_at: c.created_at,
        booking_code: b.booking_code,
        booking_date: b.booking_date,
        start_time: b.start_time,
        location: b.location,
        client_name: cu.full_name,
        photographer_name: pu.full_name,
      }]];
    }

    // 8. INSERT notifications
    if (s.startsWith("INSERT INTO notifications")) {
      mockNotifications.push(params);
      return [{ insertId: mockNotifications.length }];
    }

    return [[]];
  };
});

after(() => {
  db.execute = originalExecute;
});

test("contractService builds standard terms and enforces client privacy clause", () => {
  // Test trường hợp KHÔNG cho phép đăng ảnh (mặc định bảo mật tuyệt đối)
  const strictTerms = contractService.buildContractTerms({
    packageName: "Gói Kỷ Yếu VIP",
    price: 1500000,
    depositAmount: 450000,
    remainingAmount: 1050000,
    allowCommercialUse: false,
  });

  assert.match(strictTerms, /BẢO MẬT TUYỆT ĐỐI HÌNH ẢNH/);
  assert.match(strictTerms, /tuyệt đối không đăng tải lên bất kỳ trang mạng xã hội/);

  // Test trường hợp khách hàng đồng ý cho phép thợ quảng bá
  const allowedTerms = contractService.buildContractTerms({
    packageName: "Gói Kỷ Yếu VIP",
    price: 1500000,
    depositAmount: 450000,
    remainingAmount: 1050000,
    allowCommercialUse: true,
  });

  assert.match(allowedTerms, /ĐỒNG Ý cho phép Bên B/);
  assert.match(allowedTerms, /đăng tải lên Portfolio/);
});

test("contractService generates code, QR code and cryptographic verification hash", () => {
  const code = contractService.generateContractCode(101, "BK-KY01");
  assert.match(code, /^HD-\d{6}-BKKY01$/);

  const hash = contractService.calculateVerificationHash({
    contractId: 1,
    contractCode: code,
    bookingId: 101,
    clientUserId: 10,
    photographerId: 6,
    clientSignedAt: new Date("2026-11-25T10:00:00Z"),
    photographerSignedAt: new Date("2026-11-25T10:05:00Z"),
    allowCommercialUse: 0,
  });

  assert.equal(typeof hash, "string");
  assert.equal(hash.length, 64); // SHA-256 hex length

  const qrData = contractService.generateContractQrDataUrl(code);
  assert.match(qrData, /^data:image\/svg\+xml;base64,/);
});

test("getOrCreateContractByBooking rejects unauthorized third party user with HTTP 403", async () => {
  const req = createReq({
    params: { bookingId: "101" },
    auth: { userId: 99, role: "client" }, // user 99 is not party to booking 101
  });
  const res = createRes();

  await contractController.getOrCreateContractByBooking(req, res);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});

test("getOrCreateContractByBooking creates new contract for authorized client", async () => {
  const req = createReq({
    params: { bookingId: "101" },
    auth: { userId: 10, role: "client" },
  });
  const res = createRes();

  await contractController.getOrCreateContractByBooking(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.bookingId, 101);
  assert.equal(res.body.data.contractStatus, "draft");
  assert.equal(res.body.data.viewerRole, "client");
  assert.equal(res.body.data.allowCommercialUse, false); // Default strict privacy
  assert.equal(mockContracts.length, 1);
});

test("signContract allows client to sign and updates privacy preference", async () => {
  // Setup contract first
  const reqGet = createReq({ params: { bookingId: "101" }, auth: { userId: 10, role: "client" } });
  const resGet = createRes();
  await contractController.getOrCreateContractByBooking(reqGet, resGet);
  const contractId = resGet.body.data.contractId;

  // Client ký tên và chọn cho phép thợ đăng ảnh
  const fakeSig = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const reqSign = createReq({
    params: { contractId: String(contractId) },
    body: { signatureData: fakeSig, allowCommercialUse: true },
    auth: { userId: 10, role: "client" },
  });
  const resSign = createRes();

  await contractController.signContract(reqSign, resSign);
  assert.equal(resSign.statusCode, 200);
  assert.equal(resSign.body.success, true);
  assert.equal(resSign.body.data.contractStatus, "waiting_photographer");
  assert.equal(resSign.body.data.allowCommercialUse, true);
});

test("signContract by both parties sets status to fully_signed and creates SHA-256 seal", async () => {
  // Tạo hợp đồng trước
  const contract = await createSampleContract();
  const cId = String(contract.contractId);

  // 1. Client signs
  const fakeClientSig = "data:image/png;base64,CLIENT_SIGNATURE_STUB";
  const fakePhotographerSig = "data:image/png;base64,PHOTOGRAPHER_SIGNATURE_STUB";

  await contractController.signContract(
    createReq({
      params: { contractId: cId },
      body: { signatureData: fakeClientSig, allowCommercialUse: false },
      auth: { userId: 10, role: "client" },
    }),
    createRes()
  );

  // 2. Photographer signs
  const resPhoto = createRes();
  await contractController.signContract(
    createReq({
      params: { contractId: cId },
      body: { signatureData: fakePhotographerSig },
      auth: { userId: 20, role: "photographer" },
    }),
    resPhoto
  );

  assert.equal(resPhoto.statusCode, 200);
  assert.equal(resPhoto.body.data.contractStatus, "fully_signed");
  assert.equal(resPhoto.body.data.isFullySigned, true);
  assert.ok(resPhoto.body.data.verificationHash);
  assert.equal(resPhoto.body.data.verificationHash.length, 64);
});

test("updateContractTerms blocks changes when contract is fully_signed", async () => {
  const contract = await createSampleContract();
  const cId = String(contract.contractId);

  // Cả 2 bên ký để thành fully_signed
  await contractController.signContract(
    createReq({
      params: { contractId: cId },
      body: { signatureData: "data:image/png;base64,CLI" },
      auth: { userId: 10, role: "client" },
    }),
    createRes()
  );
  await contractController.signContract(
    createReq({
      params: { contractId: cId },
      body: { signatureData: "data:image/png;base64,PHO" },
      auth: { userId: 20, role: "photographer" },
    }),
    createRes()
  );

  const req = createReq({
    params: { contractId: cId },
    body: { allowCommercialUse: true },
    auth: { userId: 10, role: "client" },
  });
  const res = createRes();

  await contractController.updateContractTerms(req, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /đã hoàn tất ký kết 2 bên/);
});

test("getPublicContractByCode returns public contract without auth", async () => {
  const contract = await createSampleContract();
  const cId = String(contract.contractId);

  // Ký 2 bên
  await contractController.signContract(
    createReq({
      params: { contractId: cId },
      body: { signatureData: "data:image/png;base64,SIG1" },
      auth: { userId: 10, role: "client" },
    }),
    createRes()
  );
  await contractController.signContract(
    createReq({
      params: { contractId: cId },
      body: { signatureData: "data:image/png;base64,SIG2" },
      auth: { userId: 20, role: "photographer" },
    }),
    createRes()
  );

  const code = mockContracts[0].contract_code;
  const req = createReq({ params: { contractCode: code } });
  const res = createRes();

  await contractController.getPublicContractByCode(req, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.contractCode, code);
  assert.equal(res.body.data.isFullySigned, true);
  assert.ok(res.body.data.signatures.clientSignature);
  assert.ok(res.body.data.signatures.photographerSignature);
});
