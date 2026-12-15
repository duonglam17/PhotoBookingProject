/**
 * services/moodboardService.js
 * Thư viện Concept & Kịch bản Góc Chụp Thực Địa (Pre-Shoot Moodboard & Live Shot-List).
 * Tuyển tập các bộ sưu tập cảm hứng lấy từ Pinterest chuyên sâu cho:
 * - Ảnh cưới & Pre-Wedding (Wedding)
 * - Kỷ yếu & Lễ Tốt nghiệp (Graduation / Yearbook)
 * - Concept Nàng thơ, Cổ phục & Vintage (Concept)
 */

const PINTEREST_CONCEPTS = [
  // ================= 1. ẢNH CƯỚI & PRE-WEDDING =================
  {
    key: "wedding_korean_minimal",
    category: "wedding",
    title: "Ảnh Cưới Hàn Quốc Tối Giản & Thanh Lịch (Korean Minimalist)",
    description: "Tone màu trong trẻo, ánh sáng tự nhiên dịu nhẹ, tôn vinh cảm xúc chân thật và vẻ đẹp vượt thời gian của cô dâu chú rể.",
    colorPalette: [
      { hex: "#FDFBF7", name: "Trắng Ngà Lụa" },
      { hex: "#EFE8DE", name: "Kem Nude Pastel" },
      { hex: "#D3B89D", name: "Beige Ấm Áp" },
      { hex: "#1E2022", name: "Đen Tuxedo Sang Trọng" },
    ],
    outfitTips: "Cô dâu: Váy cưới trơn satin lụa dáng suông hoặc chữ A tối giản, tóc bới thấp cài nơ lụa. Chú rể: Tuxedo đen ve nhọn hoặc vest màu kem be. Phụ kiện: Bó hoa linh lan hoặc tulip trắng nhỏ.",
    pinterestPhotos: [
      {
        url: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80",
        caption: "Khoảnh khắc trao nhẫn tối giản phong cách Seoul Studio",
        tags: ["wedding", "korean", "minimalist"],
      },
      {
        url: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80",
        caption: "Nụ cười rạng rỡ và ánh nhìn đắm đuối tự nhiên",
        tags: ["couple", "emotion", "indoor"],
      },
      {
        url: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=800&q=80",
        caption: "Bó hoa cưới tulip trắng cầm tay tinh khôi",
        tags: ["details", "bouquet", "aesthetic"],
      },
    ],
    recommendedShots: [
      {
        title: "Cái nhìn đầu tiên (First Look)",
        category: "Cảm xúc",
        lensTip: "85mm f/1.8, khẩu độ mở lớn bắt trọn ánh mắt xúc động của chú rể khi lần đầu nhìn thấy cô dâu",
        poseTip: "Chú rể đứng quay lưng, cô dâu tiến tới đặt nhẹ tay lên vai chú rể rồi mỉm cười tự nhiên.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Nụ hôn dịu dàng dưới làn voan cưới (Under the Veil)",
        category: "Cận cảnh lãng mạn",
        lensTip: "50mm f/1.4, ánh sáng ven tóc ngược sáng mềm mại, tạo hiệu ứng mơ màng",
        poseTip: "Chú rể vén nhẹ một phần khăn voan che cả hai, ghé sát trán hoặc hôn nhẹ lên chóp mũi cô dâu.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Điệu khiêu vũ chậm trong phòng kính (Slow Dance)",
        category: "Toàn cảnh",
        lensTip: "35mm f/2.0, bắt nhịp chuyển động uyển chuyển của tà váy cưới",
        poseTip: "Chú rể một tay ôm eo, một tay nắm tay cô dâu xoay nhẹ nửa vòng theo điệu nhạc.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Cận cảnh bàn tay lồng ngón đeo nhẫn cưới (Ring Close-up)",
        category: "Chi tiết phụ kiện",
        lensTip: "85mm macro hoặc f/2.8, lấy nét chính xác vào mặt đá nhẫn cưới",
        poseTip: "Hai bàn tay đan nhẹ vào nhau đặt lên đùi hoặc tựa trên vạt áo vest của chú rể.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=400&q=80",
      },
    ],
  },
  {
    key: "wedding_sunset_boho",
    category: "wedding",
    title: "Ảnh Cưới Hoàng Hôn Bohemian & Lãng Mạn Tự Do (Sunset Boho)",
    description: "Khung cảnh ngoại cảnh đồi cỏ hoặc bờ biển lúc hoàng hôn vàng rực (Golden Hour), ngập tràn chất thơ phiêu lãng.",
    colorPalette: [
      { hex: "#C86D51", name: "Cam Cháy Hoàng Hôn" },
      { hex: "#8C503C", name: "Nâu Đất Nung" },
      { hex: "#E3C099", name: "Vàng Cát Mịn" },
      { hex: "#FAF5EE", name: "Trắng Kem Bohemian" },
    ],
    outfitTips: "Cô dâu: Váy ren boho mềm mại buông rũ, hoa cài tóc dại, chân trần trên cát/cỏ. Chú rể: Quần âu xắn gấu, sơ mi đũi mở cúc hoặc áo gile vintage.",
    pinterestPhotos: [
      {
        url: "https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=800&q=80",
        caption: "Nụ hôn ngược sáng trên đồi cỏ lúc hoàng hôn buông",
        tags: ["sunset", "boho", "outdoor"],
      },
      {
        url: "https://images.unsplash.com/photo-1469371670807-013ccf25f16a?auto=format&fit=crop&w=800&q=80",
        caption: "Bóng lưng đôi tình nhân nắm tay nhìn về phía mặt trời lặn",
        tags: ["silhouette", "golden-hour"],
      },
    ],
    recommendedShots: [
      {
        title: "Ôm ngược sáng rực rỡ lúc hoàng hôn (Golden Silhouette)",
        category: "Ngoại cảnh",
        lensTip: "85mm f/2.0, phơi sáng theo nền trời để tạo viền sáng rực rỡ quanh mái tóc và trang phục",
        poseTip: "Chú rể ôm cô dâu từ phía sau, cô dâu ngả đầu vào ngực chú rể, ánh mắt nhìn xa xăm về phía chân trời.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Bế bổng xoay tròn tà váy bay trong gió (Spinning Romance)",
        category: "Khoảnh khắc động",
        lensTip: "35mm f/2.8, tốc độ 1/500s bắt chuyển động sắc nét",
        poseTip: "Chú rể bế nhấc cô dâu lên cao và xoay tròn, cô dâu cười tươi ngửa đầu đón gió hoàng hôn.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1469371670807-013ccf25f16a?auto=format&fit=crop&w=400&q=80",
      },
    ],
  },

  // ================= 2. KỶ YẾU & TỐT NGHIỆP =================
  {
    key: "grad_cap_gown",
    category: "graduation",
    title: "Kỷ Yếu Tốt Nghiệp: Áo Cử Nhân & Bằng Tốt Nghiệp Danh Giá",
    description: "Bộ ảnh đánh dấu cột mốc tốt nghiệp đại học rực rỡ nhất: tung mũ cử nhân, ôm bằng tốt nghiệp danh giá cùng gia đình và bạn bè.",
    colorPalette: [
      { hex: "#1B365D", name: "Xanh Cử Nhân Danh Giá" },
      { hex: "#8B263E", name: "Đỏ Ruy Băng Tốt Nghiệp" },
      { hex: "#D4AF37", name: "Vàng Kim Vinh Danh" },
      { hex: "#FFFFFF", name: "Trắng Sơ Mi Tinh Khôi" },
    ],
    outfitTips: "Áo thụng cử nhân phẳng phiu, mũ tốt nghiệp gắn tua rua đúng vị trí, hoa hướng dương hoặc baby trắng, cuộn bằng tốt nghiệp buộc nơ đỏ.",
    pinterestPhotos: [
      {
        url: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=800&q=80",
        caption: "Tung mũ cử nhân chúc mừng khoảnh khắc tốt nghiệp",
        tags: ["graduation", "cap-throw", "celebration"],
      },
      {
        url: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=800&q=80",
        caption: "Nụ cười rạng ngời cùng bó hoa hướng dương tốt nghiệp",
        tags: ["portrait", "sunflower", "diploma"],
      },
    ],
    recommendedShots: [
      {
        title: "Tung mũ cử nhân lên bầu trời xanh (The Cap Toss)",
        category: "Khoảnh khắc huyền thoại",
        lensTip: "24mm hoặc 35mm, chụp liên tục (Continuous Burst) tốc độ 1/1000s từ góc máy thấp",
        poseTip: "Đứng thẳng ngước nhìn lên cao, tay vung ném chiếc mũ cử nhân lên trời kèm nụ cười rạng rỡ nhất.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Chân dung ôm bằng tốt nghiệp & bó hoa hướng dương",
        category: "Chân dung cá nhân",
        lensTip: "85mm f/2.0, xóa phông nhẹ nền giảng đường đại học",
        poseTip: "Ôm cuộn bằng tốt nghiệp trước ngực, tay kia cầm bó hoa, ánh mắt tự tin nhìn thẳng ống kính.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Khoác vai sải bước cùng hội bạn thân (Squad Walk)",
        category: "Ảnh nhóm",
        lensTip: "35mm f/2.8, chụp toàn cảnh 4-6 người vừa đi vừa cười nói tự nhiên",
        poseTip: "Nhóm bạn khoác vai nhau sải bước hướng về phía ống kính, tay cầm mũ vẫy nhẹ.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Bắn pháo giấy màu & Nụ cười vỡ òa",
        category: "Hiệu ứng đạo cụ",
        lensTip: "50mm f/2.0, tốc độ 1/800s bắt từng dải ruy băng giấy lấp lánh",
        poseTip: "Cả nhóm cùng đếm 1-2-3 vặn pháo giấy, giơ tay reo hò chúc mừng.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=400&q=80",
      },
    ],
  },
  {
    key: "grad_aodai_retro",
    category: "graduation",
    title: "Thanh Xuân Vườn Trường & Áo Dài Trắng Nữ Sinh (Nostalgic Campus)",
    description: "Bộ ảnh kỷ niệm thời học sinh / sinh viên trong veo dưới tán cây bàng, bậu cửa sổ giảng đường và tà áo dài truyền thống thướt tha.",
    colorPalette: [
      { hex: "#F8F9FA", name: "Trắng Tinh Khôi Áo Dài" },
      { hex: "#4A6B53", name: "Xanh Lá Bàng Sân Trường" },
      { hex: "#C0392B", name: "Đỏ Phượng Vĩ Kỷ Niệm" },
      { hex: "#F39C12", name: "Vàng Nắng Film Ấm Áp" },
    ],
    outfitTips: "Nữ: Áo dài trắng nữ sinh, giày cao gót nude hoặc bata trắng, tóc buông tự nhiên hoặc tết lệch. Nam: Sơ mi trắng thắt cà vạt, quần tây đen.",
    pinterestPhotos: [
      {
        url: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80",
        caption: "Nụ cười thanh xuân tươi trẻ dưới tán cây sân trường",
        tags: ["school", "youth", "friends"],
      },
      {
        url: "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=800&q=80",
        caption: "Góc nghiêng ánh nắng tựa bậu cửa sổ lớp học",
        tags: ["portrait", "window-light", "aodai"],
      },
    ],
    recommendedShots: [
      {
        title: "Dắt xe đạp giỏ hoa cúc họa mi dưới bóng cây rợp nắng",
        category: "Ngoại cảnh sân trường",
        lensTip: "50mm f/1.8, bắt tia nắng rọi qua kẽ lá xuống tà áo dài",
        poseTip: "Một tay giữ ghi-đông xe đạp, một tay khẽ chạm giỏ hoa, bước đi chậm rãi mỉm cười.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Ngồi bậu cửa sổ giảng đường viết cuốn sổ lưu bút",
        category: "Nội cảnh lớp học",
        lensTip: "85mm f/2.0, ánh sáng tự nhiên một bên cửa sổ chiếu nhẹ vào góc mặt",
        poseTip: "Ngồi nghiêng bên khung cửa gỗ, chăm chú nắn nót viết từng dòng lưu bút trên trang sổ.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Tung tà áo dài trong gió & Nụ cười góc nghiêng 45 độ",
        category: "Chân dung nghệ thuật",
        lensTip: "85mm f/1.8, chụp góc nghiêng bán thân",
        poseTip: "Gió thổi nhẹ làm bay tà áo, tay khẽ vén lọn tóc mai ra sau tai, ánh mắt nhìn xa xăm tươi vui.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=400&q=80",
      },
    ],
  },

  // ================= 3. CONCEPT NÀNG THƠ & CỔ PHỤC =================
  {
    key: "concept_muse_fairy",
    category: "concept",
    title: "Concept Nàng Thơ Vườn Hoa Cổ Tích (Ethereal Garden Fairy)",
    description: "Phong cách mộng mơ, bay bổng giữa vườn hoa đồng nội ngập tràn nắng mai và sắc hoa pastel dịu dàng.",
    colorPalette: [
      { hex: "#F4F1EA", name: "Trắng Voan Bay Bổng" },
      { hex: "#F2C4CE", name: "Hồng Phấn Mộng Mơ" },
      { hex: "#A3B899", name: "Xanh Sage Rêu Phong" },
      { hex: "#E8DCB9", name: "Vàng Nhạt Nắng Sớm" },
    ],
    outfitTips: "Váy công chúa nhiều tầng voan bồng bềnh, tone hồng nhạt hoặc trắng kem. Trang điểm má hồng tàn nhang lấp lánh (glitter freckles), hoa tươi cài tóc.",
    pinterestPhotos: [
      {
        url: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80",
        caption: "Nàng thơ trong trẻo tựa thiên thần giữa cánh đồng hoa",
        tags: ["fairy", "muse", "flowers"],
      },
      {
        url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
        caption: "Góc nhìn cận cảnh bắt trọn làn mi và đôi mắt sâu lắng",
        tags: ["close-up", "glitter", "editorial"],
      },
    ],
    recommendedShots: [
      {
        title: "Nằm giữa thảm hoa ngước nhìn ống kính từ trên cao",
        category: "Top-Down Angle",
        lensTip: "35mm hoặc 50mm, góc chụp vuông góc từ trên đỉnh đầu xuống (Top-down Flatlay)",
        poseTip: "Tóc xõa tròn trên thảm cỏ rắc những cánh hoa rơi, hai tay ôm nhẹ trước ngực, ánh mắt mơ màng.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Bóng phản chiếu huyền ảo qua chiếc gương cổ giữa vườn",
        category: "Sáng tạo nghệ thuật",
        lensTip: "50mm f/1.4, bắt điểm nét vào khuôn mặt phản chiếu trong mặt gương",
        poseTip: "Đặt gương nghiêng phản chiếu bầu trời xanh và khuôn mặt nàng thơ cúi nhìn vào gương.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
      },
    ],
  },
  {
    key: "concept_vietnam_heritage",
    category: "concept",
    title: "Việt Phục Cổ Truyền: Áo Nhật Bình & Áo Tấc Quý Phái",
    description: "Đậm đà bản sắc văn hóa Việt Nam với trang phục Cung đình Huế / Cổ phục thời Nguyễn trang trọng, uy nghi.",
    colorPalette: [
      { hex: "#B3261E", name: "Đỏ Son Cung Đình" },
      { hex: "#DAA520", name: "Vàng Hoàng Gia Gấm Thêu" },
      { hex: "#008080", name: "Xanh Ngọc Bích" },
      { hex: "#E6E1DC", name: "Màu Ngà Cổ Kính" },
    ],
    outfitTips: "Áo Nhật Bình ngũ thân tay chẽn hoặc Áo Tấc thêu họa tiết phụng loan, khăn vấn nhung đen, quạt trầm hương, hài thêu hoa văn cổ.",
    pinterestPhotos: [
      {
        url: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=80",
        caption: "Nét đài các Việt phục bên hiên nhà cổ rêu phong",
        tags: ["vietnam", "heritage", "traditional"],
      },
    ],
    recommendedShots: [
      {
        title: "E ấp nửa khuôn mặt sau chiếc quạt trầm hương",
        category: "Cổ phục thần thái",
        lensTip: "85mm f/2.0, lấy nét vào ánh mắt sắc sảo đài các",
        poseTip: "Một tay cầm quạt nâng nhẹ che nửa cằm, ánh nhìn thanh tao nhẹ nhàng hướng sang bên.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=400&q=80",
      },
      {
        title: "Tà áo ngũ thân uy nghi bước trên thềm đá cổ",
        category: "Toàn cảnh trang phục",
        lensTip: "35mm f/2.8, bắt trọn kiến trúc cổng tam quan hoặc tường gạch rêu phong",
        poseTip: "Hai tay đan chéo cung kính trước bụng, bước đi chậm rãi giữ tà áo ngay ngắn.",
        referencePhotoUrl: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=400&q=80",
      },
    ],
  },
];

