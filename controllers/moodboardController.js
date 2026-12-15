/**
 * controllers/moodboardController.js
 * Quản lý Bảng Cảm Hứng & Kịch Bản Góc Chụp Thực Địa (Pre-Shoot Moodboard & Live Shot-List Studio).
 */

const db = require("../config/db");
const moodboardService = require("../services/moodboardService");

/**
 * Kiểm tra quyền truy cập của người dùng với đơn đặt lịch
 */
async function getBookingAndValidateAccess(bookingId, userId, userRole) {
  const [rows] = await db.execute(
    `SELECT
       b.booking_id,
       b.booking_code,
       b.user_id AS client_user_id,
       b.photographer_id,
       b.notes AS booking_notes,
       b.status AS booking_status,
       pkg.package_name,
       pp.user_id AS photographer_user_id
     FROM bookings b
     JOIN packages pkg ON pkg.package_id = b.package_id
     LEFT JOIN photographer_profiles pp ON pp.photographer_id = b.photographer_id
     WHERE b.booking_id = ?`,
    [bookingId]
  );

  if (!rows.length) return null;

  const b = rows[0];
  const isClient = b.client_user_id === userId;
  const isPhotographer = b.photographer_user_id === userId;
  const isAdmin = userRole === "admin";

  if (!isClient && !isPhotographer && !isAdmin) {
    return { denied: true };
  }

  return {
    booking: b,
    role: isClient ? "client" : (isPhotographer ? "photographer" : "admin"),
  };
}

/**
 * GET /api/moodboard/concepts
 * Lấy danh sách Concept Pinterest gợi ý theo phân loại
 */
async function getConcepts(req, res) {
  try {
    const { category } = req.query;
    const concepts = moodboardService.getAllConcepts(category);
    return res.json({ success: true, data: concepts });
  } catch (err) {
    console.error("Lỗi lấy danh sách concepts:", err);
    return res.status(500).json({ success: false, message: "Lỗi tải thư viện concepts." });
  }
}

/**
 * GET /api/moodboard/booking/:bookingId
 * Lấy Moodboard và danh sách Shot-List của buổi chụp
 */
