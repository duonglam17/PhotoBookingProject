const assert = require("node:assert/strict");
const { test } = require("node:test");
const photoLocationController = require("../controllers/photoLocationController");

function createMockRes() {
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
    }
  };
}

test("calculateHaversineDistanceKm correctly computes geographic distances", () => {
  // Khoảng cách Hà Nội -> TP. Hồ Chí Minh khoảng ~1138 km
  const distHanoiHcm = photoLocationController.calculateHaversineDistanceKm(
    21.0285, 105.8542,
    10.8231, 106.6297
  );
  assert.ok(distHanoiHcm > 1100 && distHanoiHcm < 1200, `Khoảng cách thực tế phải ~1138km, nhận được: ${distHanoiHcm}`);

  // Cùng một điểm
  const zeroDist = photoLocationController.calculateHaversineDistanceKm(21.0285, 105.8542, 21.0285, 105.8542);
  assert.equal(zeroDist, 0);

  // Đầu vào không hợp lệ
  const invalidDist = photoLocationController.calculateHaversineDistanceKm(null, undefined, 21.0, 105.0);
  assert.equal(invalidDist, null);
});

test("getPhotoLocations returns spots with filtering, search, and proximity sorting", async () => {
  // 1. Lấy tất cả điểm chụp
  const reqAll = { query: {} };
  const resAll = createMockRes();
  await photoLocationController.getPhotoLocations(reqAll, resAll);

  assert.equal(resAll.statusCode, 200);
  assert.equal(resAll.body.success, true);
  assert.ok(resAll.body.total >= 10, "Tổng số điểm chụp phải từ 10 điểm trở lên");
  assert.ok(resAll.body.cities.includes("Hà Nội"));
  assert.ok(resAll.body.cities.includes("TP. Hồ Chí Minh"));
  assert.ok(resAll.body.cities.includes("Đà Lạt"));

  // 2. Lọc theo thành phố Hà Nội
  const reqHanoi = { query: { city: "Hà Nội" } };
  const resHanoi = createMockRes();
  await photoLocationController.getPhotoLocations(reqHanoi, resHanoi);

  assert.equal(resHanoi.statusCode, 200);
  assert.ok(resHanoi.body.data.length > 0);
  assert.ok(resHanoi.body.data.every((s) => s.city.includes("Hà Nội")));

  // 3. Tìm kiếm theo từ khóa
  const reqSearch = { query: { search: "Long Biên" } };
  const resSearch = createMockRes();
  await photoLocationController.getPhotoLocations(reqSearch, resSearch);

  assert.equal(resSearch.statusCode, 200);
  assert.ok(resSearch.body.data.some((s) => s.name.includes("Long Biên")));

  // 4. Sắp xếp khoảng cách theo tọa độ người dùng (ở Hà Nội)
  const reqNearby = { query: { userLat: "21.0285", userLng: "105.8542" } };
  const resNearby = createMockRes();
  await photoLocationController.getPhotoLocations(reqNearby, resNearby);

  assert.equal(resNearby.statusCode, 200);
  const firstSpot = resNearby.body.data[0];
  const lastSpot = resNearby.body.data[resNearby.body.data.length - 1];
  assert.ok(firstSpot.distanceKm !== undefined);
  assert.ok(firstSpot.distanceKm < 15, "Điểm chụp đầu tiên gần Hà Nội phải dưới 15km");
  assert.ok(lastSpot.distanceKm > firstSpot.distanceKm, "Điểm cuối cùng phải xa hơn điểm đầu tiên");
});

test("getPhotoLocationDetail returns spot details and handles non-existent IDs", async () => {
  // Điểm chụp ID = 1 (Cầu Long Biên)
  const reqDetail = { params: { id: "1" } };
  const resDetail = createMockRes();
  await photoLocationController.getPhotoLocationDetail(reqDetail, resDetail);

  assert.equal(resDetail.statusCode, 200);
  assert.equal(resDetail.body.success, true);
  assert.equal(resDetail.body.data.name, "Cầu Long Biên");
  assert.ok(resDetail.body.data.bestTime.includes("Golden Hour") || resDetail.body.data.bestTime.includes("06:00"));

  // ID không tồn tại
  const reqNotFound = { params: { id: "99999" } };
  const resNotFound = createMockRes();
  await photoLocationController.getPhotoLocationDetail(reqNotFound, resNotFound);

  assert.equal(resNotFound.statusCode, 404);
  assert.equal(resNotFound.body.success, false);
});

test("getMapData returns aggregated spots and photographers with geocoding", async () => {
  const reqMap = {};
  const resMap = createMockRes();
  await photoLocationController.getMapData(reqMap, resMap);

  assert.equal(resMap.statusCode, 200);
  assert.equal(resMap.body.success, true);
  assert.ok(Array.isArray(resMap.body.spots), "Phải có mảng spots");
  assert.ok(Array.isArray(resMap.body.photographers), "Phải có mảng photographers");
  assert.ok(resMap.body.spots.length >= 10);
  assert.ok(resMap.body.photographers.length > 0);

  // Đảm bảo mọi thợ ảnh đều có tọa độ hợp lệ
  resMap.body.photographers.forEach((p) => {
    assert.ok(Number.isFinite(p.lat), `Thợ ${p.name} phải có latitude hợp lệ`);
    assert.ok(Number.isFinite(p.lng), `Thợ ${p.name} phải có longitude hợp lệ`);
    assert.ok(p.price > 0);
  });
});