/**
 * Từ điển các góc chụp & hình ảnh cảm hứng Pinterest theo từ khóa thông dụng
 */
const PINTEREST_KEYWORD_DICTIONARY = [
  {
    keywords: ["ngang người", "bán thân", "nửa người", "waist", "half body", "ngang"],
    title: "Góc chụp ngang người / Bán thân (Waist-Up Portrait)",
    category: "Bố cục nửa người",
    lensTip: "50mm hoặc 85mm f/2.0, bắt bố cục nửa người tôn vinh đường nét trang phục và biểu cảm",
    poseTip: "Đứng nghiêng 3/4 góc người, một tay đặt nhẹ ngang eo hoặc cầm phụ kiện bó hoa, mắt nhìn nghiêng tự nhiên.",
    photoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
    tags: ["waist-up", "portrait", "aesthetic"],
  },
  {
    keywords: ["cận cảnh", "cận mặt", "chân dung", "nụ cười", "close-up", "mặt", "eyes"],
    title: "Chân dung cận cảnh gương mặt & Nụ cười tỏa nắng (Close-up)",
    category: "Cận cảnh cảm xúc",
    lensTip: "85mm f/1.8, khẩu độ mở lớn xóa phông mịn màng, bắt nét chính xác vào ánh mắt",
    poseTip: "Nghiêng đầu nhẹ, tay khẽ chạm cằm hoặc vén lọn tóc mai, ánh mắt có hồn nhìn thẳng hoặc cười tươi.",
    photoUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80",
    tags: ["close-up", "smile", "portrait"],
  },
  {
    keywords: ["ngược sáng", "hoàng hôn", "sunset", "golden hour", "chân trời", "chiều"],
    title: "Góc chụp ngược sáng hoàng hôn rực rỡ (Golden Hour Silhouette)",
    category: "Ánh sáng nghệ thuật",
    lensTip: "85mm f/2.0, phơi sáng theo viền tóc vàng óng, bắt tia nắng ấm áp",
    poseTip: "Quay lưng về phía mặt trời lặn, xoay nửa người nhìn lại máy ảnh hoặc ngửa đầu đón gió hoàng hôn.",
    photoUrl: "https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&w=800&q=80",
    tags: ["sunset", "golden-hour", "backlight"],
  },
  {
    keywords: ["toàn cảnh", "toàn thân", "sải bước", "full body", "dáng đi", "toàn"],
    title: "Góc chụp toàn thân sải bước tự nhiên (Full Body Walk)",
    category: "Toàn cảnh tôn dáng",
    lensTip: "35mm f/2.8, bắt trọn từ đầu đến chân kết hợp hài hòa bối cảnh không gian",
    poseTip: "Sải bước nhẹ nhàng, một chân trước một chân sau tạo dáng thon dài, tà váy/áo bay nhẹ.",
    photoUrl: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80",
    tags: ["full-body", "walking", "outdoor"],
  },
  {
    keywords: ["áo dài", "nữ sinh", "học sinh", "sân trường", "trường", "lưu bút"],
    title: "Tạo dáng áo dài trắng thướt tha sân trường (White Ao Dai)",
    category: "Kỷ yếu thanh xuân",
    lensTip: "50mm f/1.8, góc nghiêng đón gió thổi bay tà áo dưới tán cây rợp nắng",
    poseTip: "Hai tay khẽ nắm trước bụng hoặc ôm cuốn sổ lưu bút/bó hoa, bước đi uyển chuyển mỉm cười.",
    photoUrl: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80",
    tags: ["aodai", "school", "youth"],
  },
  {
    keywords: ["mũ", "tốt nghiệp", "cử nhân", "bằng", "tung mũ", "grad"],
    title: "Tung mũ cử nhân chúc mừng khoảnh khắc tốt nghiệp (Cap Toss)",
    category: "Khoảnh khắc cử nhân",
    lensTip: "24-35mm góc rộng từ dưới lên, tốc độ 1/1000s bắt mũ cử nhân bay trên không",
    poseTip: "Cầm mũ cử nhân vung cao lên bầu trời, ngửa mặt cười rạng rỡ ăn mừng cùng bạn bè.",
    photoUrl: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=800&q=80",
    tags: ["graduation", "cap-throw", "celebration"],
  },
  {
    keywords: ["cưới", "voan", "váy cưới", "cô dâu", "chú rể", "nhẫn", "wedding", "first look"],
    title: "Nụ hôn dịu dàng dưới làn voan cưới (Under the Veil)",
    category: "Cặp đôi lãng mạn",
    lensTip: "50mm f/1.4, ánh sáng ven tóc ngược sáng mềm mại phủ qua làn voan",
    poseTip: "Khăn voan phủ qua cả hai, chú rể ghé sát thì thầm hoặc hôn nhẹ lên chóp mũi cô dâu.",
    photoUrl: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80",
    tags: ["wedding", "veil", "romance"],
  },
  {
    keywords: ["hoa", "đồng nội", "nàng thơ", "vườn", "tiên", "fairy", "muse"],
    title: "Tương tác với hoa đồng nội phong cách nàng thơ (Garden Fairy)",
    category: "Nàng thơ mộng mơ",
    lensTip: "85mm f/2.0, tiền cảnh mờ ảo qua những cánh hoa rung rinh",
    poseTip: "Cầm cành hoa che nhẹ nửa khuôn mặt hoặc nâng niu đóa hoa trước ngực, ánh mắt mơ màng.",
    photoUrl: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=800&q=80",
    tags: ["flowers", "fairy", "aesthetic"],
  },
  {
    keywords: ["cổ phục", "nhật bình", "quạt", "áo tấc", "cố đô", "huế", "heritage"],
    title: "E ấp nửa khuôn mặt sau chiếc quạt trầm hương (Imperial Heritage)",
    category: "Cổ phục quý phái",
    lensTip: "85mm f/2.0, lấy nét vào ánh mắt sắc sảo đài các và hoa văn gấm thêu",
    poseTip: "Cầm quạt nâng nhẹ che nửa cằm, ánh nhìn thanh tao nhẹ nhàng hướng sang bên.",
    photoUrl: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=80",
    tags: ["heritage", "vietnam", "traditional"],
  },
  {
    keywords: ["phố", "đường phố", "ngoại cảnh", "street", "cafe", "cà phê"],
    title: "Sải bước trên phố cổ & Quán cà phê hoài niệm (Urban Street Style)",
    category: "Ngoại cảnh đường phố",
    lensTip: "35mm f/2.0 bắt trọn chuyển động và kiến trúc đô thị xung quanh",
    poseTip: "Cầm ly cà phê bước đi tự nhiên, mắt nhìn ngắm phố phường, môi mỉm cười nhẹ.",
    photoUrl: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80",
    tags: ["street", "cafe", "outdoor"],
  },
  {
    keywords: ["studio", "phông trơn", "tối giản", "chân dung studio", "indoor", "trong nhà"],
    title: "Chân dung studio tối giản phông trơn nghệ thuật (Minimalist Studio)",
    category: "Studio chuyên nghiệp",
    lensTip: "85mm f/2.8, ánh sáng strobe softbox dịu nhẹ tạo bóng đổ sắc sảo",
    poseTip: "Ngồi tựa ghế cao, tay chống cằm nhẹ nhàng, ánh mắt nhìn thẳng máy ảnh đầy thần thái.",
    photoUrl: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=800&q=80",
    tags: ["studio", "portrait", "minimalist"],
  },
];