async function getBookingMoodboard(req, res) {
  try {
    const bookingId = Number(req.params.bookingId);
    if (!bookingId || isNaN(bookingId)) {
      return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
    }

    const access = await getBookingAndValidateAccess(bookingId, req.auth.userId, req.auth.role);
    if (!access) {
      return res.status(404).json({ success: false, message: "Không tìm thấy đơn đặt lịch." });
    }
    if (access.denied) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền truy cập moodboard của đơn này." });
    }

    const { booking, role } = access;

    // Lấy thêm các ghi chú chỉnh sửa ảnh của khách (từ photo proofing / showcase)
    let galleryNotes = [];
    try {
      const [gRows] = await db.execute(
        `SELECT edit_note, caption, photo_url FROM client_gallery_photos WHERE booking_id = ? AND ((edit_note IS NOT NULL AND edit_note != '') OR (caption IS NOT NULL AND caption != ''))`,
        [bookingId]
      );
      galleryNotes = gRows || [];
    } catch (e) {
      // Bỏ qua nếu bảng chưa có hoặc mock test
    }

    // Kiểm tra xem đã có moodboard chưa, nếu chưa thì tự động khởi tạo
    const [existing] = await db.execute(
      "SELECT * FROM booking_moodboards WHERE booking_id = ? LIMIT 1",
      [bookingId]
    );

    let moodboard;
    if (existing.length > 0) {
      moodboard = existing[0];
    } else {
      // Xác định concept mặc định phù hợp với tên gói chụp
      const pkgLower = (booking.package_name || "").toLowerCase();
      let defaultKey = "concept_muse_fairy";
      if (pkgLower.includes("cưới") || pkgLower.includes("wedding")) {
        defaultKey = "wedding_korean_minimal";
      } else if (pkgLower.includes("kỷ yếu") || pkgLower.includes("tốt nghiệp") || pkgLower.includes("grad")) {
        defaultKey = "grad_cap_gown";
      }

      const conceptObj = moodboardService.getConceptByKey(defaultKey) || moodboardService.PINTEREST_CONCEPTS[0];

      const [insertRes] = await db.execute(
        `INSERT INTO booking_moodboards
           (booking_id, concept_key, concept_title, category, color_palette, outfit_tips, notes, pinned_photos)
         VALUES (?, ?, ?, ?, ?, ?, '', ?)`,
        [
          bookingId,
          conceptObj.key,
          conceptObj.title,
          conceptObj.category,
          JSON.stringify(conceptObj.colorPalette || []),
          conceptObj.outfitTips || "",
          JSON.stringify(conceptObj.pinterestPhotos || []),
        ]
      );

      // 1. Tự động sinh góc chụp từ ghi chú của khách hàng (booking.notes + gallery edit_note)
      const noteShots = moodboardService.extractInspirationsFromNotes(booking.booking_notes, galleryNotes);
      let orderIndex = 0;

      for (const s of noteShots) {
        await db.execute(
          `INSERT INTO booking_shot_items
             (booking_id, title, category, lens_tip, pose_tip, reference_photo_url, is_completed, sort_order, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'client')`,
          [bookingId, s.title, s.category, s.lensTip, s.poseTip, s.referencePhotoUrl || null, 0, orderIndex++]
        );
      }

      // 2. Thêm các recommended shots của concept vào shot list
      if (conceptObj.recommendedShots && conceptObj.recommendedShots.length > 0) {
        for (let i = 0; i < conceptObj.recommendedShots.length; i++) {
          const s = conceptObj.recommendedShots[i];
          await db.execute(
            `INSERT INTO booking_shot_items
               (booking_id, title, category, lens_tip, pose_tip, reference_photo_url, is_completed, sort_order, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'system')`,
            [bookingId, s.title, s.category, s.lensTip, s.poseTip, s.referencePhotoUrl || null, 0, orderIndex++]
          );
        }
      }

      const [newRow] = await db.execute(
        "SELECT * FROM booking_moodboards WHERE moodboard_id = ?",
        [insertRes.insertId]
      );
      moodboard = newRow[0];
    }

    // Lấy danh sách Shot items
    let [shotRows] = await db.execute(
      `SELECT
         shot_id AS shotId,
         booking_id AS bookingId,
         title,
         category,
         lens_tip AS lensTip,
         pose_tip AS poseTip,
         reference_photo_url AS referencePhotoUrl,
         is_completed AS isCompleted,
         completed_at AS completedAt,
         sort_order AS sortOrder,
         created_by AS createdBy
       FROM booking_shot_items
       WHERE booking_id = ?
       ORDER BY is_completed ASC, sort_order ASC, shot_id ASC`,
      [bookingId]
    );

    // NẾU SHOT-LIST VẪN ĐANG TRỐNG (do đơn cũ đã có moodboard nhưng chưa tạo shots):
    if (shotRows.length === 0) {
      const conceptObj = moodboardService.getConceptByKey(moodboard.concept_key) || moodboardService.PINTEREST_CONCEPTS[0];
      const noteShots = moodboardService.extractInspirationsFromNotes(booking.booking_notes, galleryNotes);
      let orderIndex = 0;

      for (const s of noteShots) {
        await db.execute(
          `INSERT INTO booking_shot_items
             (booking_id, title, category, lens_tip, pose_tip, reference_photo_url, is_completed, sort_order, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'client')`,
          [bookingId, s.title, s.category, s.lensTip, s.poseTip, s.referencePhotoUrl || null, 0, orderIndex++]
        );
      }

      if (conceptObj && conceptObj.recommendedShots) {
        for (let i = 0; i < conceptObj.recommendedShots.length; i++) {
          const s = conceptObj.recommendedShots[i];
          await db.execute(
            `INSERT INTO booking_shot_items
               (booking_id, title, category, lens_tip, pose_tip, reference_photo_url, is_completed, sort_order, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'system')`,
            [bookingId, s.title, s.category, s.lensTip, s.poseTip, s.referencePhotoUrl || null, 0, orderIndex++]
          );
        }
      }

      // Tải lại danh sách shots sau khi tạo
      const [refreshedRows] = await db.execute(
        `SELECT
           shot_id AS shotId,
           booking_id AS bookingId,
           title,
           category,
           lens_tip AS lensTip,
           pose_tip AS poseTip,
           reference_photo_url AS referencePhotoUrl,
           is_completed AS isCompleted,
           completed_at AS completedAt,
           sort_order AS sortOrder,
           created_by AS createdBy
         FROM booking_shot_items
         WHERE booking_id = ?
         ORDER BY is_completed ASC, sort_order ASC, shot_id ASC`,
        [bookingId]
      );
      shotRows = refreshedRows;
    }

    const totalShots = shotRows.length;
    const completedShots = shotRows.filter((s) => s.isCompleted).length;
    const progressPercent = totalShots > 0 ? Math.round((completedShots / totalShots) * 100) : 0;

    let palette = [];
    let pinned = [];
    try {
      palette = typeof moodboard.color_palette === "string" ? JSON.parse(moodboard.color_palette) : (moodboard.color_palette || []);
      pinned = typeof moodboard.pinned_photos === "string" ? JSON.parse(moodboard.pinned_photos) : (moodboard.pinned_photos || []);
    } catch {}

    // Tự động sửa lại nếu người dùng từng ghim ảnh dạng text/từ khóa thay vì URL hợp lệ
    let pinnedChanged = false;
    pinned = pinned.map((p) => {
      if (p && p.url && !p.url.startsWith("http://") && !p.url.startsWith("https://") && !p.url.startsWith("data:image/")) {
        const matched = moodboardService.matchPinterestInspirationByKeyword(p.url + " " + (p.caption || ""));
        pinnedChanged = true;
        return {
          ...p,
          url: matched.photoUrl,
          caption: p.caption || matched.title,
        };
      }
      return p;
    });

    if (pinnedChanged) {
      try {
        await db.execute(
          "UPDATE booking_moodboards SET pinned_photos = ? WHERE moodboard_id = ?",
          [JSON.stringify(pinned), moodboard.moodboard_id]
        );
      } catch {}
    }

    return res.json({
      success: true,
      data: {
        moodboardId: moodboard.moodboard_id,
        bookingId: moodboard.booking_id,
        bookingCode: booking.booking_code,
        packageName: booking.package_name,
        conceptKey: moodboard.concept_key,
        conceptTitle: moodboard.concept_title,
        category: moodboard.category,
        colorPalette: palette,
        outfitTips: moodboard.outfit_tips,
        notes: moodboard.notes || "",
        pinnedPhotos: pinned,
        viewerRole: role,
        stats: {
          totalShots,
          completedShots,
          progressPercent,
        },
        shots: shotRows,
      },
    });
  } catch (err) {
    console.error("Lỗi lấy moodboard buổi chụp:", err);
    return res.status(500).json({ success: false, message: "Lỗi tải moodboard buổi chụp." });
  }
}

