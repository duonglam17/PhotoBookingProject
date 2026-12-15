const db = require("../config/db");

async function runAutoMigration() {
  try {
    // 1. Bảng cấu hình thanh toán của thợ
    await db.execute(`
      CREATE TABLE IF NOT EXISTS photographer_payment_settings (
        photographer_id INT NOT NULL,
        deposit_percent DECIMAL(5,2) NOT NULL DEFAULT 30.00,
        bank_transfer_enabled TINYINT(1) NOT NULL DEFAULT 0,
        bank_code VARCHAR(10) NULL,
        bank_name VARCHAR(120) NULL,
        bank_account_number VARCHAR(34) NULL,
        bank_account_name VARCHAR(120) NULL,
        momo_enabled TINYINT(1) NOT NULL DEFAULT 0,
        momo_phone VARCHAR(20) NULL,
        momo_account_name VARCHAR(120) NULL,
        cash_enabled TINYINT(1) NOT NULL DEFAULT 1,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (photographer_id),
        CONSTRAINT fk_photographer_payment_settings_profile
          FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {
    // Đã tồn tại hoặc bỏ qua
  }

  try {
    // 2. Bảng tin nhắn chat
    await db.execute(`
      CREATE TABLE IF NOT EXISTS booking_messages (
        message_id INT NOT NULL AUTO_INCREMENT,
        booking_id INT NOT NULL,
        sender_id INT NOT NULL,
        message TEXT NOT NULL,
        attachment_url VARCHAR(500) NULL,
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (message_id),
        KEY ix_booking_messages_booking (booking_id),
        KEY ix_booking_messages_sender (sender_id),
        CONSTRAINT fk_booking_messages_booking
          FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
          ON DELETE CASCADE,
        CONSTRAINT fk_booking_messages_sender
          FOREIGN KEY (sender_id) REFERENCES users(user_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  try {
    // 3. Bảng thông báo
    await db.execute(`
      CREATE TABLE IF NOT EXISTS notifications (
        notification_id INT NOT NULL AUTO_INCREMENT,
        user_id INT NOT NULL,
        title VARCHAR(150) NOT NULL,
        message TEXT NOT NULL,
        type ENUM('booking_created', 'booking_confirmed', 'booking_cancelled', 'booking_rejected', 'payment_success', 'deliverables_ready', 'review_received', 'system') NOT NULL,
        reference_id INT NULL,
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (notification_id),
        KEY ix_notifications_user_read (user_id, is_read),
        CONSTRAINT fk_notifications_user
          FOREIGN KEY (user_id) REFERENCES users(user_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  // 4. Các cột mở rộng trong bảng payments
  try {
    await db.execute("ALTER TABLE payments ADD COLUMN provider_order_code BIGINT NULL UNIQUE");
  } catch (e) {}
  try {
    await db.execute("ALTER TABLE payments ADD COLUMN checkout_url VARCHAR(500) NULL");
  } catch (e) {}
  try {
    await db.execute("ALTER TABLE payments ADD COLUMN qr_code_data TEXT NULL");
  } catch (e) {}

  // 5. Bảng lịch bận / ngày nghỉ chủ động của thợ ảnh
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS photographer_unavailable_slots (
        slot_id INT NOT NULL AUTO_INCREMENT,
        photographer_id INT NOT NULL,
        slot_date DATE NOT NULL,
        start_time TIME NULL,
        end_time TIME NULL,
        is_all_day TINYINT(1) NOT NULL DEFAULT 1,
        reason VARCHAR(255) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (slot_id),
        KEY ix_unavailable_photographer_date (photographer_id, slot_date),
        CONSTRAINT fk_unavailable_photographer
          FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  // 6. Bảng phiên chọn ảnh (Photo Proofing) & ảnh demo chọn lọc
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS booking_proofing_sessions (
        booking_id INT NOT NULL,
        status ENUM('open', 'submitted') NOT NULL DEFAULT 'open',
        max_select INT NOT NULL DEFAULT 0,
        submitted_at TIMESTAMP NULL DEFAULT NULL,
        client_summary_note VARCHAR(500) NULL,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (booking_id),
        CONSTRAINT fk_proofing_session_booking
          FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS booking_proof_photos (
        proof_id INT NOT NULL AUTO_INCREMENT,
        booking_id INT NOT NULL,
        photo_url VARCHAR(500) NOT NULL,
        photo_label VARCHAR(120) NULL,
        is_selected TINYINT(1) NOT NULL DEFAULT 0,
        client_note VARCHAR(500) NULL,
        selected_at TIMESTAMP NULL DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (proof_id),
        KEY ix_proof_photos_booking (booking_id, is_selected),
        CONSTRAINT fk_proof_photos_booking
          FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  // 7. Bảng ảnh do thợ đẩy lên trang cá nhân của khách hàng
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS client_gallery_photos (
        gallery_photo_id INT NOT NULL AUTO_INCREMENT,
        client_user_id INT NOT NULL,
        photographer_id INT NOT NULL,
        booking_id INT NULL,
        album_title VARCHAR(150) NOT NULL DEFAULT 'Bộ ảnh kỷ niệm',
        photo_url VARCHAR(500) NOT NULL,
        caption VARCHAR(500) NULL,
        visibility ENUM('private', 'public') NOT NULL DEFAULT 'private',
        is_favorite TINYINT(1) NOT NULL DEFAULT 0,
        edit_note VARCHAR(500) NULL,
        favorited_at TIMESTAMP NULL DEFAULT NULL,
        selection_status ENUM('selecting', 'submitted') NOT NULL DEFAULT 'selecting',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (gallery_photo_id),
        KEY ix_client_gallery_client (client_user_id, created_at),
        KEY ix_client_gallery_photographer (photographer_id, client_user_id),
        CONSTRAINT fk_client_gallery_client
          FOREIGN KEY (client_user_id) REFERENCES users(user_id)
          ON DELETE CASCADE,
        CONSTRAINT fk_client_gallery_photographer
          FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
          ON DELETE CASCADE,
        CONSTRAINT fk_client_gallery_booking
          FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  // Cột mở rộng cho luồng chọn ảnh yêu thích (tối đa 10 ảnh/album) & ghi chú chỉnh sửa
  try { await db.execute("ALTER TABLE client_gallery_photos ADD COLUMN is_favorite TINYINT(1) NOT NULL DEFAULT 0"); } catch (e) {}
  try { await db.execute("ALTER TABLE client_gallery_photos ADD COLUMN edit_note VARCHAR(500) NULL"); } catch (e) {}
  try { await db.execute("ALTER TABLE client_gallery_photos ADD COLUMN favorited_at TIMESTAMP NULL DEFAULT NULL"); } catch (e) {}
  try { await db.execute("ALTER TABLE client_gallery_photos ADD COLUMN selection_status ENUM('selecting', 'submitted') NOT NULL DEFAULT 'selecting'"); } catch (e) {}

  // 8. Bảng đề xuất dời lịch thông minh dựa trên dự báo thời tiết
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS booking_reschedule_requests (
        reschedule_id INT NOT NULL AUTO_INCREMENT,
        booking_id INT NOT NULL,
        requested_by_user_id INT NOT NULL,
        requested_by_role ENUM('client', 'photographer', 'admin') NOT NULL,
        old_date DATE NOT NULL,
        old_time TIME NOT NULL,
        proposed_date DATE NOT NULL,
        proposed_time TIME NOT NULL,
        weather_reason VARCHAR(500) NULL,
        suitability_score TINYINT UNSIGNED NULL,
        status ENUM('pending', 'accepted', 'declined', 'cancelled') NOT NULL DEFAULT 'pending',
        responded_at TIMESTAMP NULL DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (reschedule_id),
        KEY ix_reschedule_booking_status (booking_id, status),
        CONSTRAINT fk_reschedule_booking
          FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
          ON DELETE CASCADE,
        CONSTRAINT fk_reschedule_requester
          FOREIGN KEY (requested_by_user_id) REFERENCES users(user_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  // 12. Bảng tọa độ điểm chụp ảnh nổi tiếng (Photo Locations / Hot Spots)
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS photo_locations (
        location_id INT NOT NULL AUTO_INCREMENT,
        name VARCHAR(255) NOT NULL,
        city VARCHAR(100) NOT NULL,
        category VARCHAR(100) NOT NULL,
        address VARCHAR(255) NOT NULL,
        latitude DECIMAL(10, 7) NOT NULL,
        longitude DECIMAL(10, 7) NOT NULL,
        cover_image TEXT NOT NULL,
        description TEXT NOT NULL,
        best_time VARCHAR(100) NULL,
        tags VARCHAR(255) NULL,
        sample_photos JSON NULL,
        is_hot TINYINT(1) NOT NULL DEFAULT 1,
        rating DECIMAL(2,1) NOT NULL DEFAULT 4.9,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (location_id),
        KEY ix_photo_locations_city (city),
        KEY ix_photo_locations_category (category)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Tự động gieo mầm dữ liệu mẫu nếu bảng chưa có dữ liệu
    const [rows] = await db.query("SELECT COUNT(*) AS total FROM photo_locations");
    if (rows && rows[0] && rows[0].total === 0) {
      const initialSpots = [
        {
          name: "Cầu Long Biên",
          city: "Hà Nội",
          category: "Vintage / Hoài niệm",
          address: "Cầu Long Biên, Hoàn Kiếm - Long Biên, Hà Nội",
          lat: 21.0425,
          lon: 105.8567,
          cover: "https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=800&q=80",
          desc: "Biểu tượng lịch sử hơn 120 năm tuổi của thủ đô. Góc chụp đường ray cổ kính, hoàng hôn buông trên sông Hồng lãng mạn.",
          bestTime: "06:00 - 07:30 & 16:30 - 18:00 (Golden Hour)",
          tags: "Hoàng hôn, Vintage, Áo dài, Couple, Cầu cổ",
          rating: 4.9,
          samples: [
            "https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=800&q=80",
            "https://images.unsplash.com/photo-1516726817505-f5ed825624d8?auto=format&fit=crop&w=800&q=80"
          ]
        },
        {
          name: "Hồ Tây & Bến Hàn Quốc",
          city: "Hà Nội",
          category: "Hoàng hôn / Ngoại cảnh",
          address: "Đường Nhật Chiêu / Quảng Bá, Tây Hồ, Hà Nội",
          lat: 21.0601,
          lon: 105.8168,
          cover: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80",
          desc: "Không gian thoáng đãng, lộng gió với hoàng hôn cam rực rỡ nhất Hà Nội. Thích hợp chụp chân dung nàng thơ và cặp đôi.",
          bestTime: "16:00 - 17:45 (Golden Hour)",
          tags: "Hoàng hôn, Nàng thơ, Cặp đôi, Cà phê view hồ",
          rating: 4.8,
          samples: [
            "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=800&q=80"
          ]
        },
        {
          name: "Phố Cổ Hà Nội & Tạ Hiện",
          city: "Hà Nội",
          category: "Cổ kính / Đường phố",
          address: "Phố Tạ Hiện - Hàng Buồm, Hoàn Kiếm, Hà Nội",
          lat: 21.0345,
          lon: 105.8522,
          cover: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80",
          desc: "Kiến trúc Pháp cổ, tường vàng rêu phong và đèn lồng lung linh về đêm. Tuyệt vời cho concept áo dài và retro.",
          bestTime: "07:00 - 09:00 & 19:00 - 21:00",
          tags: "Áo dài, Retro, Phố đi bộ, Street style",
          rating: 4.9,
          samples: []
        },
        {
          name: "Bãi Đá Sông Hồng & Vườn Hoa",
          city: "Hà Nội",
          category: "Thiên nhiên / Kỷ yếu",
          address: "Ngõ 264 Âu Cơ, Nhật Tân, Tây Hồ, Hà Nội",
          lat: 21.0772,
          lon: 105.8341,
          cover: "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=800&q=80",
          desc: "Thảo nguyên hoa ven sông bạt ngàn cúc họa mi, cỏ lau và cối xay gió. Điểm chụp kỷ yếu và gia đình số 1.",
          bestTime: "08:00 - 10:30 & 14:30 - 17:00",
          tags: "Cúc họa mi, Cỏ lau, Kỷ yếu, Gia đình, Picnic",
          rating: 4.7,
          samples: []
        },
        {
          name: "Landmark 81 & Vinhomes Central Park",
          city: "TP. Hồ Chí Minh",
          category: "Hiện đại / Sang trọng",
          address: "208 Nguyễn Hữu Cảnh, Bình Thạnh, TP. Hồ Chí Minh",
          lat: 10.7951,
          lon: 106.7218,
          cover: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80",
          desc: "Tòa tháp cao nhất Việt Nam cùng công viên ven sông 14ha. Concept thời trang hiện đại, sang chảnh và tương lai.",
          bestTime: "16:00 - 19:30 (Hoàng hôn và dạ quang thành phố)",
          tags: "Skyline, Sang trọng, Fashion, Hiện đại, Night vibe",
          rating: 5.0,
          samples: []
        },
        {
          name: "Bến Bạch Đằng & Cầu Ba Son",
          city: "TP. Hồ Chí Minh",
          category: "Hoàng hôn / Ngoại cảnh",
          address: "Đường Tôn Đức Thắng, Quận 1, TP. Hồ Chí Minh",
          lat: 10.7745,
          lon: 106.7068,
          cover: "https://images.unsplash.com/photo-1516726817505-f5ed825624d8?auto=format&fit=crop&w=800&q=80",
          desc: "View ngắm trọn sông Sài Gòn và bán đảo Thủ Thiêm. Cây cầu dây văng kiến trúc tuyệt đẹp cùng thuyền buồm Waterbus.",
          bestTime: "16:30 - 18:00",
          tags: "Cặp đôi, Du thuyền, Saigon River, Cầu Ba Son, Sunset",
          rating: 4.8,
          samples: []
        },
        {
          name: "Bưu Điện Trung Tâm & Nhà Thờ Đức Bà",
          city: "TP. Hồ Chí Minh",
          category: "Cổ kính / Di sản",
          address: "02 Công xã Paris, Bến Nghé, Quận 1, TP. Hồ Chí Minh",
          lat: 10.7798,
          lon: 106.6999,
          cover: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80",
          desc: "Kiến trúc Gothic Pháp tráng lệ giữa lòng Sài Gòn. Góc chụp chim bồ câu bay rợp trời và xe buýt 2 tầng đỏ rực.",
          bestTime: "07:00 - 08:30 (Đàn bồ câu ăn sáng)",
          tags: "Bồ câu, Áo dài, Pháp cổ, Vintage Saigon",
          rating: 4.9,
          samples: []
        },
        {
          name: "Hồ Tuyền Lâm & Rừng Thông Đà Lạt",
          city: "Đà Lạt",
          category: "Thơ mộng / Thiên nhiên",
          address: "Khu du lịch Hồ Tuyền Lâm, Phường 4, TP. Đà Lạt",
          lat: 11.9038,
          lon: 108.4344,
          cover: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80",
          desc: "Mặt nước phẳng như gương, sương mù bảng lảng len lỏi qua rừng thông ngút ngàn. Địa điểm chụp ảnh cưới huyền thoại.",
          bestTime: "05:30 - 07:00 & 15:30 - 17:00",
          tags: "Săn mây, Rừng thông, Ảnh cưới, Thơ mộng, Sương mù",
          rating: 5.0,
          samples: []
        },
        {
          name: "Đồi Chè Cầu Đất & Tuabin Gió",
          city: "Đà Lạt",
          category: "Săn mây / Ngoại cảnh",
          address: "Thôn Cầu Đất, Xã Xuân Trường, TP. Đà Lạt",
          lat: 11.8796,
          lon: 108.5528,
          cover: "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=800&q=80",
          desc: "Đồi chè xanh mướt trải dài cùng những cánh quạt gió khổng lồ vươn mình đón nắng sớm bồng bềnh mây trắng.",
          bestTime: "05:00 - 06:45 (Biển mây bình minh)",
          tags: "Biển mây, Cối xay gió, Đồi chè, Bình minh, Camping",
          rating: 4.9,
          samples: []
        },
        {
          name: "Cầu Vàng Bà Nà Hills",
          city: "Đà Nẵng",
          category: "Kỳ quan / Du lịch",
          address: "Sun World Ba Na Hills, Hòa Ninh, Hòa Vàng, Đà Nẵng",
          lat: 15.9954,
          lon: 107.9965,
          cover: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80",
          desc: "Đôi bàn tay khổng lồ nâng đỡ dải lụa vàng giữa mây trời chốn bồng lai tiên cảnh. Top điểm check-in ấn tượng nhất.",
          bestTime: "07:30 - 09:00 & 15:30 - 17:00",
          tags: "Bà Nà, Cầu Vàng, Tiên cảnh, Check-in, Mây trắng",
          rating: 5.0,
          samples: []
        },
        {
          name: "Bán Đảo Sơn Trà & Đỉnh Bàn Cờ",
          city: "Đà Nẵng",
          category: "Biển trời / Phiêu lưu",
          address: "Thọ Quang, Sơn Trà, TP. Đà Nẵng",
          lat: 16.1215,
          lon: 108.2778,
          cover: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80",
          desc: "Cung đường biển uốn lượn hùng vĩ, ôm trọn thành phố biển từ trên cao. Cảnh sắc biển xanh ngọc bích hòa cùng rặng dừa xanh.",
          bestTime: "06:00 - 08:00 & 16:00 - 17:30",
          tags: "Biển xanh, Đèo mây, Sơn Trà, Cặp đôi, Flycam",
          rating: 4.8,
          samples: []
        },
        {
          name: "Phố Cổ Hội An & Sông Hoài",
          city: "Hội An",
          category: "Cổ kính / Hoa đăng",
          address: "Đường Bạch Đằng - Nguyễn Thái Học, TP. Hội An, Quảng Nam",
          lat: 15.8771,
          lon: 108.3283,
          cover: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=80",
          desc: "Mái ngói âm dương phủ rêu, giàn hoa giấy rực hồng và những chiếc thuyền gỗ thả hoa đăng lung linh ánh nến.",
          bestTime: "06:00 - 07:30 & 18:00 - 20:30 (Thả đèn hoa đăng)",
          tags: "Hoa đăng, Thuyền gỗ, Hoa giấy, Áo dài, Đèn lồng",
          rating: 5.0,
          samples: []
        }
      ];

      for (const spot of initialSpots) {
        await db.execute(
          `INSERT INTO photo_locations (name, city, category, address, latitude, longitude, cover_image, description, best_time, tags, sample_photos, rating)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            spot.name,
            spot.city,
            spot.category,
            spot.address,
            spot.lat,
            spot.lon,
            spot.cover,
            spot.desc,
            spot.bestTime,
            spot.tags,
            JSON.stringify(spot.samples || []),
            spot.rating
          ]
        );
      }
    }
  } catch (e) {}

  // 8. Bảng Trang Album Khách Hàng Riêng Biệt & Mã QR Chia Sẻ (Private Client Showcase)
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS client_showcase_albums (
        showcase_id INT NOT NULL AUTO_INCREMENT,
        share_token VARCHAR(64) NOT NULL,
        client_user_id INT NOT NULL,
        album_title VARCHAR(150) NOT NULL,
        booking_id INT NULL,
        photographer_id INT NULL,
        pin_code VARCHAR(20) NULL,
        theme VARCHAR(50) NOT NULL DEFAULT 'editorial',
        music_url VARCHAR(500) NULL,
        allow_download TINYINT(1) NOT NULL DEFAULT 1,
        view_count INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (showcase_id),
        UNIQUE KEY ux_showcase_token (share_token),
        KEY ix_showcase_client_album (client_user_id, album_title),
        KEY ix_showcase_booking (booking_id),
        CONSTRAINT fk_showcase_client
          FOREIGN KEY (client_user_id) REFERENCES users(user_id)
          ON DELETE CASCADE,
        CONSTRAINT fk_showcase_booking
          FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
          ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  // 9. Bảng Hợp Đồng Dịch Vụ Chụp Ảnh Điện Tử & Chữ Ký Số (Booking Contracts)
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS booking_contracts (
        contract_id INT NOT NULL AUTO_INCREMENT,
        contract_code VARCHAR(50) NOT NULL,
        booking_id INT NOT NULL,
        client_user_id INT NOT NULL,
        photographer_id INT NOT NULL,
        contract_title VARCHAR(255) NOT NULL,
        package_snapshot JSON NULL,
        terms_content TEXT NOT NULL,
        client_signature_data MEDIUMTEXT NULL,
        client_signed_at TIMESTAMP NULL DEFAULT NULL,
        photographer_signature_data MEDIUMTEXT NULL,
        photographer_signed_at TIMESTAMP NULL DEFAULT NULL,
        contract_status ENUM('draft', 'waiting_client', 'waiting_photographer', 'fully_signed', 'cancelled') NOT NULL DEFAULT 'draft',
        verification_hash VARCHAR(64) NULL,
        allow_commercial_use TINYINT(1) NOT NULL DEFAULT 0,
        deliverable_deadline_days INT NOT NULL DEFAULT 7,
        custom_clauses TEXT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (contract_id),
        UNIQUE KEY uq_contract_code (contract_code),
        UNIQUE KEY uq_contract_booking (booking_id),
        KEY ix_contract_client (client_user_id),
        KEY ix_contract_photographer (photographer_id),
        CONSTRAINT fk_contract_booking
          FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
          ON DELETE CASCADE,
        CONSTRAINT fk_contract_client
          FOREIGN KEY (client_user_id) REFERENCES users(user_id)
          ON DELETE CASCADE,
        CONSTRAINT fk_contract_photographer
          FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  // 10. Bảng Moodboard Cảm Hứng & Kịch Bản Góc Chụp Thực Địa (Live Shot-List Studio)
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS booking_moodboards (
        moodboard_id INT NOT NULL AUTO_INCREMENT,
        booking_id INT NOT NULL,
        concept_key VARCHAR(100) NOT NULL DEFAULT 'custom',
        concept_title VARCHAR(150) NOT NULL,
        category VARCHAR(50) NOT NULL DEFAULT 'concept',
        color_palette JSON NULL,
        outfit_tips TEXT NULL,
        notes TEXT NULL,
        pinned_photos JSON NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (moodboard_id),
        UNIQUE KEY uq_moodboard_booking (booking_id),
        KEY ix_moodboard_category (category),
        CONSTRAINT fk_moodboard_booking
          FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS booking_shot_items (
        shot_id INT NOT NULL AUTO_INCREMENT,
        booking_id INT NOT NULL,
        title VARCHAR(255) NOT NULL,
        category VARCHAR(100) NULL,
        lens_tip VARCHAR(255) NULL,
        pose_tip TEXT NULL,
        reference_photo_url TEXT NULL,
        is_completed TINYINT(1) NOT NULL DEFAULT 0,
        completed_at TIMESTAMP NULL DEFAULT NULL,
        sort_order INT NOT NULL DEFAULT 0,
        created_by ENUM('client', 'photographer', 'system') NOT NULL DEFAULT 'system',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (shot_id),
        KEY ix_shot_booking_completed (booking_id, is_completed),
        CONSTRAINT fk_shot_booking
          FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  // 14. Bảng Moodboard tham khảo do Admin quản lý & đẩy lên trang chủ chính
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS featured_moodboards (
        featured_id INT NOT NULL AUTO_INCREMENT,
        theme_name VARCHAR(180) NOT NULL,
        category VARCHAR(50) NOT NULL DEFAULT 'concept',
        pinterest_url VARCHAR(500) NOT NULL,
        extracted_image_url TEXT NOT NULL,
        extracted_title VARCHAR(255) NULL,
        extracted_content TEXT NULL,
        extracted_tags JSON NULL,
        pinterest_author VARCHAR(120) NULL,
        admin_comment TEXT NULL,
        suitability_score DECIMAL(3,1) NOT NULL DEFAULT 8.5,
        score_reason VARCHAR(255) NULL,
        is_published TINYINT(1) NOT NULL DEFAULT 1,
        created_by INT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (featured_id),
        KEY ix_featured_published_score (is_published, suitability_score),
        KEY ix_featured_category (category)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  } catch (e) {}

  // 15. Bổ sung cột thumbnail_url và storage_key (Cloudflare R2) cho bảng ảnh gallery & proofing
  const r2ColumnMigrations = [
    "ALTER TABLE client_gallery_photos ADD COLUMN thumbnail_url VARCHAR(500) NULL AFTER photo_url",
    "ALTER TABLE client_gallery_photos ADD COLUMN storage_key VARCHAR(255) NULL AFTER thumbnail_url",
    "ALTER TABLE booking_proofing_photos ADD COLUMN thumbnail_url VARCHAR(500) NULL AFTER photo_url",
    "ALTER TABLE booking_proofing_photos ADD COLUMN storage_key VARCHAR(255) NULL AFTER thumbnail_url",
  ];
  for (const sql of r2ColumnMigrations) {
    try {
      await db.execute(sql);
    } catch (e) {
      // Cột đã tồn tại
    }
  }
}

module.exports = runAutoMigration;

if (require.main === module) {
  db.query("SELECT 1")
    .then(() => runAutoMigration())
    .then(() => {
      console.log("Migration completed successfully.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Migration failed (Kiểm tra xem MySQL đã được bật chưa):", err.code || err.message);
      process.exit(1);
    });
}