/**
 * Tìm kiếm ảnh & kịch bản góc chụp Pinterest theo từ khóa hoặc ghi chú của khách hàng
 */
function matchPinterestInspirationByKeyword(rawText = "") {
  const clean = String(rawText || "").toLowerCase().trim();
  if (!clean) {
    return PINTEREST_KEYWORD_DICTIONARY[0];
  }

  for (const item of PINTEREST_KEYWORD_DICTIONARY) {
    if (item.keywords.some((kw) => clean.includes(kw))) {
      return item;
    }
  }

  // Fallback nếu không khớp chính xác
  return {
    keywords: [clean],
    title: `Góc chụp cảm hứng: ${rawText.trim()}`,
    category: "Góc chụp theo ghi chú",
    lensTip: "50mm hoặc 85mm f/1.8, bắt nét tự nhiên theo yêu cầu của khách",
    poseTip: `Tạo dáng theo ý tưởng ghi chú: "${rawText.trim()}". Giữ nét tự nhiên và tương tác ăn ý.`,
    photoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
    tags: ["custom", "inspiration"],
  };
}

/**
 * Trích xuất danh sách các góc chụp cảm hứng Pinterest từ ghi chú của đơn đặt lịch và ảnh chỉnh sửa
 * @param {string|object} notesRaw - Ghi chú từ booking.notes (có thể là chuỗi hoặc JSON)
 * @param {Array} galleryNotes - Danh sách các ghi chú từ client_gallery_photos
 * @returns {Array} Danh sách các shot được gợi ý kèm ảnh Pinterest
 */