/**
 * POST /api/moodboard/booking/:bookingId/concept
 * Chọn hoặc đổi concept mẫu từ thư viện Pinterest cho đơn chụp
 */
async function applyConceptToBooking(req, res) {
  try {
    const bookingId = Number(req.params.bookingId);
    const { conceptKey } = req.body || {};

    const access = await getBookingAndValidateAccess(bookingId, req.auth.userId, req.auth.role);
    if (!access || access.denied) {
      return res.status(403).json({ success: false, message: "Không có quyền chỉnh sửa moodboard đơn này." });
    }

    const concept = moodboardService.getConceptByKey(conceptKey);
    if (!concept) {
      return res.status(404).json({ success: false, message: "Concept không tồn tại trong thư viện." });
    }

    // Cập nhật moodboard
    await db.execute(
      `UPDATE booking_moodboards
       SET concept_key = ?, concept_title = ?, category = ?, color_palette = ?, outfit_tips = ?, updated_at = CURRENT_TIMESTAMP
       WHERE booking_id = ?`,
      [
        concept.key,
        concept.title,
        concept.category,
        JSON.stringify(concept.colorPalette || []),
        concept.outfitTips || "",
        bookingId,
      ]
    );

    // Thêm các recommended shots của concept mới nếu chưa có
    if (concept.recommendedShots && concept.recommendedShots.length > 0) {
      const [existingShots] = await db.execute(
        "SELECT title FROM booking_shot_items WHERE booking_id = ?",
        [bookingId]
      );
      const existingTitles = new Set(existingShots.map((s) => s.title));

      for (let i = 0; i < concept.recommendedShots.length; i++) {
        const s = concept.recommendedShots[i];
        if (!existingTitles.has(s.title)) {
          await db.execute(
            `INSERT INTO booking_shot_items
               (booking_id, title, category, lens_tip, pose_tip, reference_photo_url, is_completed, sort_order, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'system')`,
            [bookingId, s.title, s.category, s.lensTip, s.poseTip, s.referencePhotoUrl || null, 0, 100 + i]
          );
        }
      }
    }

    return res.json({
      success: true,
      message: `Đã áp dụng concept "${concept.title}" thành công.`,
      data: {
        conceptKey: concept.key,
        conceptTitle: concept.title,
        category: concept.category,
        colorPalette: concept.colorPalette,
        outfitTips: concept.outfitTips,
      },
    });
  } catch (err) {
    console.error("Lỗi áp dụng concept:", err);
    return res.status(500).json({ success: false, message: "Không thể áp dụng concept lúc này." });
  }
}

