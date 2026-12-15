/**
 * Controller: photoLocationController.js
 * Quản lý các tọa độ điểm chụp ảnh nổi tiếng (Photo Spots)
 * và tổng hợp dữ liệu bản đồ tương tác Leaflet (Điểm chụp + Nhiếp ảnh gia).
 */

const db = require("../config/db");
const weatherService = require("../services/weatherService");

// Danh mục các địa điểm gợi ý xung quanh: Quán cà phê view đẹp, Quán ăn ngon, Khu vui chơi check-in
const CURATED_POIS = [
  // === KHU VỰC HÀ NỘI (Đặc biệt dày đặc quanh Văn Miếu, Ba Đình, Hoàn Kiếm, Tây Hồ) ===
  {
    id: "cafe_hn_01",
    name: "Khafe Quán Văn Miếu",
    city: "Hà Nội",
    type: "cafe",
    typeLabel: "Quán Cà Phê",
    icon: "☕",
    category: "View cổng Văn Miếu",
    address: "26 Văn Miếu, Đống Đa, Hà Nội",
    lat: 21.0282,
    lng: 105.8355,
    coverImage: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=600&q=80",
    description: "Quán cà phê phong cách hoài cổ nhìn thẳng ra cổng Văn Miếu cổ kính, ban công lộng gió ngắm dòng người qua lại.",
    priceRange: "35k - 65k",
    rating: 4.9,
    tags: ["View đẹp", "Hoài cổ", "Sống ảo", "Văn Miếu"]
  },
  {
    id: "ent_hn_01",
    name: "Bảo Tàng Mỹ Thuật Việt Nam",
    city: "Hà Nội",
    type: "entertainment",
    typeLabel: "Khu Vui Chơi / Check-in",
    icon: "🏛️",
    category: "Bảo tàng & Nghệ thuật",
    address: "66 Nguyễn Thái Học, Điện Biên, Ba Đình, Hà Nội",
    lat: 21.0298,
    lng: 105.8335,
    coverImage: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=80",
    description: "Công trình kiến trúc Pháp cổ tráng lệ, lưu giữ kiệt tác hội họa Việt Nam. Điểm chụp ảnh áo dài và phong cách thanh lịch số 1 (cách Văn Miếu 250m).",
    priceRange: "Vé tham quan: 40k",
    rating: 4.8,
    tags: ["Pháp cổ", "Triển lãm", "Check-in", "Áo dài"]
  },
  {
    id: "food_hn_01",
    name: "Quán Ăn Ngon Phan Bội Châu",
    city: "Hà Nội",
    type: "food",
    typeLabel: "Ẩm Thực / Quán Ăn",
    icon: "🍜",
    category: "Ẩm thực 3 miền",
    address: "18 Phan Bội Châu, Cửa Nam, Hoàn Kiếm, Hà Nội",
    lat: 21.0255,
    lng: 105.8448,
    coverImage: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=600&q=80",
    description: "Biệt thự Pháp cổ phục vụ hàng trăm món ăn truyền thống đặc sản 3 miền, không gian sân vườn thoáng mát.",
    priceRange: "60k - 180k",
    rating: 4.8,
    tags: ["Bún chả", "Bánh xèo", "Đặc sản", "Sân vườn"]
  },
  {
    id: "ent_hn_02",
    name: "Hoàng Thành Thăng Long & Cột Cờ Hà Nội",
    city: "Hà Nội",
    type: "entertainment",
    typeLabel: "Khu Vui Chơi / Check-in",
    icon: "🏰",
    category: "Di sản thế giới UNESCO",
    address: "19C Hoàng Diệu, Điện Biên, Ba Đình, Hà Nội",
    lat: 21.0345,
    lng: 105.8402,
    coverImage: "https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=600&q=80",
    description: "Quần thể di tích lịch sử ngàn năm văn hiến, bãi cỏ xanh ngát, cổng Đoan Môn cổ kính chụp ảnh áo dài và kỷ yếu tuyệt mỹ.",
    priceRange: "Vé vào cổng: 30k",
    rating: 5.0,
    tags: ["Cổ kính", "UNESCO", "Hoàng Diệu", "Kỷ yếu"]
  },
  {
    id: "food_hn_02",
    name: "Phở Gia Truyền Bát Đàn",
    city: "Hà Nội",
    type: "food",
    typeLabel: "Ẩm Thực / Quán Ăn",
    icon: "🍜",
    category: "Phở bò truyền thống",
    address: "49 Bát Đàn, Cửa Đông, Hoàn Kiếm, Hà Nội",
    lat: 21.0340,
    lng: 105.8475,
    coverImage: "https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=600&q=80",
    description: "Thương hiệu phở bò gia truyền nức tiếng thủ đô từ thập niên 60, nước dùng thơm ngọt tự nhiên không mì chính.",
    priceRange: "50k - 70k",
    rating: 4.9,
    tags: ["Phở bò", "Gia truyền", "Phố Cổ", "Đặc sản"]
  },
  {
    id: "cafe_hn_02",
    name: "Loading T Cafe Chân Cầm",
    city: "Hà Nội",
    type: "cafe",
    typeLabel: "Quán Cà Phê",
    icon: "☕",
    category: "Cafe biệt thự Pháp cổ",
    address: "08 Chân Cầm, Hàng Trống, Hoàn Kiếm, Hà Nội",
    lat: 21.0305,
    lng: 105.8492,
    coverImage: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=600&q=80",
    description: "Quán cafe nép mình trong căn biệt thự Pháp cổ kính trăm năm tuổi với tường gạch đỏ, rèm hoa và hương cà phê quế thơm lừng.",
    priceRange: "40k - 70k",
    rating: 4.9,
    tags: ["Vintage", "Cà phê quế", "Pháp cổ", "Lãng mạn"]
  },
  {
    id: "cafe_hn_03",
    name: "Giảng Cafe - Cà Phê Trứng Gia Truyền",
    city: "Hà Nội",
    type: "cafe",
    typeLabel: "Quán Cà Phê",
    icon: "☕",
    category: "Cà phê trứng khai sinh 1946",
    address: "39 Nguyễn Hữu Huân, Lý Thái Tổ, Hoàn Kiếm, Hà Nội",
    lat: 21.0335,
    lng: 105.8540,
    coverImage: "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80",
    description: "Nơi khai sinh món cà phê trứng trứ danh thế giới của cụ Giảng. Kem trứng béo ngậy kết hợp cà phê đậm đà.",
    priceRange: "35k - 50k",
    rating: 4.9,
    tags: ["Cà phê trứng", "Huyền thoại", "Gia truyền", "Phố Cổ"]
  },
  {
    id: "food_hn_03",
    name: "Bún Chả Hương Liên (Bún Chả Obama)",
    city: "Hà Nội",
    type: "food",
    typeLabel: "Ẩm Thực / Quán Ăn",
    icon: "🍜",
    category: "Bún chả truyền thống",
    address: "24 Lê Văn Hưu, Phan Chu Trinh, Hai Bà Trưng, Hà Nội",
    lat: 21.0182,
    lng: 105.8542,
    coverImage: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80",
    description: "Quán bún chả nổi tiếng từng đón tiếp Tổng thống Barack Obama và đầu bếp Anthony Bourdain, chả nướng than hoa thơm nức.",
    priceRange: "50k - 85k",
    rating: 4.8,
    tags: ["Bún chả", "Obama", "Nướng than", "Đặc sản"]
  },
  {
    id: "ent_hn_03",
    name: "Phố Bích Họa Phùng Hưng",
    city: "Hà Nội",
    type: "entertainment",
    typeLabel: "Khu Vui Chơi / Check-in",
    icon: "🎨",
    category: "Phố tranh nghệ thuật vòm cầu",
    address: "Phố Phùng Hưng, Hàng Mã, Hoàn Kiếm, Hà Nội",
    lat: 21.0365,
    lng: 105.8455,
    coverImage: "https://images.unsplash.com/photo-1516726817505-f5ed825624d8?auto=format&fit=crop&w=600&q=80",
    description: "20 vòm cầu đá đường sắt cổ kính được vẽ tranh bích họa tái hiện nếp sống Hà Nội xưa. Điểm chụp street-style cực chill.",
    priceRange: "Miễn phí",
    rating: 4.7,
    tags: ["Tranh tường", "Check-in", "Street style", "Đèn lồng"]
  },
  {
    id: "cafe_hn_04",
    name: "Santorini Vibes Cafe Hồ Tây",
    city: "Hà Nội",
    type: "cafe",
    typeLabel: "Quán Cà Phê",
    icon: "☕",
    category: "Địa Trung Hải view Hồ Tây",
    address: "181 Nhật Chiêu, Nhật Tân, Tây Hồ, Hà Nội",
    lat: 21.0610,
    lng: 105.8175,
    coverImage: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=600&q=80",
    description: "Tông màu trắng xanh đặc trưng đảo Santorini Hy Lạp, ban công lộng gió ngắm trọn hoàng hôn đỏ rực buông trên mặt Hồ Tây.",
    priceRange: "45k - 80k",
    rating: 4.8,
    tags: ["Hoàng hôn", "Hồ Tây", "Santorini", "Nàng thơ"]
  },

  // === KHU VỰC TP. HỒ CHÍ MINH (Quanh Landmark 81, Quận 1, Bình Thạnh) ===
  {
    id: "cafe_hcm_01",
    name: "Blank Lounge Landmark 81",
    city: "TP. Hồ Chí Minh",
    type: "cafe",
    typeLabel: "Quán Cà Phê",
    icon: "☕",
    category: "Lounge cafe tầng 75 cao nhất",
    address: "Tầng 75-76 Landmark 81, Bình Thạnh, TP. Hồ Chí Minh",
    lat: 10.7951,
    lng: 106.7218,
    coverImage: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80",
    description: "Quán lounge cafe cao nhất Đông Nam Á với tầm nhìn 360 độ ôm trọn Sài Gòn hoa lệ và sông Sài Gòn lấp lánh ánh đèn.",
    priceRange: "150k - 350k",
    rating: 5.0,
    tags: ["Rooftop", "Skyline", "Sang trọng", "Landmark 81"]
  },
  {
    id: "ent_hcm_01",
    name: "Đài Quan Sát Landmark 81 SkyView",
    city: "TP. Hồ Chí Minh",
    type: "entertainment",
    typeLabel: "Khu Vui Chơi / Check-in",
    icon: "🎡",
    category: "Trải nghiệm mạo hiểm & ngắm cảnh",
    address: "Tầng 79-81 Landmark 81, 720A Điện Biên Phủ, Bình Thạnh, TP.HCM",
    lat: 10.7955,
    lng: 106.7220,
    coverImage: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80",
    description: "Cây cầu kính SkyTouch lơ lửng ở độ cao gần 400m, trải nghiệm trò chơi thực tế ảo nhảy dù và view ngắm thành phố vô cực.",
    priceRange: "Vé từ 300k",
    rating: 4.9,
    tags: ["Skyview", "Cầu kính", "VR", "Check-in"]
  },
  {
    id: "cafe_hcm_02",
    name: "The Running Bean Mạc Thị Bưởi",
    city: "TP. Hồ Chí Minh",
    type: "cafe",
    typeLabel: "Quán Cà Phê",
    icon: "☕",
    category: "Specialty Coffee hiện đại",
    address: "33 Mạc Thị Bưởi, Bến Nghé, Quận 1, TP. Hồ Chí Minh",
    lat: 10.7728,
    lng: 106.7025,
    coverImage: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=600&q=80",
    description: "Không gian kiến trúc tối giản châu Âu với giếng trời ngập tràn ánh sáng tự nhiên. Điểm hẹn cafe của giới sáng tạo nội thành.",
    priceRange: "65k - 120k",
    rating: 4.9,
    tags: ["Specialty", "Minimalism", "Quận 1", "Brunch"]
  },
  {
    id: "food_hcm_01",
    name: "Bánh Mì Huỳnh Hoa",
    city: "TP. Hồ Chí Minh",
    type: "food",
    typeLabel: "Ẩm Thực / Quán Ăn",
    icon: "🥖",
    category: "Bánh mì đệ nhất Sài Gòn",
    address: "26 Lê Thị Riêng, Bến Thành, Quận 1, TP. Hồ Chí Minh",
    lat: 10.7712,
    lng: 106.6925,
    coverImage: "https://images.unsplash.com/photo-1509722747041-616f39b57569?auto=format&fit=crop&w=600&q=80",
    description: "Ổ bánh mì ngập tràn 5-6 loại chả lụa, giò thủ, thịt nguội cùng pate béo ngậy trứ danh thu hút du khách quốc tế.",
    priceRange: "65k - 75k",
    rating: 4.8,
    tags: ["Bánh mì", "Pate", "Đặc sản", "Sài Gòn"]
  },
  {
    id: "ent_hcm_02",
    name: "Tàu Saigon Waterbus Ga Bạch Đằng",
    city: "TP. Hồ Chí Minh",
    type: "entertainment",
    typeLabel: "Khu Vui Chơi / Check-in",
    icon: "🚢",
    category: "Du thuyền bus sông Sài Gòn",
    address: "Bến Bạch Đằng, Tôn Đức Thắng, Bến Nghé, Quận 1, TP.HCM",
    lat: 10.7745,
    lng: 106.7068,
    coverImage: "https://images.unsplash.com/photo-1516726817505-f5ed825624d8?auto=format&fit=crop&w=600&q=80",
    description: "Chuyến tàu bus sông lướt sóng qua cầu Ba Son, ngắm nhìn Landmark 81 từ lòng sông với góc chụp hoàng hôn cực chill.",
    priceRange: "15k / lượt",
    rating: 4.9,
    tags: ["Waterbus", "Du thuyền", "Hoàng hôn", "Check-in"]
  },

  // === KHU VỰC ĐÀ LẠT ===
  {
    id: "cafe_dl_01",
    name: "Tiệm Cà Phê Túi Mơ To",
    city: "Đà Lạt",
    type: "cafe",
    typeLabel: "Quán Cà Phê",
    icon: "☕",
    category: "Vườn cúc họa mi ngắm thung lũng",
    address: "Hẻm 31 Sào Nam, Phường 11, TP. Đà Lạt",
    lat: 11.9542,
    lng: 108.4820,
    coverImage: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=600&q=80",
    description: "Nhà gỗ kính mộc mạc bên sườn đồi, vườn cúc họa mi nở rộ quanh năm và view nhìn ngắm thung lũng nhà lồng đèn lung linh về đêm.",
    priceRange: "50k - 85k",
    rating: 5.0,
    tags: ["Cúc họa mi", "Thung lũng đèn", "Nhà gỗ", "Hoàng hôn"]
  },
  {
    id: "cafe_dl_02",
    name: "Lululola Coffee+ Đồi Mây",
    city: "Đà Lạt",
    type: "cafe",
    typeLabel: "Quán Cà Phê",
    icon: "☕",
    category: "Acoustic ngắm đồi thông",
    address: "Đầu đèo Prenn, Đường 3/4, Phường 3, TP. Đà Lạt",
    lat: 11.9215,
    lng: 108.4485,
    coverImage: "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=600&q=80",
    description: "Sân khấu acoustic ngoài trời giữa rừng thông ngút ngàn, điểm ngắm hoàng hôn đỏ cam huyền ảo nhất Đà Lạt.",
    priceRange: "60k - 120k",
    rating: 4.9,
    tags: ["Acoustic", "Đồi thông", "Hoàng hôn", "Live music"]
  },
  {
    id: "food_dl_01",
    name: "Lẩu Gà Lá É Tao Ngộ",
    city: "Đà Lạt",
    type: "food",
    typeLabel: "Ẩm Thực / Quán Ăn",
    icon: "🍲",
    category: "Lẩu gà lá é ấm nồng",
    address: "Số 05 Đường 3/4, Phường 3, TP. Đà Lạt",
    lat: 11.9275,
    lng: 108.4460,
    coverImage: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80",
    description: "Nồi lẩu gà nóng hổi cay nồng vị ớt xiêm xanh và lá é the mát giữa tiết trời se lạnh của cao nguyên sương mù.",
    priceRange: "200k - 350k / nồi",
    rating: 4.8,
    tags: ["Lẩu gà", "Lá é", "Trời lạnh", "Đặc sản"]
  },

  // === KHU VỰC ĐÀ NẴNG & HỘI AN ===
  {
    id: "cafe_dn_01",
    name: "Wonderlust Bakery & Coffee",
    city: "Đà Nẵng",
    type: "cafe",
    typeLabel: "Quán Cà Phê",
    icon: "☕",
    category: "Khu phức hợp cafe mái kính",
    address: "96 Trần Phú, Hải Châu, TP. Đà Nẵng",
    lat: 16.0655,
    lng: 108.2235,
    coverImage: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=600&q=80",
    description: "Mái vòm kính đón nắng tự nhiên, kết hợp tiệm bánh ngọt châu Âu và cửa hàng thời trang sáng tạo ngay trung tâm Đà Nẵng.",
    priceRange: "40k - 80k",
    rating: 4.9,
    tags: ["Mái kính", "Bánh ngọt", "Check-in", "Trần Phú"]
  },
  {
    id: "cafe_ha_01",
    name: "Faifo Coffee Phố Cổ Hội An",
    city: "Hội An",
    type: "cafe",
    typeLabel: "Quán Cà Phê",
    icon: "☕",
    category: "Rooftop ngắm mái ngói âm dương",
    address: "130 Trần Phú, Phường Minh An, TP. Hội An",
    lat: 15.8775,
    lng: 108.3288,
    coverImage: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=600&q=80",
    description: "Sân thượng ngắm nhìn toàn cảnh mái ngói rêu phong phố cổ Hội An - góc chụp ảnh kỷ niệm kinh điển của du khách.",
    priceRange: "45k - 75k",
    rating: 5.0,
    tags: ["Rooftop", "Mái ngói", "Hội An", "Check-in"]
  },
  {
    id: "food_ha_01",
    name: "Cơm Gà Bà Buội Hội An",
    city: "Hội An",
    type: "food",
    typeLabel: "Ẩm Thực / Quán Ăn",
    icon: "🍚",
    category: "Cơm gà truyền thống từ 1955",
    address: "22 Phan Chu Trinh, Phường Minh An, TP. Hội An",
    lat: 15.8782,
    lng: 108.3295,
    coverImage: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80",
    description: "Hạt cơm vàng óng nấu từ nước luộc gà béo ngậy, thịt gà ta xé phay bóp gỏi hành tây chua ngọt đậm vị xứ Quảng.",
    priceRange: "40k - 65k",
    rating: 4.8,
    tags: ["Cơm gà", "Gia truyền", "Hội An", "Đặc sản"]
  }
];