function extractInspirationsFromNotes(notesRaw, galleryNotes = []) {
  const extractedPhrases = new Set();

  // 1. Phân tích notesRaw từ đơn đặt lịch (hỗ trợ cả JSON và text)
  if (notesRaw) {
    if (typeof notesRaw === "string") {
      try {
        const parsed = JSON.parse(notesRaw);
        if (parsed.title) extractedPhrases.add(parsed.title);
        if (parsed.description) extractedPhrases.add(parsed.description);
        if (parsed.note) extractedPhrases.add(parsed.note);
        if (Array.isArray(parsed.addOns)) {
          parsed.addOns.forEach((a) => extractedPhrases.add(a));
        }
      } catch {
        // Plain text: tách theo dấu phẩy, chấm, gạch đầu dòng, xuống dòng
        notesRaw
          .split(/[\n,;.\-+]+/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 3)
          .forEach((phrase) => extractedPhrases.add(phrase));
      }
    } else if (typeof notesRaw === "object") {
      if (notesRaw.title) extractedPhrases.add(notesRaw.title);
      if (notesRaw.description) extractedPhrases.add(notesRaw.description);
      if (notesRaw.note) extractedPhrases.add(notesRaw.note);
    }
  }

  // 2. Phân tích galleryNotes từ trang chọn ảnh / showcase
  if (Array.isArray(galleryNotes)) {
    galleryNotes.forEach((item) => {
      const noteStr = typeof item === "string" ? item : (item.edit_note || item.caption || "");
      if (noteStr && typeof noteStr === "string") {
        noteStr
          .split(/[\n,;.\-+]+/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 3)
          .forEach((phrase) => extractedPhrases.add(phrase));
      }
    });
  }

  const resultShots = [];
  const seenCategories = new Set();

  for (const phrase of extractedPhrases) {
    const matched = matchPinterestInspirationByKeyword(phrase);
    if (matched && !seenCategories.has(matched.category)) {
      seenCategories.add(matched.category);
      resultShots.push({
        title: matched.title,
        category: matched.category,
        lensTip: matched.lensTip,
        poseTip: matched.poseTip,
        referencePhotoUrl: matched.photoUrl,
        fromNote: phrase,
      });
    }
  }

  return resultShots;
}