/**
 * POST /api/moodboard/booking/:bookingId/pin-photo
 * Ghim thêm ảnh cảm hứng Pinterest vào Moodboard của buổi chụp.
 * Nếu người dùng nhập từ khóa / ghi chú (như "Góc chụp ngang người") thay vì link URL,
 * hệ thống sẽ tự động ghép với ảnh Pinterest đẹp nhất và đồng thời thêm vào Kịch bản góc chụp (Live Shot-List).
 */
async function pinInspirationPhoto(req, res) {
  try {
    const bookingId = Number(req.params.bookingId);
    let { photoUrl, caption, tags } = req.body || {};

    if (!photoUrl || !String(photoUrl).trim()) {
      return res.status(400).json({ success: false, message: "Thiếu liên kết ảnh hoặc từ khóa cần ghim." });
    }

    const access = await getBookingAndValidateAccess(bookingId, req.auth.userId, req.auth.role);
    if (!access || access.denied) {
      return res.status(403).json({ success: false, message: "Không có quyền ghim ảnh vào moodboard này." });
    }

    const rawInput = String(photoUrl).trim();
    let finalPhotoUrl = rawInput;
    let finalCaption = caption && String(caption).trim() ? String(caption).trim() : "";
    let matchedItem = null;

    // 1. Kiểm tra nếu người dùng dán liên kết Pinterest Pin (pinterest.com/pin/... hoặc pin.it/...)
    if (rawInput.includes("pinterest.com/pin/") || rawInput.includes("pin.it/") || rawInput.includes("pinterest.")) {
      try {
        const pinData = await moodboardService.extractPinterestImage(rawInput);
        if (pinData && pinData.photoUrl) {
          finalPhotoUrl = pinData.photoUrl;
          if (!finalCaption) {
            finalCaption = pinData.title;
          }
          matchedItem = pinData;
        }
      } catch (pinErr) {
        console.warn("Không thể trích xuất ảnh Pinterest trực tiếp:", pinErr.message);
      }
    }

    const isDirectUrl = finalPhotoUrl.startsWith("http://") || finalPhotoUrl.startsWith("https://") || finalPhotoUrl.startsWith("data:image/");

    if (!isDirectUrl) {
      // Người dùng gõ từ khóa / ghi chú (ví dụ: "Góc chụp ngang người")
      matchedItem = moodboardService.matchPinterestInspirationByKeyword(rawInput + " " + finalCaption);
      finalPhotoUrl = matchedItem.photoUrl;
      if (!finalCaption) {
        finalCaption = matchedItem.title;
      }
    } else if (!matchedItem) {
      matchedItem = moodboardService.matchPinterestInspirationByKeyword(finalCaption || "Ý tưởng cảm hứng");
    }

    const [rows] = await db.execute(
      "SELECT pinned_photos FROM booking_moodboards WHERE booking_id = ? LIMIT 1",
      [bookingId]
    );

    let pinned = [];
    try {
      pinned = rows.length && rows[0].pinned_photos ? JSON.parse(rows[0].pinned_photos) : [];
    } catch {}

    const newPhoto = {
      url: finalPhotoUrl,
      caption: finalCaption || "Ảnh cảm hứng Pinterest",
      tags: Array.isArray(tags) && tags.length ? tags : (matchedItem ? matchedItem.tags : ["pinterest", "inspiration"]),
      pinnedAt: new Date().toISOString(),
    };

    pinned.unshift(newPhoto);

    await db.execute(
      "UPDATE booking_moodboards SET pinned_photos = ?, updated_at = CURRENT_TIMESTAMP WHERE booking_id = ?",
      [JSON.stringify(pinned), bookingId]
    );

    // Tự động thêm một mục góc chụp vào Live Shot-List để không bị trống kịch bản thực địa
    let insertedShot = null;
    try {
      const shotTitle = finalCaption || (matchedItem ? matchedItem.title : "Góc chụp theo cảm hứng");
      const [insertShotRes] = await db.execute(
        `INSERT INTO booking_shot_items
           (booking_id, title, category, lens_tip, pose_tip, reference_photo_url, is_completed, sort_order, created_by)
         VALUES (?, ?, ?, ?, ?, ?, 0, 999, ?)`,
        [
          bookingId,
          shotTitle,
          matchedItem ? matchedItem.category : "Theo ghim Pinterest",
          matchedItem ? matchedItem.lensTip : "50mm hoặc 85mm f/1.8",
          matchedItem ? matchedItem.poseTip : `Tạo dáng theo ý tưởng ảnh ghim: "${finalCaption || rawInput}"`,
          finalPhotoUrl,
          access.role,
        ]
      );
      insertedShot = {
        shotId: insertShotRes.insertId,
        bookingId,
        title: shotTitle,
        category: matchedItem ? matchedItem.category : "Theo ghim Pinterest",
        referencePhotoUrl: finalPhotoUrl,
        isCompleted: false,
      };
    } catch (shotErr) {
      console.warn("Không thể tự động thêm shot item khi ghim ảnh:", shotErr.message);
    }

    return res.json({
      success: true,
      message: "Đã ghim ảnh cảm hứng vào bảng và cập nhật góc chụp thành công.",
      data: {
        pinnedPhotos: pinned,
        insertedShot,
      },
    });
  } catch (err) {
    console.error("Lỗi ghim ảnh:", err);
    return res.status(500).json({ success: false, message: "Không thể ghim ảnh lúc này." });
  }
}