/**
 * GET /api/photo-locations/nearby-pois
 * Quét và gợi ý tất cả các quán cà phê, quán ăn, khu vui chơi, điểm chụp xung quanh vị trí soi
 */
async function getNearbyPois(req, res) {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const radiusKm = parseFloat(req.query.radius) || 8.0;
    const filterType = (req.query.type || "all").toLowerCase();

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ success: false, message: "Tọa độ vĩ độ (lat) và kinh độ (lng) không hợp lệ." });
    }

    // Kết hợp tất cả POIs curated + FALLBACK_SPOTS (như điểm chụp đẹp)
    const combinedPois = [
      ...CURATED_POIS,
      ...FALLBACK_SPOTS.map((s) => ({
        id: `spot_${s.location_id}`,
        name: s.name,
        city: s.city,
        type: "spot",
        typeLabel: "Góc Chụp Đẹp",
        icon: "📸",
        category: s.category,
        address: s.address,
        lat: s.latitude,
        lng: s.longitude,
        coverImage: s.cover_image,
        description: s.description,
        priceRange: "Góc chụp miễn phí",
        rating: s.rating,
        tags: s.tags ? s.tags.split(",") : []
      }))
    ];

    // Tính khoảng cách thời gian thực (mét và km) từ vị trí đang soi
    const enriched = combinedPois.map((item) => {
      const distKm = calculateHaversineDistanceKm(lat, lng, item.lat, item.lng);
      const meters = Math.round((distKm ?? 999) * 1000);
      const formatted = meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`;
      return {
        ...item,
        distanceKm: distKm,
        distanceMeters: meters,
        distanceFormatted: formatted
      };
    });

    // Sắp xếp từ gần nhất đến xa nhất
    enriched.sort((a, b) => a.distanceMeters - b.distanceMeters);

    // Tính số lượng theo từng danh mục
    const counts = {
      all: enriched.length,
      cafe: enriched.filter((p) => p.type === "cafe").length,
      food: enriched.filter((p) => p.type === "food").length,
      entertainment: enriched.filter((p) => p.type === "entertainment").length,
      spot: enriched.filter((p) => p.type === "spot").length
    };

    // Lọc theo bán kính và loại hình
    let filtered = enriched.filter((p) => p.distanceKm <= radiusKm);

    // Nếu bộ lọc quá hẹp hoặc không có quán trong bán kính, mở rộng lấy 15 địa điểm gần nhất
    if (filtered.length < 5) {
      filtered = enriched.slice(0, 15);
    }

    if (filterType !== "all" && filterType !== "tất cả") {
      filtered = filtered.filter((p) => p.type === filterType);
    }

    return res.json({
      success: true,
      center: { lat, lng },
      radiusKm,
      filterType,
      total: filtered.length,
      counts,
      data: filtered
    });
  } catch (err) {
    console.error("Error in getNearbyPois:", err);
    return res.status(500).json({ success: false, message: "Lỗi tải địa điểm xung quanh." });
  }
}
const FALLBACK_SPOTS = [
  {
    location_id: 1,
    name: "Cầu Long Biên",
    city: "Hà Nội",
    category: "Vintage / Hoài niệm",
    address: "Cầu Long Biên, Hoàn Kiếm - Long Biên, Hà Nội",
    latitude: 21.0425,
    longitude: 105.8567,
    cover_image: "https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=800&q=80",
    description: "Biểu tượng lịch sử hơn 120 năm tuổi của thủ đô. Góc chụp đường ray cổ kính, hoàng hôn buông trên sông Hồng lãng mạn.",
    best_time: "06:00 - 07:30 & 16:30 - 18:00 (Golden Hour)",
    tags: "Hoàng hôn, Vintage, Áo dài, Couple, Cầu cổ",
    rating: 4.9,
    sample_photos: [
      "https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1516726817505-f5ed825624d8?auto=format&fit=crop&w=800&q=80"
    ]
  },
  {
    location_id: 2,
    name: "Hồ Tây & Bến Hàn Quốc",
    city: "Hà Nội",
    category: "Hoàng hôn / Ngoại cảnh",
    address: "Đường Nhật Chiêu / Quảng Bá, Tây Hồ, Hà Nội",
    latitude: 21.0601,
    longitude: 105.8168,
    cover_image: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80",
    description: "Không gian thoáng đãng, lộng gió với hoàng hôn cam rực rỡ nhất Hà Nội. Thích hợp chụp chân dung nàng thơ và cặp đôi.",
    best_time: "16:00 - 17:45 (Golden Hour)",
    tags: "Hoàng hôn, Nàng thơ, Cặp đôi, Cà phê view hồ",
    rating: 4.8,
    sample_photos: [
      "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80"
    ]
  },
  {
    location_id: 3,
    name: "Phố Cổ Hà Nội & Tạ Hiện",
    city: "Hà Nội",
    category: "Cổ kính / Đường phố",
    address: "Phố Tạ Hiện - Hàng Buồm, Hoàn Kiếm, Hà Nội",
    latitude: 21.0345,
    longitude: 105.8522,
    cover_image: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
    description: "Kiến trúc Pháp cổ, tường vàng rêu phong và đèn lồng lung linh về đêm. Tuyệt vời cho concept áo dài và retro.",
    best_time: "07:00 - 09:00 & 19:00 - 21:00",
    tags: "Áo dài, Retro, Phố đi bộ, Street style",
    rating: 4.9,
    sample_photos: []
  },
  {
    location_id: 4,
    name: "Bãi Đá Sông Hồng & Vườn Hoa",
    city: "Hà Nội",
    category: "Thiên nhiên / Kỷ yếu",
    address: "Ngõ 264 Âu Cơ, Nhật Tân, Tây Hồ, Hà Nội",
    latitude: 21.0772,
    longitude: 105.8341,
    cover_image: "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=800&q=80",
    description: "Thảo nguyên hoa ven sông bạt ngàn cúc họa mi, cỏ lau và cối xay gió. Điểm chụp kỷ yếu và gia đình số 1.",
    best_time: "08:00 - 10:30 & 14:30 - 17:00",
    tags: "Cúc họa mi, Cỏ lau, Kỷ yếu, Gia đình, Picnic",
    rating: 4.7,
    sample_photos: []
  },
  {
    location_id: 5,
    name: "Landmark 81 & Vinhomes Central Park",
    city: "TP. Hồ Chí Minh",
    category: "Hiện đại / Sang trọng",
    address: "208 Nguyễn Hữu Cảnh, Bình Thạnh, TP. Hồ Chí Minh",
    latitude: 10.7951,
    longitude: 106.7218,
    cover_image: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80",
    description: "Tòa tháp cao nhất Việt Nam cùng công viên ven sông 14ha. Concept thời trang hiện đại, sang chảnh và tương lai.",
    best_time: "16:00 - 19:30 (Hoàng hôn và dạ quang thành phố)",
    tags: "Skyline, Sang trọng, Fashion, Hiện đại, Night vibe",
    rating: 5.0,
    sample_photos: []
  },
  {
    location_id: 6,
    name: "Bến Bạch Đằng & Cầu Ba Son",
    city: "TP. Hồ Chí Minh",
    category: "Hoàng hôn / Ngoại cảnh",
    address: "Đường Tôn Đức Thắng, Quận 1, TP. Hồ Chí Minh",
    latitude: 10.7745,
    longitude: 106.7068,
    cover_image: "https://images.unsplash.com/photo-1516726817505-f5ed825624d8?auto=format&fit=crop&w=800&q=80",
    description: "View ngắm trọn sông Sài Gòn và bán đảo Thủ Thiêm. Cây cầu dây văng kiến trúc tuyệt đẹp cùng thuyền buồm Waterbus.",
    best_time: "16:30 - 18:00",
    tags: "Cặp đôi, Du thuyền, Saigon River, Cầu Ba Son, Sunset",
    rating: 4.8,
    sample_photos: []
  },
  {
    location_id: 7,
    name: "Bưu Điện Trung Tâm & Nhà Thờ Đức Bà",
    city: "TP. Hồ Chí Minh",
    category: "Cổ kính / Di sản",
    address: "02 Công xã Paris, Bến Nghé, Quận 1, TP. Hồ Chí Minh",
    latitude: 10.7798,
    longitude: 106.6999,
    cover_image: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80",
    description: "Kiến trúc Gothic Pháp tráng lệ giữa lòng Sài Gòn. Góc chụp chim bồ câu bay rợp trời và xe buýt 2 tầng đỏ rực.",
    best_time: "07:00 - 08:30 (Đàn bồ câu ăn sáng)",
    tags: "Bồ câu, Áo dài, Pháp cổ, Vintage Saigon",
    rating: 4.9,
    sample_photos: []
  },
  {
    location_id: 8,
    name: "Hồ Tuyền Lâm & Rừng Thông Đà Lạt",
    city: "Đà Lạt",
    category: "Thơ mộng / Thiên nhiên",
    address: "Khu du lịch Hồ Tuyền Lâm, Phường 4, TP. Đà Lạt",
    latitude: 11.9038,
    longitude: 108.4344,
    cover_image: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80",
    description: "Mặt nước phẳng như gương, sương mù bảng lảng len lỏi qua rừng thông ngút ngàn. Địa điểm chụp ảnh cưới huyền thoại.",
    best_time: "05:30 - 07:00 & 15:30 - 17:00",
    tags: "Săn mây, Rừng thông, Ảnh cưới, Thơ mộng, Sương mù",
    rating: 5.0,
    sample_photos: []
  },
  {
    location_id: 9,
    name: "Đồi Chè Cầu Đất & Tuabin Gió",
    city: "Đà Lạt",
    category: "Săn mây / Ngoại cảnh",
    address: "Thôn Cầu Đất, Xã Xuân Trường, TP. Đà Lạt",
    latitude: 11.8796,
    longitude: 108.5528,
    cover_image: "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80",
    description: "Đồi chè xanh mướt trải dài cùng những cánh quạt gió khổng lồ vươn mình đón nắng sớm bồng bềnh mây trắng.",
    best_time: "05:00 - 06:45 (Biển mây bình minh)",
    tags: "Biển mây, Cối xay gió, Đồi chè, Bình minh, Camping",
    rating: 4.9,
    sample_photos: []
  },
  {
    location_id: 10,
    name: "Cầu Vàng Bà Nà Hills",
    city: "Đà Nẵng",
    category: "Kỳ quan / Du lịch",
    address: "Sun World Ba Na Hills, Hòa Ninh, Hòa Vàng, Đà Nẵng",
    latitude: 15.9954,
    longitude: 107.9965,
    cover_image: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80",
    description: "Đôi bàn tay khổng lồ nâng đỡ dải lụa vàng giữa mây trời chốn bồng lai tiên cảnh. Top điểm check-in ấn tượng nhất.",
    best_time: "07:30 - 09:00 & 15:30 - 17:00",
    tags: "Bà Nà, Cầu Vàng, Tiên cảnh, Check-in, Mây trắng",
    rating: 5.0,
    sample_photos: []
  },
  {
    location_id: 11,
    name: "Bán Đảo Sơn Trà & Đỉnh Bàn Cờ",
    city: "Đà Nẵng",
    category: "Biển trời / Phiêu lưu",
    address: "Thọ Quang, Sơn Trà, TP. Đà Nẵng",
    latitude: 16.1215,
    longitude: 108.2778,
    cover_image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80",
    description: "Cung đường biển uốn lượn hùng vĩ, ôm trọn thành phố biển từ trên cao. Cảnh sắc biển xanh ngọc bích hòa cùng rặng dừa xanh.",
    best_time: "06:00 - 08:00 & 16:00 - 17:30",
    tags: "Biển xanh, Đèo mây, Sơn Trà, Cặp đôi, Flycam",
    rating: 4.8,
    sample_photos: []
  },
  {
    location_id: 12,
    name: "Phố Cổ Hội An & Sông Hoài",
    city: "Hội An",
    category: "Cổ kính / Hoa đăng",
    address: "Đường Bạch Đằng - Nguyễn Thái Học, TP. Hội An, Quảng Nam",
    latitude: 15.8771,
    longitude: 108.3283,
    cover_image: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=80",
    description: "Mái ngói âm dương phủ rêu, giàn hoa giấy rực hồng và những chiếc thuyền gỗ thả hoa đăng lung linh ánh nến.",
    best_time: "06:00 - 07:30 & 18:00 - 20:30 (Thả đèn hoa đăng)",
    tags: "Hoa đăng, Thuyền gỗ, Hoa giấy, Áo dài, Đèn lồng",
    rating: 5.0,
    sample_photos: []
  }
];

function calculateHaversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (!Number.isFinite(lat1) || !Number.isFinite(lon1) || !Number.isFinite(lat2) || !Number.isFinite(lon2)) {
    return null;
  }
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function normalizeSpotRow(row) {
  let samplePhotos = [];
  if (Array.isArray(row.sample_photos)) {
    samplePhotos = row.sample_photos;
  } else if (typeof row.sample_photos === "string") {
    try {
      samplePhotos = JSON.parse(row.sample_photos || "[]");
    } catch {
      samplePhotos = [];
    }
  }

  return {
    id: row.location_id,
    name: row.name,
    city: row.city,
    category: row.category,
    address: row.address,
    lat: Number(row.latitude),
    lng: Number(row.longitude),
    coverImage: row.cover_image,
    description: row.description,
    bestTime: row.best_time,
    tags: row.tags ? String(row.tags).split(",").map((t) => t.trim()).filter(Boolean) : [],
    samplePhotos,
    rating: Number(row.rating) || 4.9,
    isHot: Boolean(row.is_hot !== 0)
  };
}

/**
 * GET /api/photo-locations
 * Lấy danh sách điểm chụp với các tiêu chí lọc
 */
async function getPhotoLocations(req, res) {
  try {
    const { city, category, search, userLat, userLng } = req.query;

    let spots = [];
    try {
      const [rows] = await db.query(
        "SELECT * FROM photo_locations ORDER BY is_hot DESC, rating DESC, location_id ASC"
      );
      spots = (rows && rows.length > 0) ? rows.map(normalizeSpotRow) : FALLBACK_SPOTS.map(normalizeSpotRow);
    } catch (e) {
      spots = FALLBACK_SPOTS.map(normalizeSpotRow);
    }

    // Lọc theo thành phố
    if (city && city.trim() && city.toLowerCase() !== "all" && city.toLowerCase() !== "tất cả") {
      const c = city.trim().toLowerCase();
      spots = spots.filter((s) => s.city.toLowerCase().includes(c) || c.includes(s.city.toLowerCase()));
    }

    // Lọc theo thể loại
    if (category && category.trim() && category.toLowerCase() !== "all" && category.toLowerCase() !== "tất cả") {
      const cat = category.trim().toLowerCase();
      spots = spots.filter((s) => s.category.toLowerCase().includes(cat));
    }

    // Tìm kiếm theo từ khóa
    if (search && search.trim()) {
      const kw = search.trim().toLowerCase();
      spots = spots.filter(
        (s) =>
          s.name.toLowerCase().includes(kw) ||
          s.address.toLowerCase().includes(kw) ||
          s.description.toLowerCase().includes(kw) ||
          s.tags.some((t) => t.toLowerCase().includes(kw))
      );
    }

    // Tính khoảng cách nếu người dùng cung cấp tọa độ
    const uLat = parseFloat(userLat);
    const uLng = parseFloat(userLng);
    if (Number.isFinite(uLat) && Number.isFinite(uLng)) {
      spots.forEach((s) => {
        s.distanceKm = calculateHaversineDistanceKm(uLat, uLng, s.lat, s.lng);
      });
      spots.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    }

    // Thu thập danh sách thành phố & thể loại cho bộ lọc
    const allSpots = FALLBACK_SPOTS.map(normalizeSpotRow);
    const cities = Array.from(new Set(allSpots.map((s) => s.city)));
    const categories = Array.from(new Set(allSpots.map((s) => s.category)));

    res.json({
      success: true,
      total: spots.length,
      cities,
      categories,
      data: spots
    });
  } catch (err) {
    console.error("Error in getPhotoLocations:", err);
    res.status(500).json({ success: false, message: "Lỗi tải danh sách điểm chụp ảnh." });
  }
}

/**
 * GET /api/photo-locations/:id
 * Chi tiết điểm chụp kèm các thợ ảnh phù hợp
 */
async function getPhotoLocationDetail(req, res) {
  try {
    const locationId = parseInt(req.params.id, 10);
    let spot = null;

    try {
      const [rows] = await db.execute("SELECT * FROM photo_locations WHERE location_id = ?", [locationId]);
      if (rows && rows.length > 0) {
        spot = normalizeSpotRow(rows[0]);
      }
    } catch (e) {}

    if (!spot) {
      const found = FALLBACK_SPOTS.find((s) => s.location_id === locationId);
      if (found) spot = normalizeSpotRow(found);
    }

    if (!spot) {
      return res.status(404).json({ success: false, message: "Không tìm thấy địa điểm chụp ảnh này." });
    }

    // Tìm các nhiếp ảnh gia hoạt động cùng thành phố
    let nearbyPhotographers = [];
    try {
      const [pRows] = await db.query(`
        SELECT 
          p.photographer_id AS id,
          u.full_name AS name,
          (SELECT pp.photo_url FROM photographer_photos pp WHERE pp.photographer_id = p.photographer_id ORDER BY pp.photo_id LIMIT 1) AS avatar,
          p.location AS location,
          p.experience AS experience,
          COALESCE(d.starting_price, 500000) AS startingPrice,
          COALESCE((SELECT AVG(rating) FROM reviews WHERE photographer_id = p.photographer_id), 5.0) AS rating
        FROM photographer_profiles p
        JOIN users u ON u.user_id = p.user_id
        LEFT JOIN photographer_profile_details d ON d.photographer_id = p.photographer_id
        WHERE p.status = 'active'
        ORDER BY rating DESC
        LIMIT 6
      `);
      if (pRows && pRows.length > 0) {
        nearbyPhotographers = pRows.map((p) => ({
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          location: p.location,
          experience: p.experience,
          startingPrice: Number(p.startingPrice),
          rating: Number(p.rating).toFixed(1)
        }));
      }
    } catch (e) {}

    res.json({
      success: true,
      data: {
        ...spot,
        nearbyPhotographers
      }
    });
  } catch (err) {
    console.error("Error in getPhotoLocationDetail:", err);
    res.status(500).json({ success: false, message: "Lỗi tải thông tin chi tiết điểm chụp." });
  }
}

/**
 * GET /api/photo-locations/map-data
 * Dữ liệu bản đồ tương tác Leaflet: bao gồm Spots + Thợ ảnh geocoded
 */
async function getMapData(req, res) {
  try {
    let spots = [];
    try {
      const [rows] = await db.query("SELECT * FROM photo_locations ORDER BY is_hot DESC, rating DESC");
      spots = rows && rows.length > 0 ? rows.map(normalizeSpotRow) : FALLBACK_SPOTS.map(normalizeSpotRow);
    } catch (e) {
      spots = FALLBACK_SPOTS.map(normalizeSpotRow);
    }

    // Lấy danh sách thợ ảnh và ánh xạ tọa độ
    let photographers = [];
    try {
      const [pRows] = await db.query(`
        SELECT 
          p.photographer_id AS id,
          u.full_name AS name,
          (SELECT pp.photo_url FROM photographer_photos pp WHERE pp.photographer_id = p.photographer_id ORDER BY pp.photo_id LIMIT 1) AS avatar,
          p.location AS location,
          p.experience AS experience,
          p.gender AS gender,
          COALESCE(d.starting_price, 500000) AS price,
          COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.photographer_id = p.photographer_id), 4.9) AS rating,
          (SELECT COUNT(*) FROM reviews r WHERE r.photographer_id = p.photographer_id) AS reviewCount,
          (SELECT COUNT(*) FROM bookings b WHERE b.photographer_id = p.photographer_id AND b.status = 'completed') AS bookingCount
        FROM photographer_profiles p
        JOIN users u ON u.user_id = p.user_id
        LEFT JOIN photographer_profile_details d ON d.photographer_id = p.photographer_id
        WHERE p.status = 'active'
        LIMIT 20
      `);

      if (pRows && pRows.length > 0) {
        for (let i = 0; i < pRows.length; i++) {
          const row = pRows[i];
          const coords = await weatherService.resolveLocationCoordinates(row.location || "TP. Hồ Chí Minh");
          // Phân tán nhẹ tọa độ (offset) để các thợ cùng thành phố không bị ghim trùng khít lên nhau
          const jitterLat = ((row.id * 17) % 9 - 4) * 0.007;
          const jitterLon = ((row.id * 23) % 9 - 4) * 0.007;

          photographers.push({
            id: row.id,
            name: row.name,
            avatar: row.avatar,
            location: row.location,
            experience: row.experience,
            gender: row.gender || "Nam",
            price: Number(row.price),
            rating: Number(row.rating).toFixed(1),
            reviewCount: Number(row.reviewCount),
            bookingCount: Number(row.bookingCount),
            lat: coords.lat + jitterLat,
            lng: coords.lon + jitterLon
          });
        }
      }
    } catch (e) {}

    // Nếu CSDL chưa có thợ active hoặc MySQL chưa chạy, sinh 3 thợ mẫu đại diện
    if (photographers.length === 0) {
      photographers = [
        {
          id: 1,
          name: "Phan Văn Hải",
          avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
          location: "Hà Nội",
          experience: "Trên 3 năm",
          gender: "Nam",
          price: 800000,
          rating: "4.9",
          reviewCount: 18,
          bookingCount: 42,
          lat: 21.0315,
          lng: 105.8482
        },
        {
          id: 2,
          name: "Nguyễn Minh Đức",
          avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
          location: "TP. Hồ Chí Minh",
          experience: "5 năm",
          gender: "Nam",
          price: 1200000,
          rating: "5.0",
          reviewCount: 35,
          bookingCount: 88,
          lat: 10.7812,
          lng: 106.7025
        },
        {
          id: 3,
          name: "Lê Bảo Trâm",
          avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80",
          location: "Đà Lạt",
          experience: "4 năm",
          gender: "Nữ",
          price: 950000,
          rating: "4.9",
          reviewCount: 22,
          bookingCount: 56,
          lat: 11.9385,
          lng: 108.4492
        }
      ];
    }

    const cities = Array.from(new Set(spots.map((s) => s.city)));
    const categories = Array.from(new Set(spots.map((s) => s.category)));

    res.json({
      success: true,
      spots,
      photographers,
      cities,
      categories,
      stats: {
        totalSpots: spots.length,
        totalPhotographers: photographers.length
      }
    });
  } catch (err) {
    console.error("Error in getMapData:", err);
    res.status(500).json({ success: false, message: "Lỗi tải dữ liệu bản đồ." });
  }
}

/**
 * GET /api/photo-locations/geocode
 * Định vị tọa độ (Geocoding) khi khách hàng nhập địa chỉ muốn chụp
 */
async function geocodeAddress(req, res) {
  try {
    const address = req.query.address || req.query.q || req.query.location;
    if (!address || !address.trim()) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập địa chỉ cần định vị." });
    }

    const resolved = await weatherService.resolveLocationCoordinates(address.trim());
    return res.json({
      success: true,
      query: address.trim(),
      data: {
        name: resolved.name,
        lat: resolved.lat,
        lng: resolved.lon,
        matchedBy: resolved.matchedBy
      }
    });
  } catch (err) {
    console.error("Error in geocodeAddress:", err);
    return res.status(500).json({ success: false, message: "Lỗi định vị địa chỉ." });
  }
}

module.exports = {
  getPhotoLocations,
  getPhotoLocationDetail,
  getMapData,
  geocodeAddress,
  getNearbyPois,
  calculateHaversineDistanceKm,
  CURATED_POIS,
  FALLBACK_SPOTS
};
