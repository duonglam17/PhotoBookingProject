const db = require("../config/db");
const r2StorageService = require("../services/r2StorageService");
const path = require("path");
const jwt = require("jsonwebtoken");
const notificationController = require("./notificationController");
const emailService = require("../services/emailService");

const MAX_FAVORITES_PER_ALBUM = 10;
exports.MAX_FAVORITES_PER_ALBUM = MAX_FAVORITES_PER_ALBUM;

function parseOptionalAuth(req) {
  if (req.auth && req.auth.userId) return req.auth;
  const authorization = req.get?.("authorization") || "";
  const [scheme, token] = authorization.split(" ");
  if (scheme !== "Bearer" || !token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET || "development-only-secret");
  } catch {
    return null;
  }
}

function isValidImageUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500) return false;
  return trimmed.startsWith("/images/") || /^https?:\/\/.+/i.test(trimmed);
}

function extractFileName(photoUrl, fallbackId) {
  try {
    const clean = String(photoUrl || "").split("?")[0];
    const base = path.basename(clean);
    if (base) return base;
  } catch {
    // ignore
  }
  return `IMG_${fallbackId}`;
}

async function getPhotographerProfileByUserId(userId) {
  const [rows] = await db.execute(
    `SELECT p.photographer_id AS photographerId, u.full_name AS fullName
     FROM photographer_profiles p
     INNER JOIN users u ON u.user_id = p.user_id
     WHERE p.user_id = ?`,
    [userId],
  );
  return rows[0] || null;
}

/**
 * GET /api/client-gallery/photographer/clients
 * Lấy danh sách khách hàng đã từng đặt lịch với nhiếp ảnh gia để chọn đẩy ảnh.
 */
exports.getPhotographerClients = async (req, res) => {
  try {
    if (req.auth.role !== "photographer" && req.auth.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Chỉ nhiếp ảnh gia mới có quyền truy cập trang đẩy ảnh cho khách hàng.",
      });
    }

    const profile = await getPhotographerProfileByUserId(req.auth.userId);
    if (!profile && req.auth.role !== "admin") {
      return res.status(404).json({
        success: false,
        message: "Tài khoản chưa có hồ sơ nhiếp ảnh gia.",
      });
    }

    const photographerId = profile ? Number(profile.photographerId) : Number(req.query.photographerId || 0);
    const search = String(req.query.search || "").trim().toLowerCase();

    const [rows] = await db.execute(
      `SELECT
         u.user_id AS userId,
         u.full_name AS fullName,
         u.email,
         u.phone,
         u.created_at AS joinedAt,
         b.booking_id AS bookingId,
         b.booking_code AS bookingCode,
         b.booking_date AS bookingDate,
         b.status AS bookingStatus,
         pkg.package_name AS packageName,
         COALESCE((SELECT COUNT(*) FROM client_gallery_photos cgp WHERE cgp.client_user_id = u.user_id AND cgp.photographer_id = b.photographer_id), 0) AS uploadedByMeCount,
         COALESCE((SELECT COUNT(*) FROM client_gallery_photos cgp_fav WHERE cgp_fav.client_user_id = u.user_id AND cgp_fav.photographer_id = b.photographer_id AND cgp_fav.is_favorite = 1), 0) AS favoriteByMeCount,
         COALESCE((SELECT COUNT(*) FROM client_gallery_photos cgp_sub WHERE cgp_sub.client_user_id = u.user_id AND cgp_sub.photographer_id = b.photographer_id AND cgp_sub.is_favorite = 1 AND cgp_sub.selection_status = 'submitted'), 0) AS submittedByMeCount,
         COALESCE((SELECT COUNT(*) FROM client_gallery_photos cgp_note WHERE cgp_note.client_user_id = u.user_id AND cgp_note.photographer_id = b.photographer_id AND cgp_note.edit_note IS NOT NULL AND TRIM(cgp_note.edit_note) != ''), 0) AS notedByMeCount,
         COALESCE((SELECT COUNT(*) FROM client_gallery_photos cgp2 WHERE cgp2.client_user_id = u.user_id), 0) AS totalGalleryCount
       FROM bookings b
       INNER JOIN users u ON u.user_id = b.user_id
       INNER JOIN packages pkg ON pkg.package_id = b.package_id
       WHERE b.photographer_id = ? AND b.status != 'rejected'
       ORDER BY b.booking_date DESC, b.booking_id DESC`,
      [photographerId],
    );

    const clientMap = new Map();
    for (const row of rows) {
      const uid = Number(row.userId);
      if (!clientMap.has(uid)) {
        clientMap.set(uid, {
          userId: uid,
          fullName: row.fullName,
          email: row.email,
          phone: row.phone,
          joinedAt: row.joinedAt,
          uploadedByMeCount: Number(row.uploadedByMeCount) || 0,
          favoriteByMeCount: Number(row.favoriteByMeCount) || 0,
          submittedByMeCount: Number(row.submittedByMeCount) || 0,
          notedByMeCount: Number(row.notedByMeCount) || 0,
          totalGalleryCount: Number(row.totalGalleryCount) || 0,
          bookingCount: 0,
          lastBookingDate: row.bookingDate,
          bookings: [],
        });
      }
      const entry = clientMap.get(uid);
      entry.bookingCount += 1;
      entry.bookings.push({
        bookingId: Number(row.bookingId),
        bookingCode: row.bookingCode,
        bookingDate: row.bookingDate,
        status: row.bookingStatus,
        packageName: row.packageName,
      });
    }

    let clients = Array.from(clientMap.values());
    if (search) {
      clients = clients.filter((c) => {
        const matchUser =
          (c.fullName || "").toLowerCase().includes(search) ||
          (c.email || "").toLowerCase().includes(search) ||
          (c.phone || "").toLowerCase().includes(search);
        const matchBooking = c.bookings.some(
          (b) =>
            (b.bookingCode || "").toLowerCase().includes(search) ||
            (b.packageName || "").toLowerCase().includes(search),
        );
        return matchUser || matchBooking;
      });
    }

    return res.json({ success: true, data: clients });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách khách hàng của thợ:", error);
    return res.status(500).json({ success: false, message: "Không thể tải danh sách khách hàng." });
  }
};