/**
 * DELETE /api/moodboard/booking/:bookingId/pin-photo/:index
 * Bỏ ghim ảnh khỏi Moodboard
 */
async function deletePinnedPhoto(req, res) {
  try {
    const bookingId = Number(req.params.bookingId);
    const index = Number(req.params.index);

    const access = await getBookingAndValidateAccess(bookingId, req.auth.userId, req.auth.role);
    if (!access || access.denied) {
      return res.status(403).json({ success: false, message: "Không có quyền bỏ ghim ảnh." });
    }

    const [rows] = await db.execute(
      "SELECT pinned_photos FROM booking_moodboards WHERE booking_id = ? LIMIT 1",
      [bookingId]
    );

    let pinned = [];
    try {
      pinned = rows.length && rows[0].pinned_photos ? JSON.parse(rows[0].pinned_photos) : [];
    } catch {}

    if (index >= 0 && index < pinned.length) {
      pinned.splice(index, 1);
      await db.execute(
        "UPDATE booking_moodboards SET pinned_photos = ?, updated_at = CURRENT_TIMESTAMP WHERE booking_id = ?",
        [JSON.stringify(pinned), bookingId]
      );
    }

    return res.json({
      success: true,
      message: "Đã xóa ảnh khỏi bảng ý tưởng.",
      data: { pinnedPhotos: pinned },
    });
  } catch (err) {
    console.error("Lỗi bỏ ghim ảnh:", err);
    return res.status(500).json({ success: false, message: "Lỗi xóa ảnh khỏi bảng ý tưởng." });
  }
}

