const express = require("express");
const photoLocationController = require("../controllers/photoLocationController");

const router = express.Router();

// Dữ liệu bản đồ tương tác (Spots + Photographers)
router.get("/map-data", photoLocationController.getMapData);

// Định vị địa chỉ tùy ý người dùng nhập
router.get("/geocode", photoLocationController.geocodeAddress);

// Quét các quán cà phê, quán ăn, khu vui chơi xung quanh vị trí soi
router.get("/nearby-pois", photoLocationController.getNearbyPois);

// Danh sách điểm chụp có filter
router.get("/", photoLocationController.getPhotoLocations);

// Chi tiết điểm chụp
router.get("/:id", photoLocationController.getPhotoLocationDetail);

module.exports = router;