/**
 * GET /api/client-gallery/me
 * Trang cá nhân & thư viện ảnh của chính khách hàng đang đăng nhập.
 */
exports.getOwnClientGallery = async (req, res) => {
  req.params.clientId = String(req.auth.userId);
  return exports.getClientGallery(req, res);
};

/**
 * GET /api/client-gallery/clients/:clientId
 * Xem hồ sơ trang cá nhân & album ảnh của một khách hàng.
 */
exports.getClientGallery = async (req, res) => {
  try {
    const clientId = Number(req.params.clientId);
    if (!Number.isInteger(clientId) || clientId <= 0) {
      return res.status(400).json({ success: false, message: "Mã khách hàng không hợp lệ." });
    }

    const viewerAuth = parseOptionalAuth(req);
    const viewerId = viewerAuth ? Number(viewerAuth.userId) : null;
    const viewerRole = viewerAuth?.role || null;

    const [users] = await db.execute(
      `SELECT user_id AS userId, full_name AS fullName, dob, email, phone, role, created_at AS createdAt
       FROM users
       WHERE user_id = ?`,
      [clientId],
    );

    if (!users.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ khách hàng." });
    }

    const clientUser = users[0];
    const isOwner = viewerId !== null && viewerId === clientId;
    const isAdmin = viewerRole === "admin";

    let viewerPhotographerId = null;
    let hasPhotographerRelationship = false;
    if (viewerId && viewerRole === "photographer") {
      const profile = await getPhotographerProfileByUserId(viewerId);
      if (profile) {
        viewerPhotographerId = Number(profile.photographerId);
        const [relRows] = await db.execute(
          "SELECT booking_id FROM bookings WHERE user_id = ? AND photographer_id = ? AND status != 'rejected' LIMIT 1",
          [clientId, viewerPhotographerId],
        );
        hasPhotographerRelationship = relRows.length > 0;
      }
    }

    let photoQuery = `
      SELECT
        g.gallery_photo_id AS photoId,
        g.client_user_id AS clientUserId,
        g.photographer_id AS photographerId,
        g.booking_id AS bookingId,
        g.album_title AS albumTitle,
        g.photo_url AS photoUrl,
        g.caption,
        g.visibility,
        g.is_favorite AS isFavorite,
        g.edit_note AS editNote,
        g.favorited_at AS favoritedAt,
        g.selection_status AS selectionStatus,
        g.created_at AS createdAt,
        pu.full_name AS photographerName,
        b.booking_code AS bookingCode
      FROM client_gallery_photos g
      LEFT JOIN photographer_profiles pp ON pp.photographer_id = g.photographer_id
      LEFT JOIN users pu ON pu.user_id = pp.user_id
      LEFT JOIN bookings b ON b.booking_id = g.booking_id
      WHERE g.client_user_id = ?
    `;
    const queryParams = [clientId];

    if (!isOwner && !isAdmin) {
      if (viewerPhotographerId) {
        photoQuery += " AND (g.visibility = 'public' OR g.photographer_id = ?)";
        queryParams.push(viewerPhotographerId);
      } else {
        photoQuery += " AND g.visibility = 'public'";
      }
    }

    photoQuery += " ORDER BY g.created_at DESC, g.gallery_photo_id DESC";
    const [photoRows] = await db.execute(photoQuery, queryParams);

    const photos = photoRows.map((p) => {
      const pPhotographerId = Number(p.photographerId ?? p.photographer_id);
      const canSeeEditDetails = isOwner || isAdmin || (viewerPhotographerId && viewerPhotographerId === pPhotographerId);
      const photoUrl = p.photoUrl ?? p.photo_url;
      const fileName = extractFileName(photoUrl, p.photoId ?? p.gallery_photo_id);

      return {
        photoId: Number(p.photoId ?? p.gallery_photo_id),
        clientUserId: Number(p.clientUserId ?? p.client_user_id),
        photographerId: pPhotographerId,
        bookingId: p.bookingId ? Number(p.bookingId) : null,
        bookingCode: p.bookingCode || null,
        albumTitle: p.albumTitle ?? p.album_title ?? "Bộ ảnh kỷ niệm",
        photoUrl,
        fileName,
        caption: p.caption || "",
        visibility: p.visibility || "private",
        isFavorite: canSeeEditDetails ? Number(p.isFavorite ?? p.is_favorite) === 1 : false,
        editNote: canSeeEditDetails ? (p.editNote ?? p.edit_note ?? "") : "",
        favoritedAt: canSeeEditDetails ? (p.favoritedAt ?? p.favorited_at ?? null) : null,
        selectionStatus: canSeeEditDetails ? (p.selectionStatus ?? p.selection_status ?? "selecting") : "selecting",
        photographerName: p.photographerName || "Nhiếp ảnh gia Pdun.Foto",
        createdAt: p.createdAt ?? p.created_at ?? null,
      };
    });

    // Gom nhóm theo Album
    const albumMap = new Map();
    for (const p of photos) {
      const key = p.albumTitle;
      if (!albumMap.has(key)) {
        albumMap.set(key, {
          albumTitle: key,
          coverUrl: p.photoUrl,
          photoCount: 0,
          favoriteCount: 0,
          maxFavorites: MAX_FAVORITES_PER_ALBUM,
          selectionStatus: "selecting",
          photographerName: p.photographerName,
          latestAt: p.createdAt,
        });
      }
      const alb = albumMap.get(key);
      alb.photoCount += 1;
      if (p.isFavorite) alb.favoriteCount += 1;
      if (p.selectionStatus === "submitted") alb.selectionStatus = "submitted";
    }

    const canSeeContact = isOwner || isAdmin || (viewerPhotographerId && hasPhotographerRelationship);
    const safeProfile = {
      userId: Number(clientUser.userId),
      fullName: clientUser.fullName,
      role: clientUser.role,
      createdAt: clientUser.createdAt,
      ...(canSeeContact ? {
        email: clientUser.email,
        phone: clientUser.phone,
        dob: clientUser.dob ? String(clientUser.dob).slice(0, 10) : null,
      } : {}),
    };

    return res.json({
      success: true,
      data: {
        profile: safeProfile,
        permissions: {
          isOwner,
          isAdmin,
          isRelatedPhotographer: Boolean(viewerPhotographerId && hasPhotographerRelationship),
          viewerPhotographerId,
        },
        maxFavoritesPerAlbum: MAX_FAVORITES_PER_ALBUM,
        albums: Array.from(albumMap.values()),
        photos,
      },
    });
  } catch (error) {
    console.error("Lỗi tải trang cá nhân khách hàng:", error);
    return res.status(500).json({ success: false, message: "Không thể tải trang cá nhân khách hàng." });
  }
};