/**
 * POST /api/moodboard/booking/:bookingId/shots
 * Thêm một dáng / góc chụp mới vào kịch bản chụp
 */
async function addShotItem(req, res) {
  try {
    const bookingId = Number(req.params.bookingId);
    let { title, category = "Góc chụp tùy chỉnh", lensTip = "", poseTip = "", referencePhotoUrl = null } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập tên góc chụp / dáng chụp." });
    }

    const access = await getBookingAndValidateAccess(bookingId, req.auth.userId, req.auth.role);
    if (!access || access.denied) {
      return res.status(403).json({ success: false, message: "Không có quyền thêm góc chụp cho đơn này." });
    }

    // Nếu không có link ảnh hoặc link ảnh không hợp lệ, tự động tìm ảnh Pinterest gợi ý theo từ khóa
    let finalPhotoUrl = referencePhotoUrl ? String(referencePhotoUrl).trim() : null;
    const isUrl = finalPhotoUrl && (finalPhotoUrl.startsWith("http://") || finalPhotoUrl.startsWith("https://") || finalPhotoUrl.startsWith("data:image/"));
    
    if (!isUrl) {
      const matched = moodboardService.matchPinterestInspirationByKeyword(String(title).trim() + " " + String(poseTip).trim());
      finalPhotoUrl = matched.photoUrl;
      if (!lensTip) lensTip = matched.lensTip;
      if (!poseTip) poseTip = matched.poseTip;
    }

    const [insertResult] = await db.execute(
      `INSERT INTO booking_shot_items
         (booking_id, title, category, lens_tip, pose_tip, reference_photo_url, is_completed, sort_order, created_by)
       VALUES (?, ?, ?, ?, ?, ?, 0, 999, ?)`,
      [
        bookingId,
        String(title).trim(),
        String(category).trim(),
        String(lensTip).trim(),
        String(poseTip).trim(),
        finalPhotoUrl,
        access.role,
      ]
    );

    return res.json({
      success: true,
      message: "Đã thêm góc chụp mới vào kịch bản.",
      data: {
        shotId: insertResult.insertId,
        bookingId,
        title: String(title).trim(),
        category: String(category).trim(),
        lensTip: String(lensTip).trim(),
        poseTip: String(poseTip).trim(),
        referencePhotoUrl: finalPhotoUrl,
        isCompleted: false,
      },
    });
  } catch (err) {
    console.error("Lỗi thêm shot item:", err);
    return res.status(500).json({ success: false, message: "Không thể thêm góc chụp lúc này." });
  }
}

/**
 * GET /api/moodboard/match-keyword?q=...
 * Tìm kiếm ảnh & hướng dẫn góc chụp Pinterest theo từ khóa / ghi chú (Dùng cho xem trước tức thì).
 * Hỗ trợ cả liên kết Pinterest (pinterest.com/pin/... hoặc pin.it/...) để trích xuất ảnh thật.
 */