const { externalApiCache } = require("./cacheService");

/**
 * Trích xuất ảnh gốc HD và tiêu đề từ liên kết Pinterest (hỗ trợ pin URL, pin.it shortlink, v.v.)
 * Có bộ nhớ đệm TTL 30 phút và timeout 4 giây cho các lời gọi mạng ngoài.
 * @param {string} rawUrl - Link Pinterest do người dùng nhập
 * @returns {Promise<object>} Dữ liệu ảnh { success: boolean, photoUrl, title, lensTip, poseTip, ... }
 */
async function extractPinterestImage(rawUrl = "") {
  const url = String(rawUrl || "").trim();
  if (!url) return { success: false };

  // Kiểm tra xem có phải là link Pinterest không
  const isPinterestUrl = url.includes("pinterest.com/pin/") || url.includes("pin.it/") || url.includes("pinterest.");
  if (!isPinterestUrl) {
    return { success: false };
  }

  const cacheKey = `pinterest:${url}`;
  const cached = externalApiCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    let targetUrl = url;
    // Xử lý link rút gọn pin.it
    if (targetUrl.includes("pin.it/")) {
      try {
        const headRes = await fetch(targetUrl, {
          method: "HEAD",
          redirect: "follow",
          signal: AbortSignal.timeout(4000),
        });
        if (headRes && headRes.url) {
          targetUrl = headRes.url;
        }
      } catch (e) {
        // Tiếp tục với targetUrl ban đầu
      }
    }

    // Gọi oEmbed API chính thức của Pinterest
    const oembedUrl = `https://www.pinterest.com/oembed.json?url=${encodeURIComponent(targetUrl)}`;
    const oRes = await fetch(oembedUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)",
      },
      signal: AbortSignal.timeout(4000),
    });

    if (oRes.ok) {
      const oJson = await oRes.json();
      if (oJson && oJson.thumbnail_url) {
        // Nâng cấp độ phân giải từ 236x lên 736x để ảnh nét căng chuẩn HD
        const hdPhotoUrl = oJson.thumbnail_url.replace("/236x/", "/736x/");
        let title = (oJson.title && oJson.title.trim()) || "";
        let extractedContent = "";
        const extractedTagsSet = new Set(["pinterest"]);

        // Lấy thêm tiêu đề đầy đủ, mô tả nội dung và từ khóa tag từ HTML meta của Pinterest
        try {
          const htmlRes = await fetch(targetUrl, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            },
            signal: AbortSignal.timeout(4000),
          });
          if (htmlRes.ok) {
            const html = await htmlRes.text();
            const fullTitleMatch = html.match(/<title>([^<]+)<\/title>/i) || html.match(/<meta property="og:title" content="([^"]+)"/i);
            if (fullTitleMatch && fullTitleMatch[1]) {
              const rawFullTitle = fullTitleMatch[1].trim();
              const parts = rawFullTitle.split("|").map((p) => p.trim()).filter(Boolean);
              if (!title && parts[0]) {
                title = parts[0];
              }
              if (parts.length > 1) {
                extractedContent = parts.slice(1).join(" · ");
                parts.slice(1).join(",").split(/[,;]+/).forEach((tag) => {
                  const cleanTag = tag.trim();
                  if (cleanTag && cleanTag.length >= 2) extractedTagsSet.add(cleanTag);
                });
              }
            }

            const descMatch = html.match(/<meta property="og:description" content="([^"]+)"/i) ||
                              html.match(/<meta name="description" content="([^"]+)"/i);
            if (descMatch && descMatch[1]) {
              const cleanDesc = descMatch[1].trim();
              if (cleanDesc && !cleanDesc.toLowerCase().includes("discover recipes, home ideas")) {
                extractedContent = extractedContent ? `${extractedContent} — ${cleanDesc}` : cleanDesc;
              }
            }
          }
        } catch {}

        if (!title) {
          title = oJson.author_name ? `Ý tưởng Pinterest (${oJson.author_name})` : "Ý tưởng cảm hứng Pinterest";
        }

        // Tự động tìm gợi ý góc chụp & máy ảnh tương ứng với tiêu đề ảnh
        const matched = matchPinterestInspirationByKeyword(`${title} ${extractedContent}`);
        (matched.tags || []).forEach((t) => extractedTagsSet.add(t));

        const finalContent = extractedContent || `${matched.poseTip} (${matched.lensTip})`;

        const extracted = {
          success: true,
          photoUrl: hdPhotoUrl,
          thumbnailUrl: oJson.thumbnail_url,
          title,
          extractedContent: finalContent,
          category: matched.category || "Theo link Pinterest",
          lensTip: matched.lensTip || "50mm hoặc 85mm f/1.8",
          poseTip: matched.poseTip || `Tạo dáng theo ý tưởng ảnh Pinterest: "${title}". Giữ phong thái tự nhiên.`,
          author: oJson.author_name || "",
          sourceUrl: targetUrl,
          tags: Array.from(extractedTagsSet).slice(0, 8),
        };
        externalApiCache.set(cacheKey, extracted, 30 * 60 * 1000);
        return extracted;
      }
    }
  } catch (err) {
    console.warn("Lỗi trích xuất ảnh Pinterest:", err.message);
  }

  // Fallback nếu không kết nối được đến Pinterest
  const matched = matchPinterestInspirationByKeyword(url);
  return {
    success: false,
    photoUrl: matched.photoUrl,
    title: "Góc chụp cảm hứng Pinterest",
    extractedContent: `${matched.poseTip} (${matched.lensTip})`,
    category: matched.category,
    lensTip: matched.lensTip,
    poseTip: matched.poseTip,
    author: "",
    sourceUrl: url,
    tags: matched.tags || ["pinterest"],
  };
}

