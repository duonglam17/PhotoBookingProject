/**
 * controllers/adminMoodboardController.js
 * Quản lý Moodboard cảm hứng từ Pinterest do Admin biên tập, chấm điểm phù hợp (thang 10)
 * và đẩy lên Trang chủ chính để khách hàng tham khảo.
 */

const db = require("../config/db");
const moodboardService = require("../services/moodboardService");
const { evaluatePinterestWithAI } = require("../services/aiMoodboardScoringService");

function formatFeaturedRow(row) {
  let tags = [];
  try {
    tags = typeof row.extracted_tags === "string"
      ? JSON.parse(row.extracted_tags)
      : (Array.isArray(row.extracted_tags) ? row.extracted_tags : []);
  } catch {
    tags = [];
  }

  return {
    featuredId: row.featured_id,
    themeName: row.theme_name,
    category: row.category,
    pinterestUrl: row.pinterest_url,
    extractedImageUrl: row.extracted_image_url,
    extractedTitle: row.extracted_title || "",
    extractedContent: row.extracted_content || "",
    extractedTags: tags,
    pinterestAuthor: row.pinterest_author || "",
    adminComment: row.admin_comment || "",
    suitabilityScore: Number(row.suitability_score || 0),
    scoreReason: row.score_reason || "",
    isPublished: Boolean(row.is_published),
    createdBy: row.created_by || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeScore(rawScore, fallbackScore = 8.5) {
  if (rawScore === undefined || rawScore === null || rawScore === "") {
    return fallbackScore;
  }
  const num = Number(rawScore);
  if (!Number.isFinite(num)) return null;
  if (num < 0 || num > 10) return null;
  return Math.round(num * 10) / 10;
}

/**
 * GET /api/moodboard/featured
 * Công khai: Lấy danh sách Moodboard đã được Admin đẩy lên trang chủ chính
 */
async function getPublicFeaturedMoodboards(req, res) {
  try {
    const category = String(req.query.category || "all").trim();
    const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 12));

    let sql = `
      SELECT * FROM featured_moodboards
      WHERE is_published = 1
    `;
    const params = [];

    if (category && category !== "all") {
      sql += " AND category = ?";
      params.push(category);
    }

    sql += ` ORDER BY suitability_score DESC, updated_at DESC LIMIT ${limit}`;

    const [rows] = await db.execute(sql, params);
    return res.json({
      success: true,
      data: rows.map(formatFeaturedRow),
    });
  } catch (err) {
    console.error("Lỗi tải moodboard trang chủ:", err);
    return res.status(500).json({ success: false, message: "Không thể tải danh sách moodboard tham khảo." });
  }
}

/**
 * GET /api/admin/moodboards
 * Admin: Lấy toàn bộ danh sách moodboard (cả đã đẩy lên trang chủ và bản nháp)
 */
async function listAdminMoodboards(req, res) {
  try {
    const [rows] = await db.execute(
      "SELECT * FROM featured_moodboards ORDER BY updated_at DESC, featured_id DESC"
    );
    return res.json({
      success: true,
      data: rows.map(formatFeaturedRow),
    });
  } catch (err) {
    console.error("Lỗi tải danh sách moodboard admin:", err);
    return res.status(500).json({ success: false, message: "Lỗi tải danh sách moodboard quản trị." });
  }
}

/**
 * POST /api/admin/moodboards/preview-pinterest
 * Admin: Dán link Pinterest + tên chủ đề để lọc ảnh, lọc nội dung và chấm điểm phù hợp trên thang 10
 */
async function previewPinterestMoodboard(req, res) {
  try {
    const { pinterestUrl, themeName = "", category = "concept" } = req.body || {};
    const url = String(pinterestUrl || "").trim();

    if (!url || (!url.includes("pinterest.") && !url.includes("pin.it/"))) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập đường dẫn Pinterest hợp lệ (pinterest.com/pin/... hoặc pin.it/...).",
      });
    }

    const extracted = await moodboardService.extractPinterestImage(url);
    const evaluation = await evaluatePinterestWithAI({ themeName, category, extracted });

    return res.json({
      success: true,
      data: {
        pinterestUrl: url,
        extractedImageUrl: extracted.photoUrl,
        extractedTitle: extracted.title || "",
        extractedContent: extracted.extractedContent || "",
        extractedTags: extracted.tags || [],
        pinterestAuthor: extracted.author || "",
        suitabilityScore: evaluation.suitabilityScore,
        scoreReason: evaluation.scoreReason,
        aiComment: evaluation.aiComment || "",
        scoringEngine: evaluation.engine || "smart-heuristic",
        extractionSucceeded: Boolean(extracted.success),
      },
    });
  } catch (err) {
    console.error("Lỗi phân tích link Pinterest:", err);
    return res.status(500).json({ success: false, message: "Không thể lọc dữ liệu từ link Pinterest lúc này." });
  }
}

/**
 * POST /api/admin/moodboards
 * Admin: Tạo Moodboard mới từ link Pinterest và đẩy lên trang chủ chính
 */