async function matchKeyword(req, res) {
  try {
    const q = (req.query.q || "").trim();
    if (!q) {
      return res.json({ success: true, data: moodboardService.PINTEREST_KEYWORD_DICTIONARY[0] });
    }

    // Nếu q là liên kết Pinterest, gọi extractPinterestImage để lấy đúng ảnh gốc HD
    if (q.includes("pinterest.com/pin/") || q.includes("pin.it/") || (q.includes("pinterest.") && q.startsWith("http"))) {
      const pinData = await moodboardService.extractPinterestImage(q);
      if (pinData && pinData.photoUrl) {
        return res.json({ success: true, data: pinData });
      }
    }

    const matched = moodboardService.matchPinterestInspirationByKeyword(q);
    return res.json({ success: true, data: matched });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Lỗi tìm kiếm từ khóa." });
  }
}

/**
 * PATCH /api/moodboard/shots/:shotId/toggle
 * Đánh dấu tick hoàn thành hoặc bỏ hoàn thành góc chụp tại hiện trường (Live On-Site Checklist)
 */
async function toggleShotItem(req, res) {
  try {
    const shotId = Number(req.params.shotId);
    if (!shotId || isNaN(shotId)) {
      return res.status(400).json({ success: false, message: "Mã góc chụp không hợp lệ." });
    }

    const [rows] = await db.execute(
      "SELECT * FROM booking_shot_items WHERE shot_id = ? LIMIT 1",
      [shotId]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy góc chụp." });
    }

    const item = rows[0];
    const access = await getBookingAndValidateAccess(item.booking_id, req.auth.userId, req.auth.role);
    if (!access || access.denied) {
      return res.status(403).json({ success: false, message: "Không có quyền cập nhật góc chụp này." });
    }

    const newCompleted = item.is_completed ? 0 : 1;
    const completedAt = newCompleted ? new Date() : null;

    await db.execute(
      "UPDATE booking_shot_items SET is_completed = ?, completed_at = ? WHERE shot_id = ?",
      [newCompleted, completedAt, shotId]
    );

    // Tính lại tiến độ buổi chụp
    const [statsRows] = await db.execute(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN is_completed = 1 THEN 1 ELSE 0 END) AS completed
       FROM booking_shot_items
       WHERE booking_id = ?`,
      [item.booking_id]
    );

    const total = Number(statsRows[0].total || 0);
    const completed = Number(statsRows[0].completed || 0);
    const progressPercent = total > 0 ? Math.round((completed / total) * 100) : 0;

    return res.json({
      success: true,
      message: newCompleted ? "✓ Đã đánh dấu hoàn thành góc chụp!" : "Đã chuyển về chưa chụp.",
      data: {
        shotId,
        isCompleted: Boolean(newCompleted),
        completedAt,
        stats: {
          totalShots: total,
          completedShots: completed,
          progressPercent,
        },
      },
    });
  } catch (err) {
    console.error("Lỗi toggle shot item:", err);
    return res.status(500).json({ success: false, message: "Không thể cập nhật trạng thái góc chụp." });
  }
}

/**
 * DELETE /api/moodboard/shots/:shotId
 * Xóa một góc chụp khỏi kịch bản
 */
async function deleteShotItem(req, res) {
  try {
    const shotId = Number(req.params.shotId);
    const [rows] = await db.execute(
      "SELECT booking_id FROM booking_shot_items WHERE shot_id = ? LIMIT 1",
      [shotId]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Góc chụp không tồn tại." });
    }

    const access = await getBookingAndValidateAccess(rows[0].booking_id, req.auth.userId, req.auth.role);
    if (!access || access.denied) {
      return res.status(403).json({ success: false, message: "Không có quyền xóa góc chụp này." });
    }

    await db.execute("DELETE FROM booking_shot_items WHERE shot_id = ?", [shotId]);

    return res.json({ success: true, message: "Đã xóa góc chụp thành công." });
  } catch (err) {
    console.error("Lỗi xóa shot item:", err);
    return res.status(500).json({ success: false, message: "Không thể xóa góc chụp lúc này." });
  }
}

module.exports = {
  getConcepts,
  getBookingMoodboard,
  applyConceptToBooking,
  pinInspirationPhoto,
  deletePinnedPhoto,
  addShotItem,
  toggleShotItem,
  deleteShotItem,
  matchKeyword,
};