/**
 * Đánh giá độ phù hợp của ảnh/nội dung lọc từ Pinterest với Tên chủ đề Moodboard trên thang điểm 10
 * @param {string} themeName - Tên chủ đề Admin đặt cho Moodboard
 * @param {object} extracted - Dữ liệu lọc được từ Pinterest
 * @returns {{ suitabilityScore: number, scoreReason: string }}
 */
function evaluatePinterestSuitability(themeName = "", extracted = {}) {
  let score = extracted && extracted.success ? 5.0 : 3.5;

  const photoUrl = String(extracted.photoUrl || "");
  if (photoUrl.includes("i.pinimg.com/736x/") || photoUrl.includes("originals")) {
    score += 1.5;
  } else if (photoUrl.startsWith("http")) {
    score += 0.8;
  }

  const contentBlob = `${extracted.title || ""} ${extracted.extractedContent || ""} ${(extracted.tags || []).join(" ")}`.toLowerCase();
  if ((extracted.extractedContent || "").length > 15 && (extracted.tags || []).length >= 2) {
    score += 1.0;
  }

  const cleanTheme = String(themeName || "").toLowerCase().trim();
  if (cleanTheme) {
    const tokens = cleanTheme
      .split(/[\s,.\-_/|]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);

    if (tokens.length > 0) {
      const matchedTokens = tokens.filter((t) => contentBlob.includes(t));
      const overlapRatio = matchedTokens.length / tokens.length;
      score += overlapRatio * 2.5;
    } else {
      score += 1.2;
    }
  } else {
    score += 1.2;
  }

  const clamped = Math.min(10, Math.max(1, Math.round(score * 10) / 10));
  let levelLabel = "Khá phù hợp";
  if (clamped >= 9.0) levelLabel = "Xuất sắc, rất phù hợp";
  else if (clamped >= 8.0) levelLabel = "Rất phù hợp";
  else if (clamped < 6.5) levelLabel = "Cần tinh chỉnh thêm chủ đề";

  return {
    suitabilityScore: clamped,
    scoreReason: `${levelLabel} (${clamped}/10): ${extracted.success ? "Ảnh HD gốc từ Pinterest" : "Ảnh tham khảo"} · Nội dung & từ khóa đồng bộ với chủ đề.`,
  };
}

/**
 * Lấy danh sách tất cả Concept Pinterest mẫu
 */
function getAllConcepts(category = null) {
  if (category && category !== "all") {
    return PINTEREST_CONCEPTS.filter((c) => c.category === category);
  }
  return PINTEREST_CONCEPTS;
}

/**
 * Tìm concept theo mã key
 */
function getConceptByKey(key) {
  return PINTEREST_CONCEPTS.find((c) => c.key === key) || null;
}

module.exports = {
  PINTEREST_CONCEPTS,
  PINTEREST_KEYWORD_DICTIONARY,
  matchPinterestInspirationByKeyword,
  extractInspirationsFromNotes,
  extractPinterestImage,
  evaluatePinterestSuitability,
  getAllConcepts,
  getConceptByKey,
};