test("geocodeAddress correctly geocodes custom addresses and handles errors", async () => {
  // 1. Định vị Hồ Tây Hà Nội
  const reqHanoi = { query: { address: "Hồ Tây, Hà Nội" } };
  const resHanoi = createMockRes();
  await photoLocationController.geocodeAddress(reqHanoi, resHanoi);

  assert.equal(resHanoi.statusCode, 200);
  assert.equal(resHanoi.body.success, true);
  assert.ok(resHanoi.body.data.lat > 20 && resHanoi.body.data.lat < 22);
  assert.ok(resHanoi.body.data.lng > 105 && resHanoi.body.data.lng < 107);

  // 2. Định vị Landmark 81 TP.HCM
  const reqHcm = { query: { address: "Landmark 81, TP. Hồ Chí Minh" } };
  const resHcm = createMockRes();
  await photoLocationController.geocodeAddress(reqHcm, resHcm);

  assert.equal(resHcm.statusCode, 200);
  assert.equal(resHcm.body.success, true);
  assert.ok(resHcm.body.data.lat > 10 && resHcm.body.data.lat < 12);
  assert.ok(resHcm.body.data.lng > 106 && resHcm.body.data.lng < 108);

  // 3. Địa chỉ trống
  const reqEmpty = { query: {} };
  const resEmpty = createMockRes();
  await photoLocationController.geocodeAddress(reqEmpty, resEmpty);

  assert.equal(resEmpty.statusCode, 400);
  assert.equal(resEmpty.body.success, false);
});

test("getNearbyPois returns nearby cafes, food, entertainment, and spots with live distance sorting", async () => {
  // 1. Quét quanh Văn Miếu Quốc Tử Giám (21.0288, 105.8360)
  const reqVanMieu = { query: { lat: "21.0288", lng: "105.8360" } };
  const resVanMieu = createMockRes();
  await photoLocationController.getNearbyPois(reqVanMieu, resVanMieu);

  assert.equal(resVanMieu.statusCode, 200);
  assert.equal(resVanMieu.body.success, true);
  assert.ok(Array.isArray(resVanMieu.body.data), "Phải trả về mảng địa điểm");
  assert.ok(resVanMieu.body.data.length >= 5, "Quanh Văn Miếu phải có ít nhất 5 gợi ý");

  // Điểm gần nhất phải là Khafe Quán Văn Miếu (cách cổng Văn Miếu ~80-150m)
  const firstPoi = resVanMieu.body.data[0];
  assert.equal(firstPoi.name, "Khafe Quán Văn Miếu");
  assert.ok(firstPoi.distanceMeters < 200, `Khafe Quán Văn Miếu phải cách < 200m, thực tế: ${firstPoi.distanceMeters}m`);
  assert.equal(firstPoi.type, "cafe");

  // Điểm thứ hai là Bảo Tàng Mỹ Thuật Việt Nam (cách ~250m)
  const secondPoi = resVanMieu.body.data[1];
  assert.equal(secondPoi.name, "Bảo Tàng Mỹ Thuật Việt Nam");
  assert.ok(secondPoi.distanceMeters < 400, `Bảo Tàng Mỹ Thuật phải cách < 400m, thực tế: ${secondPoi.distanceMeters}m`);
  assert.equal(secondPoi.type, "entertainment");

  // Đảm bảo kết quả đã được sắp xếp tăng dần theo khoảng cách
  for (let i = 0; i < resVanMieu.body.data.length - 1; i++) {
    assert.ok(
      resVanMieu.body.data[i].distanceMeters <= resVanMieu.body.data[i + 1].distanceMeters,
      "Dữ liệu phải sắp xếp từ gần nhất đến xa nhất"
    );
  }

  // Kiểm tra bảng tổng hợp số lượng (counts)
  assert.ok(resVanMieu.body.counts);
  assert.ok(resVanMieu.body.counts.cafe > 0, "Phải có gợi ý quán cà phê");
  assert.ok(resVanMieu.body.counts.food > 0, "Phải có gợi ý quán ăn ngon");
  assert.ok(resVanMieu.body.counts.entertainment > 0, "Phải có gợi ý khu vui chơi");

  // 2. Lọc riêng quán cà phê
  const reqCafe = { query: { lat: "21.0288", lng: "105.8360", type: "cafe" } };
  const resCafe = createMockRes();
  await photoLocationController.getNearbyPois(reqCafe, resCafe);

  assert.equal(resCafe.statusCode, 200);
  assert.ok(resCafe.body.data.length > 0);
  assert.ok(resCafe.body.data.every((p) => p.type === "cafe"), "Tất cả gợi ý phải là quán cà phê");

  // 3. Lọc riêng quán ăn / ẩm thực
  const reqFood = { query: { lat: "21.0288", lng: "105.8360", type: "food" } };
  const resFood = createMockRes();
  await photoLocationController.getNearbyPois(reqFood, resFood);

  assert.equal(resFood.statusCode, 200);
  assert.ok(resFood.body.data.length > 0);
  assert.ok(resFood.body.data.every((p) => p.type === "food"), "Tất cả gợi ý phải là ẩm thực/quán ăn");

  // 4. Tọa độ không hợp lệ
  const reqInvalid = { query: { lat: "abc", lng: "xyz" } };
  const resInvalid = createMockRes();
  await photoLocationController.getNearbyPois(reqInvalid, resInvalid);

  assert.equal(resInvalid.statusCode, 400);
  assert.equal(resInvalid.body.success, false);
});