async function createFeaturedMoodboard(req, res) {
  try {
    const body = req.body || {};
    const themeName = String(body.themeName || "").trim();
    const category = String(body.category || "concept").trim() || "concept";
    const pinterestUrl = String(body.pinterestUrl || "").trim();
    const adminComment = String(body.adminComment || "").trim();
    const isPublished = body.isPublished !== undefined ? (body.isPublished ? 1 : 0) : 1;

    if (!themeName) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập tên chủ đề cho moodboard." });
    }
    if (!pinterestUrl) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập đường dẫn link Pinterest." });
    }

    let extractedImageUrl = String(body.extractedImageUrl || "").trim();
    let extractedTitle = String(body.extractedTitle || "").trim();
    let extractedContent = String(body.extractedContent || "").trim();
    let extractedTags = Array.isArray(body.extractedTags) ? body.extractedTags : [];
    let pinterestAuthor = String(body.pinterestAuthor || "").trim();
    let scoreReason = String(body.scoreReason || "").trim();
    let autoScore = 8.5;

    if (!extractedImageUrl) {
      const extracted = await moodboardService.extractPinterestImage(pinterestUrl);
      const evaluation = await evaluatePinterestWithAI({ themeName, category, extracted });
      extractedImageUrl = extracted.photoUrl;
      extractedTitle = extractedTitle || extracted.title || themeName;
      extractedContent = extractedContent || extracted.extractedContent || "";
      extractedTags = extractedTags.length ? extractedTags : (extracted.tags || ["pinterest"]);
      pinterestAuthor = pinterestAuthor || extracted.author || "";
      scoreReason = scoreReason || evaluation.scoreReason;
      autoScore = evaluation.suitabilityScore;
    }

    const finalScore = normalizeScore(body.suitabilityScore, autoScore);
    if (finalScore === null) {
      return res.status(400).json({ success: false, message: "Điểm độ phù hợp phải nằm trong thang điểm từ 0 đến 10." });
    }

    const [insertRes] = await db.execute(
      `INSERT INTO featured_moodboards
         (theme_name, category, pinterest_url, extracted_image_url, extracted_title, extracted_content, extracted_tags, pinterest_author, admin_comment, suitability_score, score_reason, is_published, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        themeName,
        category,
        pinterestUrl,
        extractedImageUrl,
        extractedTitle,
        extractedContent,
        JSON.stringify(extractedTags),
        pinterestAuthor,
        adminComment,
        finalScore,
        scoreReason,
        isPublished,
        req.auth?.userId || null,
      ]
    );

    const [rows] = await db.execute(
      "SELECT * FROM featured_moodboards WHERE featured_id = ? LIMIT 1",
      [insertRes.insertId]
    );

    return res.status(201).json({
      success: true,
      message: isPublished
        ? "Đã tạo moodboard và đẩy lên trang chủ chính thành công!"
        : "Đã lưu moodboard vào danh sách quản trị.",
      data: formatFeaturedRow(rows[0]),
    });
  } catch (err) {
    console.error("Lỗi tạo moodboard admin:", err);
    return res.status(500).json({ success: false, message: "Không thể lưu moodboard lúc này." });
  }
}

/**
 * PUT /api/admin/moodboards/:id
 * Admin: Cập nhật chủ đề, nhận xét, điểm thang 10, link Pinterest hoặc trạng thái hiển thị
 */
async function updateFeaturedMoodboard(req, res) {
  try {
    const featuredId = Number(req.params.id);
    if (!featuredId || Number.isNaN(featuredId)) {
      return res.status(400).json({ success: false, message: "Mã moodboard không hợp lệ." });
    }

    const [existingRows] = await db.execute(
      "SELECT * FROM featured_moodboards WHERE featured_id = ? LIMIT 1",
      [featuredId]
    );
    if (!existingRows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy moodboard cần cập nhật." });
    }

    const existing = existingRows[0];
    const body = req.body || {};

    const themeName = body.themeName !== undefined ? String(body.themeName).trim() : existing.theme_name;
    const category = body.category !== undefined ? String(body.category).trim() : existing.category;
    const pinterestUrl = body.pinterestUrl !== undefined ? String(body.pinterestUrl).trim() : existing.pinterest_url;
    const adminComment = body.adminComment !== undefined ? String(body.adminComment).trim() : (existing.admin_comment || "");
    const isPublished = body.isPublished !== undefined ? (body.isPublished ? 1 : 0) : existing.is_published;

    if (!themeName || !pinterestUrl) {
      return res.status(400).json({ success: false, message: "Tên chủ đề và link Pinterest không được để trống." });
    }

    let extractedImageUrl = body.extractedImageUrl !== undefined ? String(body.extractedImageUrl).trim() : existing.extracted_image_url;
    let extractedTitle = body.extractedTitle !== undefined ? String(body.extractedTitle).trim() : (existing.extracted_title || "");
    let extractedContent = body.extractedContent !== undefined ? String(body.extractedContent).trim() : (existing.extracted_content || "");
    let extractedTags = body.extractedTags !== undefined
      ? body.extractedTags
      : (typeof existing.extracted_tags === "string" ? JSON.parse(existing.extracted_tags || "[]") : (existing.extracted_tags || []));
    let pinterestAuthor = body.pinterestAuthor !== undefined ? String(body.pinterestAuthor).trim() : (existing.pinterest_author || "");
    let scoreReason = body.scoreReason !== undefined ? String(body.scoreReason).trim() : (existing.score_reason || "");

    // Nếu admin đổi sang link Pinterest mới mà chưa truyền ảnh trích xuất mới, tự động lọc lại từ Pinterest
    if (pinterestUrl !== existing.pinterest_url && !body.extractedImageUrl) {
      const extracted = await moodboardService.extractPinterestImage(pinterestUrl);
      const evaluation = await evaluatePinterestWithAI({ themeName, category, extracted });
      extractedImageUrl = extracted.photoUrl;
      extractedTitle = extracted.title || themeName;
      extractedContent = extracted.extractedContent || "";
      extractedTags = extracted.tags || ["pinterest"];
      pinterestAuthor = extracted.author || "";
      scoreReason = evaluation.scoreReason;
    }

    const finalScore = normalizeScore(body.suitabilityScore, Number(existing.suitability_score || 8.5));
    if (finalScore === null) {
      return res.status(400).json({ success: false, message: "Điểm độ phù hợp phải nằm trong thang điểm từ 0 đến 10." });
    }

    await db.execute(
      `UPDATE featured_moodboards
       SET theme_name = ?, category = ?, pinterest_url = ?, extracted_image_url = ?, extracted_title = ?,
           extracted_content = ?, extracted_tags = ?, pinterest_author = ?, admin_comment = ?,
           suitability_score = ?, score_reason = ?, is_published = ?, updated_at = CURRENT_TIMESTAMP
       WHERE featured_id = ?`,
      [
        themeName,
        category,
        pinterestUrl,
        extractedImageUrl,
        extractedTitle,
        extractedContent,
        JSON.stringify(extractedTags),
        pinterestAuthor,
        adminComment,
        finalScore,
        scoreReason,
        isPublished,
        featuredId,
      ]
    );

    const [updatedRows] = await db.execute(
      "SELECT * FROM featured_moodboards WHERE featured_id = ? LIMIT 1",
      [featuredId]
    );

    return res.json({
      success: true,
      message: "Đã cập nhật moodboard thành công.",
      data: formatFeaturedRow(updatedRows[0]),
    });
  } catch (err) {
    console.error("Lỗi cập nhật moodboard admin:", err);
    return res.status(500).json({ success: false, message: "Không thể cập nhật moodboard lúc này." });
  }
}

/**
 * PATCH /api/admin/moodboards/:id/publish
 * Admin: Bật/tắt đẩy moodboard lên trang chủ chính
 */
async function togglePublishMoodboard(req, res) {
  try {
    const featuredId = Number(req.params.id);
    const [rows] = await db.execute(
      "SELECT featured_id, is_published FROM featured_moodboards WHERE featured_id = ? LIMIT 1",
      [featuredId]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: "Không tìm thấy moodboard." });
    }

    const nextState = req.body && req.body.isPublished !== undefined
      ? (req.body.isPublished ? 1 : 0)
      : (rows[0].is_published ? 0 : 1);

    await db.execute(
      "UPDATE featured_moodboards SET is_published = ?, updated_at = CURRENT_TIMESTAMP WHERE featured_id = ?",
      [nextState, featuredId]
    );

    return res.json({
      success: true,
      message: nextState ? "Đã đẩy moodboard lên trang chủ chính!" : "Đã ẩn moodboard khỏi trang chủ.",
      data: { featuredId, isPublished: Boolean(nextState) },
    });
  } catch (err) {
    console.error("Lỗi bật/tắt xuất bản moodboard:", err);
    return res.status(500).json({ success: false, message: "Không thể thay đổi trạng thái hiển thị." });
  }
}

/**
 * DELETE /api/admin/moodboards/:id
 * Admin: Xóa moodboard
 */
async function deleteFeaturedMoodboard(req, res) {
  try {
    const featuredId = Number(req.params.id);
    const [result] = await db.execute(
      "DELETE FROM featured_moodboards WHERE featured_id = ?",
      [featuredId]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ success: false, message: "Không tìm thấy moodboard cần xóa." });
    }

    return res.json({
      success: true,
      message: "Đã xóa moodboard thành công.",
    });
  } catch (err) {
    console.error("Lỗi xóa moodboard admin:", err);
    return res.status(500).json({ success: false, message: "Không thể xóa moodboard lúc này." });
  }
}

module.exports = {
  getPublicFeaturedMoodboards,
  listAdminMoodboards,
  previewPinterestMoodboard,
  createFeaturedMoodboard,
  updateFeaturedMoodboard,
  togglePublishMoodboard,
  deleteFeaturedMoodboard,
};