/**
 * POST /api/client-gallery/clients/:clientId/photos
 * Nhiếp ảnh gia đẩy ảnh lên trang cá nhân của khách hàng.
 */
exports.pushPhotosToClient = async (req, res) => {
  try {
    const clientId = Number(req.params.clientId);
    if (!Number.isInteger(clientId) || clientId <= 0) {
      return res.status(400).json({ success: false, message: "Mã khách hàng không hợp lệ." });
    }

    if (req.auth.role !== "photographer" && req.auth.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Chỉ tài khoản nhiếp ảnh gia mới có quyền đẩy ảnh lên trang cá nhân khách hàng.",
      });
    }

    const profile = await getPhotographerProfileByUserId(req.auth.userId);
    if (!profile && req.auth.role !== "admin") {
      return res.status(404).json({ success: false, message: "Tài khoản chưa có hồ sơ nhiếp ảnh gia." });
    }

    const [clients] = await db.execute(
      "SELECT user_id AS userId, full_name AS fullName, email FROM users WHERE user_id = ?",
      [clientId],
    );
    if (!clients.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy khách hàng." });
    }
    const clientUser = clients[0];

    const photographerId = profile ? Number(profile.photographerId) : Number(req.body?.photographerId || 0);
    if (!photographerId) {
      return res.status(400).json({ success: false, message: "Thiếu mã nhiếp ảnh gia." });
    }

    // Kiểm tra nhiếp ảnh gia có lịch đặt hợp lệ với khách hàng này không (trừ admin)
    if (req.auth.role !== "admin") {
      const [relBookings] = await db.execute(
        "SELECT booking_id FROM bookings WHERE user_id = ? AND photographer_id = ? AND status != 'rejected' LIMIT 1",
        [clientId, photographerId],
      );
      if (!relBookings.length) {
        return res.status(403).json({
          success: false,
          message: "Bạn chỉ có thể đẩy ảnh lên trang cá nhân của những khách hàng đã đặt lịch với bạn.",
        });
      }
    }

    const { photos, albumTitle, bookingId, visibility = "private", caption: defaultCaption } = req.body || {};
    if (!Array.isArray(photos) || photos.length === 0) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn ít nhất 1 bức ảnh để đẩy lên." });
    }
    if (photos.length > 50) {
      return res.status(400).json({ success: false, message: "Mỗi lần đẩy lên tối đa 50 ảnh." });
    }

    const cleanAlbumTitle = String(albumTitle || "").trim().slice(0, 150) || "Bộ ảnh kỷ niệm";
    const cleanVisibility = visibility === "public" ? "public" : "private";
    const parsedBookingId = bookingId ? Number(bookingId) : null;

    if (parsedBookingId !== null) {
      if (!Number.isInteger(parsedBookingId) || parsedBookingId <= 0) {
        return res.status(400).json({ success: false, message: "Mã đơn đặt lịch không hợp lệ." });
      }
      const [bRows] = await db.execute(
        "SELECT booking_id FROM bookings WHERE booking_id = ? AND user_id = ? AND photographer_id = ?",
        [parsedBookingId, clientId, photographerId],
      );
      if (!bRows.length && req.auth.role !== "admin") {
        return res.status(400).json({ success: false, message: "Đơn đặt lịch không khớp với khách hàng này." });
      }
    }

    const normalizedPhotos = [];
    for (let i = 0; i < photos.length; i += 1) {
      const item = photos[i];
      const url = typeof item === "string" ? item.trim() : String(item?.url || item?.photoUrl || "").trim();
      const cap = typeof item === "string"
        ? (defaultCaption ? String(defaultCaption).trim().slice(0, 500) : null)
        : (String(item?.caption ?? defaultCaption ?? "").trim().slice(0, 500) || null);
      if (!isValidImageUrl(url)) {
        return res.status(400).json({ success: false, message: `Đường dẫn ảnh thứ ${i + 1} không hợp lệ.` });
      }
      normalizedPhotos.push({ url, caption: cap });
    }

    const insertedIds = [];
    for (const item of normalizedPhotos) {
      const [result] = await db.execute(
        `INSERT INTO client_gallery_photos
         (client_user_id, photographer_id, booking_id, album_title, photo_url, caption, visibility)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [clientId, photographerId, parsedBookingId, cleanAlbumTitle, item.url, item.caption, cleanVisibility],
      );
      insertedIds.push(result.insertId);
    }

    const io = req.app?.get?.("io");
    if (io) {
      io.to(`user_${clientId}`).emit("client_gallery_updated", {
        clientUserId: clientId,
        photographerId,
        albumTitle: cleanAlbumTitle,
        addedCount: normalizedPhotos.length,
      });
    }

    try {
      await notificationController.createAndEmitNotification({
        userId: clientId,
        title: "Bạn có bộ ảnh mới trên trang cá nhân!",
        message: `${profile?.fullName || "Nhiếp ảnh gia"} vừa đẩy ${normalizedPhotos.length} ảnh vào Album "${cleanAlbumTitle}" trên trang cá nhân của bạn.`,
        type: "deliverables_ready",
        referenceId: parsedBookingId || clientId,
        io,
      });
      if (clientUser.email) {
        emailService.sendClientGalleryUpdatedEmail({
          clientEmail: clientUser.email,
          clientName: clientUser.fullName,
          photographerName: profile?.fullName || "Nhiếp ảnh gia",
          albumTitle: cleanAlbumTitle,
          photoCount: normalizedPhotos.length,
        }).catch(() => {});
      }
    } catch (notifErr) {
      console.error("Lỗi gửi thông báo đẩy ảnh cá nhân:", notifErr);
    }

    return res.status(201).json({
      success: true,
      message: `Đã đẩy thành công ${normalizedPhotos.length} ảnh vào trang cá nhân của ${clientUser.fullName}!`,
      data: {
        clientUserId: clientId,
        albumTitle: cleanAlbumTitle,
        visibility: cleanVisibility,
        insertedCount: insertedIds.length,
        photoIds: insertedIds,
      },
    });
  } catch (error) {
    console.error("Lỗi khi đẩy ảnh lên trang cá nhân khách hàng:", error);
    return res.status(500).json({ success: false, message: "Không thể đẩy ảnh lên trang cá nhân khách hàng." });
  }
};

/**
 * PATCH /api/client-gallery/photos/:photoId
 * Khách hàng tích chọn ảnh yêu thích (tối đa 10 ảnh/album), ghi chú sửa & đổi riêng tư;
 * hoặc thợ sửa caption / album / quyền riêng tư ảnh.
 */
exports.updateClientGalleryPhoto = async (req, res) => {
  try {
    const photoId = Number(req.params.photoId);
    if (!Number.isInteger(photoId) || photoId <= 0) {
      return res.status(400).json({ success: false, message: "Mã ảnh không hợp lệ." });
    }

    const [rows] = await db.execute(
      `SELECT gallery_photo_id AS photoId, client_user_id AS clientUserId,
              photographer_id AS photographerId, album_title AS albumTitle,
              caption, visibility, is_favorite AS isFavorite,
              edit_note AS editNote, favorited_at AS favoritedAt,
              selection_status AS selectionStatus
       FROM client_gallery_photos
       WHERE gallery_photo_id = ?`,
      [photoId],
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy bức ảnh này." });
    }

    const photo = rows[0];
    const userId = Number(req.auth.userId);
    const isClientOwner = Number(photo.clientUserId) === userId;
    const isAdmin = req.auth.role === "admin";
    let isUploaderPhotographer = false;

    if (req.auth.role === "photographer") {
      const profile = await getPhotographerProfileByUserId(userId);
      if (profile && Number(profile.photographerId) === Number(photo.photographerId)) {
        isUploaderPhotographer = true;
      }
    }

    if (!isClientOwner && !isUploaderPhotographer && !isAdmin) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền chỉnh sửa ảnh này." });
    }

    const { visibility, albumTitle, caption, isFavorite, editNote } = req.body || {};
    if (visibility !== undefined && !["private", "public"].includes(visibility)) {
      return res.status(400).json({ success: false, message: "Trạng thái hiển thị phải là 'private' hoặc 'public'." });
    }

    const isSelectionEdit = isFavorite !== undefined || editNote !== undefined;
    if (isSelectionEdit && !isClientOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Chỉ khách hàng sở hữu album mới có quyền tích chọn ảnh yêu thích và viết ghi chú chỉnh sửa.",
      });
    }

    const currentStatus = photo.selectionStatus ?? photo.selection_status ?? "selecting";
    if (isSelectionEdit && currentStatus === "submitted") {
      return res.status(409).json({
        success: false,
        message: "Bạn đã gửi danh sách ảnh yêu thích cho thợ ảnh. Vui lòng liên hệ nhiếp ảnh gia nếu muốn mở khóa chọn lại!",
      });
    }

    const nextVisibility = visibility !== undefined ? visibility : photo.visibility;
    const nextAlbumTitle = (isUploaderPhotographer || isAdmin) && albumTitle !== undefined
      ? (String(albumTitle).trim().slice(0, 150) || photo.albumTitle)
      : photo.albumTitle;
    const nextCaption = (isUploaderPhotographer || isAdmin) && caption !== undefined
      ? (String(caption).trim().slice(0, 500) || null)
      : photo.caption;

    const currentlyFav = Number(photo.isFavorite ?? photo.is_favorite) === 1;
    const nextFav = isFavorite !== undefined ? Boolean(isFavorite) : currentlyFav;
    const nextEditNote = editNote !== undefined
      ? (String(editNote ?? "").trim().slice(0, 500) || null)
      : (photo.editNote ?? photo.edit_note ?? null);

    // Kiểm tra giới hạn tối đa 10 ảnh yêu thích trong cùng 1 album
    if (!currentlyFav && nextFav) {
      const [[countRow]] = await db.execute(
        `SELECT COUNT(*) AS favCount
         FROM client_gallery_photos
         WHERE client_user_id = ? AND album_title = ? AND is_favorite = 1`,
        [photo.clientUserId, nextAlbumTitle],
      );
      const currentFavCount = Number(countRow?.favCount) || 0;
      if (currentFavCount >= MAX_FAVORITES_PER_ALBUM) {
        return res.status(400).json({
          success: false,
          message: `Bạn chỉ được tích chọn tối đa ${MAX_FAVORITES_PER_ALBUM} ảnh yêu thích trong mỗi album! Hãy bỏ chọn một ảnh khác trước khi thêm.`,
        });
      }
    }

    const nextFavoritedAt = nextFav
      ? (currentlyFav ? (photo.favoritedAt ?? photo.favorited_at ?? new Date()) : new Date())
      : null;

    await db.execute(
      `UPDATE client_gallery_photos
       SET visibility = ?, album_title = ?, caption = ?, is_favorite = ?, edit_note = ?, favorited_at = ?
       WHERE gallery_photo_id = ?`,
      [nextVisibility, nextAlbumTitle, nextCaption, nextFav ? 1 : 0, nextEditNote, nextFavoritedAt, photoId],
    );

    const [[updatedCountRow]] = await db.execute(
      `SELECT COUNT(*) AS favCount
       FROM client_gallery_photos
       WHERE client_user_id = ? AND album_title = ? AND is_favorite = 1`,
      [photo.clientUserId, nextAlbumTitle],
    );
    const albumFavoriteCount = Number(updatedCountRow?.favCount) || 0;

    const io = req.app?.get?.("io");
    if (io) {
      const eventPayload = {
        clientUserId: Number(photo.clientUserId),
        photographerId: Number(photo.photographerId),
        photoId,
        albumTitle: nextAlbumTitle,
        isFavorite: nextFav,
        editNote: nextEditNote || "",
        albumFavoriteCount,
      };
      io.to(`user_${photo.clientUserId}`).emit("client_gallery_updated", eventPayload);
      io.to(`photographer_${photo.photographerId}`).emit("client_gallery_updated", eventPayload);
    }

    return res.json({
      success: true,
      message: isSelectionEdit
        ? (nextFav ? "Đã lưu ảnh yêu thích & ghi chú chỉnh sửa." : "Đã cập nhật trạng thái ảnh.")
        : "Đã cập nhật thông tin ảnh thành công.",
      data: {
        photoId,
        visibility: nextVisibility,
        albumTitle: nextAlbumTitle,
        caption: nextCaption,
        isFavorite: nextFav,
        editNote: nextEditNote || "",
        albumFavoriteCount,
        maxFavorites: MAX_FAVORITES_PER_ALBUM,
      },
    });
  } catch (error) {
    console.error("Lỗi cập nhật ảnh trang cá nhân:", error);
    return res.status(500).json({ success: false, message: "Không thể cập nhật thông tin ảnh." });
  }
};

/**
 * POST /api/client-gallery/clients/:clientId/albums/submit
 * Khách hàng gửi danh sách tối đa 10 ảnh yêu thích & ghi chú sửa trong album cho thợ ảnh.
 */
exports.submitAlbumSelection = async (req, res) => {
  try {
    const clientId = Number(req.params.clientId);
    if (!Number.isInteger(clientId) || clientId <= 0) {
      return res.status(400).json({ success: false, message: "Mã khách hàng không hợp lệ." });
    }

    if (Number(req.auth.userId) !== clientId && req.auth.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Chỉ khách hàng sở hữu album mới có quyền chốt danh sách ảnh yêu thích.",
      });
    }

    const albumTitle = String(req.body?.albumTitle || "").trim();
    if (!albumTitle) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn album cần gửi danh sách ảnh." });
    }

    const [albumPhotos] = await db.execute(
      `SELECT g.gallery_photo_id AS photoId, g.photographer_id AS photographerId,
              g.photo_url AS photoUrl, g.is_favorite AS isFavorite,
              g.edit_note AS editNote, g.selection_status AS selectionStatus,
              cu.full_name AS clientName,
              pp.user_id AS photographerUserId,
              pu.full_name AS photographerName,
              pu.email AS photographerEmail
       FROM client_gallery_photos g
       INNER JOIN users cu ON cu.user_id = g.client_user_id
       LEFT JOIN photographer_profiles pp ON pp.photographer_id = g.photographer_id
       LEFT JOIN users pu ON pu.user_id = pp.user_id
       WHERE g.client_user_id = ? AND g.album_title = ?`,
      [clientId, albumTitle],
    );

    if (!albumPhotos.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy ảnh nào trong album này." });
    }

    if (albumPhotos.some((p) => (p.selectionStatus ?? p.selection_status) === "submitted")) {
      return res.status(409).json({
        success: false,
        message: "Danh sách ảnh yêu thích của album này đã được gửi cho thợ trước đó.",
      });
    }

    const selectedPhotos = albumPhotos.filter((p) => Number(p.isFavorite ?? p.is_favorite) === 1);
    if (!selectedPhotos.length) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng tích chọn ít nhất 1 ảnh yêu thích trước khi gửi cho thợ ảnh!",
      });
    }

    if (selectedPhotos.length > MAX_FAVORITES_PER_ALBUM) {
      return res.status(400).json({
        success: false,
        message: `Chỉ được gửi tối đa ${MAX_FAVORITES_PER_ALBUM} ảnh yêu thích trong một album.`,
      });
    }

    await db.execute(
      `UPDATE client_gallery_photos
       SET selection_status = 'submitted'
       WHERE client_user_id = ? AND album_title = ?`,
      [clientId, albumTitle],
    );

    const io = req.app?.get?.("io");
    const byPhotographer = new Map();
    for (const p of selectedPhotos) {
      const pid = Number(p.photographerId);
      if (!byPhotographer.has(pid)) {
        byPhotographer.set(pid, {
          photographerId: pid,
          photographerUserId: p.photographerUserId ? Number(p.photographerUserId) : null,
          photographerName: p.photographerName,
          photographerEmail: p.photographerEmail,
          clientName: p.clientName,
          photos: [],
        });
      }
      const fileName = extractFileName(p.photoUrl ?? p.photo_url, p.photoId ?? p.gallery_photo_id);
      byPhotographer.get(pid).photos.push({
        photoId: Number(p.photoId),
        fileName,
        editNote: p.editNote ?? p.edit_note ?? "",
      });
    }

    for (const group of byPhotographer.values()) {
      if (io) {
        io.to(`photographer_${group.photographerId}`).emit("client_gallery_selection_submitted", {
          clientUserId: clientId,
          albumTitle,
          selectedCount: group.photos.length,
        });
        if (group.photographerUserId) {
          io.to(`user_${group.photographerUserId}`).emit("client_gallery_selection_submitted", {
            clientUserId: clientId,
            albumTitle,
            selectedCount: group.photos.length,
          });
        }
      }
      try {
        if (group.photographerUserId) {
          await notificationController.createAndEmitNotification({
            userId: group.photographerUserId,
            title: "Khách đã gửi ảnh yêu thích cần sửa",
            message: `${group.clientName || "Khách hàng"} đã chọn ${group.photos.length} ảnh yêu thích kèm ghi chú chỉnh sửa trong Album "${albumTitle}".`,
            type: "system",
            referenceId: clientId,
            io,
          });
        }
        if (group.photographerEmail) {
          emailService.sendClientAlbumSelectionEmail({
            photographerEmail: group.photographerEmail,
            photographerName: group.photographerName,
            clientName: group.clientName,
            albumTitle,
            selectedPhotos: group.photos,
          }).catch(() => {});
        }
      } catch (err) {
        console.error("Lỗi gửi thông báo album selection:", err);
      }
    }

    return res.json({
      success: true,
      message: `Đã gửi danh sách ${selectedPhotos.length} ảnh yêu thích & ghi chú chỉnh sửa tới nhiếp ảnh gia!`,
      data: {
        albumTitle,
        selectedCount: selectedPhotos.length,
        selectionStatus: "submitted",
      },
    });
  } catch (error) {
    console.error("Lỗi gửi danh sách ảnh yêu thích:", error);
    return res.status(500).json({ success: false, message: "Không thể gửi danh sách ảnh yêu thích." });
  }
};

/**
 * POST /api/client-gallery/clients/:clientId/albums/reopen
 * Thợ ảnh mở khóa lại cho khách chọn sửa ảnh trong album.
 */
exports.reopenAlbumSelection = async (req, res) => {
  try {
    const clientId = Number(req.params.clientId);
    if (!Number.isInteger(clientId) || clientId <= 0) {
      return res.status(400).json({ success: false, message: "Mã khách hàng không hợp lệ." });
    }

    if (req.auth.role !== "photographer" && req.auth.role !== "admin") {
      return res.status(403).json({ success: false, message: "Chỉ nhiếp ảnh gia mới có quyền mở khóa lại album." });
    }

    const albumTitle = String(req.body?.albumTitle || "").trim();
    if (!albumTitle) {
      return res.status(400).json({ success: false, message: "Thiếu tên album cần mở khóa." });
    }

    let profile = null;
    if (req.auth.role === "photographer") {
      profile = await getPhotographerProfileByUserId(req.auth.userId);
      if (!profile) {
        return res.status(404).json({ success: false, message: "Tài khoản chưa có hồ sơ nhiếp ảnh gia." });
      }
      await db.execute(
        `UPDATE client_gallery_photos
         SET selection_status = 'selecting'
         WHERE client_user_id = ? AND album_title = ? AND photographer_id = ?`,
        [clientId, albumTitle, profile.photographerId],
      );
    } else {
      await db.execute(
        `UPDATE client_gallery_photos
         SET selection_status = 'selecting'
         WHERE client_user_id = ? AND album_title = ?`,
        [clientId, albumTitle],
      );
    }

    const io = req.app?.get?.("io");
    if (io) {
      const eventPayload = {
        clientUserId: clientId,
        albumTitle,
        action: "reopened",
      };
      io.to(`user_${clientId}`).emit("client_gallery_updated", eventPayload);
      if (profile?.photographerId) {
        io.to(`photographer_${profile.photographerId}`).emit("client_gallery_updated", eventPayload);
      }
    }

    return res.json({
      success: true,
      message: `Đã mở khóa album "${albumTitle}" để khách hàng có thể chỉnh sửa lại lựa chọn ảnh.`,
    });
  } catch (error) {
    console.error("Lỗi mở khóa album:", error);
    return res.status(500).json({ success: false, message: "Không thể mở khóa album." });
  }
};

/**
 * DELETE /api/client-gallery/photos/:photoId
 */
exports.deleteClientGalleryPhoto = async (req, res) => {
  try {
    const photoId = Number(req.params.photoId);
    if (!Number.isInteger(photoId) || photoId <= 0) {
      return res.status(400).json({ success: false, message: "Mã ảnh không hợp lệ." });
    }

    const [rows] = await db.execute(
      `SELECT gallery_photo_id AS photoId, client_user_id AS clientUserId, photographer_id AS photographerId,
              photo_url AS photoUrl
       FROM client_gallery_photos
       WHERE gallery_photo_id = ?`,
      [photoId],
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy bức ảnh này." });
    }

    const photo = rows[0];
    const userId = Number(req.auth.userId);
    const isClientOwner = Number(photo.clientUserId) === userId;
    const isAdmin = req.auth.role === "admin";
    let isUploaderPhotographer = false;

    if (req.auth.role === "photographer") {
      const profile = await getPhotographerProfileByUserId(userId);
      if (profile && Number(profile.photographerId) === Number(photo.photographerId)) {
        isUploaderPhotographer = true;
      }
    }

    if (!isClientOwner && !isUploaderPhotographer && !isAdmin) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền xóa bức ảnh này." });
    }

    await db.execute("DELETE FROM client_gallery_photos WHERE gallery_photo_id = ?", [photoId]);

    // Tự động xóa file ảnh trên Cloudflare R2 nếu ảnh được lưu trên R2
    if (r2StorageService.isR2Configured()) {
      const r2Key = photo.storageKey || r2StorageService.extractKeyFromUrl(photo.photoUrl);
      if (r2Key) {
        r2StorageService.deleteFromR2(r2Key).catch((err) => {
          console.warn("Không thể xóa file trên Cloudflare R2:", err.message);
        });
      }
    }

    const io = req.app?.get?.("io");
    if (io) {
      io.to(`user_${photo.clientUserId}`).emit("client_gallery_updated", {
        clientUserId: Number(photo.clientUserId),
        deletedPhotoId: photoId,
      });
    }

    return res.json({ success: true, message: "Đã xóa ảnh khỏi trang cá nhân." });
  } catch (error) {
    console.error("Lỗi khi xóa ảnh trang cá nhân:", error);
    return res.status(500).json({ success: false, message: "Không thể xóa ảnh." });
  }
};

/**
 * GET /api/client-gallery/photographer/edit-requests
 * Lấy toàn bộ yêu cầu chỉnh sửa ảnh của khách hàng (những ảnh đã tích ❤️ hoặc có ghi chú sửa)
 * để hiển thị trực tiếp lên trang yêu cầu / lịch chụp của nhiếp ảnh gia.
 */
exports.getPhotographerEditRequests = async (req, res) => {
  try {
    if (req.auth.role !== "photographer" && req.auth.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Chỉ nhiếp ảnh gia mới có quyền xem danh sách ảnh khách yêu cầu chỉnh sửa.",
      });
    }

    const profile = await getPhotographerProfileByUserId(req.auth.userId);
    if (!profile && req.auth.role !== "admin") {
      return res.status(404).json({
        success: false,
        message: "Tài khoản chưa có hồ sơ nhiếp ảnh gia.",
      });
    }

    const photographerId = profile ? Number(profile.photographerId) : Number(req.query.photographerId || 0);
    const params = [];
    let filterSql = "";
    if (photographerId > 0) {
      filterSql = "AND g.photographer_id = ?";
      params.push(photographerId);
    }

    const [rows] = await db.execute(
      `SELECT
         g.gallery_photo_id AS photoId,
         g.client_user_id AS clientUserId,
         g.photographer_id AS photographerId,
         g.booking_id AS bookingId,
         g.album_title AS albumTitle,
         g.photo_url AS photoUrl,
         g.caption,
         g.visibility,
         g.is_favorite AS isFavorite,
         g.edit_note AS editNote,
         g.favorited_at AS favoritedAt,
         g.selection_status AS selectionStatus,
         g.created_at AS createdAt,
         cu.full_name AS clientName,
         cu.email AS clientEmail,
         cu.phone AS clientPhone,
         b.booking_code AS bookingCode
       FROM client_gallery_photos g
       INNER JOIN users cu ON cu.user_id = g.client_user_id
       LEFT JOIN bookings b ON b.booking_id = g.booking_id
       WHERE (g.is_favorite = 1 OR (g.edit_note IS NOT NULL AND TRIM(g.edit_note) != ''))
         ${filterSql}
       ORDER BY (g.selection_status = 'submitted') DESC, COALESCE(g.favorited_at, g.created_at) DESC, g.gallery_photo_id ASC`,
      params,
    );

    const groupMap = new Map();
    for (const row of rows) {
      const clientUserId = Number(row.clientUserId ?? row.client_user_id);
      const albumTitle = row.albumTitle ?? row.album_title ?? "Bộ ảnh kỷ niệm";
      const key = `${clientUserId}::${albumTitle}`;
      const isFavorite = Number(row.isFavorite ?? row.is_favorite) === 1;
      const editNote = String(row.editNote ?? row.edit_note ?? "").trim();
      const selectionStatus = row.selectionStatus ?? row.selection_status ?? "selecting";
      const photoId = Number(row.photoId ?? row.gallery_photo_id);
      const photoUrl = row.photoUrl ?? row.photo_url;
      const updatedAt = row.favoritedAt ?? row.favorited_at ?? row.createdAt ?? row.created_at ?? null;

      if (!groupMap.has(key)) {
        groupMap.set(key, {
          clientUserId,
          clientName: row.clientName || "Khách hàng",
          clientEmail: row.clientEmail || "",
          clientPhone: row.clientPhone || "",
          photographerId: Number(row.photographerId ?? row.photographer_id),
          albumTitle,
          bookingId: row.bookingId ? Number(row.bookingId) : null,
          bookingCode: row.bookingCode || null,
          selectionStatus: "selecting",
          selectedCount: 0,
          notedCount: 0,
          latestAt: updatedAt,
          photos: [],
        });
      }

      const group = groupMap.get(key);
      if (selectionStatus === "submitted") group.selectionStatus = "submitted";
      if (isFavorite) group.selectedCount += 1;
      if (editNote) group.notedCount += 1;
      if (updatedAt && (!group.latestAt || new Date(updatedAt) > new Date(group.latestAt))) {
        group.latestAt = updatedAt;
      }

      group.photos.push({
        photoId,
        photoUrl,
        fileName: extractFileName(photoUrl, photoId),
        isFavorite,
        editNote,
        favoritedAt: row.favoritedAt ?? row.favorited_at ?? null,
        selectionStatus,
        caption: row.caption || "",
        createdAt: row.createdAt ?? row.created_at ?? null,
      });
    }

    const groups = Array.from(groupMap.values()).sort((a, b) => {
      if (a.selectionStatus !== b.selectionStatus) {
        return a.selectionStatus === "submitted" ? -1 : 1;
      }
      return new Date(b.latestAt || 0) - new Date(a.latestAt || 0);
    });

    return res.json({
      success: true,
      data: groups,
      summary: {
        totalAlbums: groups.length,
        submittedAlbums: groups.filter((g) => g.selectionStatus === "submitted").length,
        totalPhotos: groups.reduce((acc, g) => acc + g.photos.length, 0),
        submittedPhotos: groups
          .filter((g) => g.selectionStatus === "submitted")
          .reduce((acc, g) => acc + g.selectedCount, 0),
      },
    });
  } catch (error) {
    console.error("Lỗi khi tải yêu cầu chỉnh sửa ảnh của thợ:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể tải danh sách ảnh khách yêu cầu chỉnh sửa.",
    });
  }
};
