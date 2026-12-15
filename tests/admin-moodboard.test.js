const assert = require("node:assert/strict");
const { after, beforeEach, test } = require("node:test");
const db = require("../config/db");
const moodboardService = require("../services/moodboardService");
const { evaluatePinterestWithAI } = require("../services/aiMoodboardScoringService");
const adminMoodboardController = require("../controllers/adminMoodboardController");

const originalExecute = db.execute;
let mockFeaturedMoodboards;

function createRes() {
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
    },
  };
}

function createReq(overrides = {}) {
  return {
    params: {},
    query: {},
    body: {},
    auth: { userId: 1, role: "admin" },
    ...overrides,
  };
}

beforeEach(() => {
  mockFeaturedMoodboards = [];

  db.execute = async (sql, params = []) => {
    const s = String(sql).trim();

    if (s.startsWith("INSERT INTO featured_moodboards")) {
      const newId = mockFeaturedMoodboards.length + 1;
      const [
        theme_name,
        category,
        pinterest_url,
        extracted_image_url,
        extracted_title,
        extracted_content,
        extracted_tags,
        pinterest_author,
        admin_comment,
        suitability_score,
        score_reason,
        is_published,
        created_by,
      ] = params;
      const row = {
        featured_id: newId,
        theme_name,
        category,
        pinterest_url,
        extracted_image_url,
        extracted_title,
        extracted_content,
        extracted_tags,
        pinterest_author,
        admin_comment,
        suitability_score,
        score_reason,
        is_published,
        created_by,
        created_at: new Date(),
        updated_at: new Date(),
      };
      mockFeaturedMoodboards.push(row);
      return [{ insertId: newId }];
    }

    if (s.includes("FROM featured_moodboards") && s.includes("WHERE featured_id = ?")) {
      const id = Number(params[0]);
      const found = mockFeaturedMoodboards.find((r) => r.featured_id === id);
      return [found ? [{ ...found }] : []];
    }

    if (s.includes("FROM featured_moodboards") && s.includes("WHERE is_published = 1")) {
      let rows = mockFeaturedMoodboards.filter((r) => r.is_published === 1);
      if (s.includes("AND category = ?") && params[0]) {
        rows = rows.filter((r) => r.category === params[0]);
      }
      return [rows.map((r) => ({ ...r }))];
    }

    if (s.includes("FROM featured_moodboards")) {
      return [mockFeaturedMoodboards.map((r) => ({ ...r }))];
    }

    if (s.startsWith("UPDATE featured_moodboards") && s.includes("SET is_published = ?")) {
      const [nextState, id] = params;
      const found = mockFeaturedMoodboards.find((r) => r.featured_id === Number(id));
      if (found) found.is_published = nextState;
      return [{ affectedRows: found ? 1 : 0 }];
    }

    if (s.startsWith("UPDATE featured_moodboards")) {
      const id = Number(params[params.length - 1]);
      const found = mockFeaturedMoodboards.find((r) => r.featured_id === id);
      if (found) {
        found.theme_name = params[0];
        found.category = params[1];
        found.pinterest_url = params[2];
        found.extracted_image_url = params[3];
        found.extracted_title = params[4];
        found.extracted_content = params[5];
        found.extracted_tags = params[6];
        found.pinterest_author = params[7];
        found.admin_comment = params[8];
        found.suitability_score = params[9];
        found.score_reason = params[10];
        found.is_published = params[11];
      }
      return [{ affectedRows: found ? 1 : 0 }];
    }

    if (s.startsWith("DELETE FROM featured_moodboards")) {
      const id = Number(params[0]);
      const idx = mockFeaturedMoodboards.findIndex((r) => r.featured_id === id);
      if (idx !== -1) {
        mockFeaturedMoodboards.splice(idx, 1);
        return [{ affectedRows: 1 }];
      }
      return [{ affectedRows: 0 }];
    }

    return [[]];
  };
});

after(() => {
  db.execute = originalExecute;
});

test("evaluatePinterestSuitability scores theme and extracted content on a 0-10 scale", () => {
  const result = moodboardService.evaluatePinterestSuitability("Kỷ yếu áo dài thanh xuân", {
    success: true,
    photoUrl: "https://i.pinimg.com/736x/1d/8f/76/1d8f766c9059d551916ba20323d0bac9.jpg",
    title: "Concept chụp ảnh kỉ yếu áo dài",
    extractedContent: "Kỉ yếu thanh xuân, Chụp ảnh áo dài, Nữ sinh",
    tags: ["pinterest", "kỉ yếu", "áo dài"],
  });

  assert.ok(result.suitabilityScore >= 7.5 && result.suitabilityScore <= 10);
  assert.ok(result.scoreReason.includes("/10"));
});

test("previewPinterestMoodboard rejects non-Pinterest URLs with HTTP 400", async () => {
  const req = createReq({
    body: { pinterestUrl: "https://example.com/not-pinterest", themeName: "Test" },
  });
  const res = createRes();

  await adminMoodboardController.previewPinterestMoodboard(req, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
});

test("createFeaturedMoodboard validates suitabilityScore range 0..10 and publishes to homepage", async () => {
  // Invalid score (> 10)
  const badReq = createReq({
    body: {
      themeName: "Ảnh cưới tối giản",
      pinterestUrl: "https://www.pinterest.com/pin/1041105638873383220/",
      extractedImageUrl: "https://i.pinimg.com/736x/1d/8f/76/1d8f766c9059d551916ba20323d0bac9.jpg",
      suitabilityScore: 12,
    },
  });
  const badRes = createRes();
  await adminMoodboardController.createFeaturedMoodboard(badReq, badRes);
  assert.equal(badRes.statusCode, 400);

  // Valid moodboard pushed to homepage
  const goodReq = createReq({
    body: {
      themeName: "Kỷ yếu áo dài sân trường",
      category: "graduation",
      pinterestUrl: "https://www.pinterest.com/pin/1041105638873383220/",
      extractedImageUrl: "https://i.pinimg.com/736x/1d/8f/76/1d8f766c9059d551916ba20323d0bac9.jpg",
      extractedTitle: "Concept chụp ảnh kỉ yếu",
      extractedContent: "Kỉ yếu thanh xuân, Chụp ảnh áo dài, Nữ sinh",
      extractedTags: ["pinterest", "áo dài", "kỉ yếu"],
      adminComment: "Ánh nắng nhẹ xuyên tán cây rất hợp chụp buổi sáng.",
      suitabilityScore: 9.2,
      isPublished: true,
    },
  });
  const goodRes = createRes();
  await adminMoodboardController.createFeaturedMoodboard(goodReq, goodRes);

  assert.equal(goodRes.statusCode, 201);
  assert.equal(goodRes.body.success, true);
  assert.equal(goodRes.body.data.suitabilityScore, 9.2);
  assert.equal(goodRes.body.data.isPublished, true);

  // Public homepage endpoint returns published moodboard
  const pubReq = createReq({ query: { category: "graduation" } });
  const pubRes = createRes();
  await adminMoodboardController.getPublicFeaturedMoodboards(pubReq, pubRes);
  assert.equal(pubRes.statusCode, 200);
  assert.equal(pubRes.body.data.length, 1);
  assert.equal(pubRes.body.data[0].themeName, "Kỷ yếu áo dài sân trường");

  // Toggle unpublish hides it from homepage
  const toggleReq = createReq({ params: { id: "1" }, body: { isPublished: false } });
  const toggleRes = createRes();
  await adminMoodboardController.togglePublishMoodboard(toggleReq, toggleRes);
  assert.equal(toggleRes.statusCode, 200);
  assert.equal(toggleRes.body.data.isPublished, false);

  const pubResAfter = createRes();
  await adminMoodboardController.getPublicFeaturedMoodboards(pubReq, pubResAfter);
  assert.equal(pubResAfter.body.data.length, 0);
});

test("evaluatePinterestWithAI differentiates matching themes vs mismatched categories", async () => {
  const highMatch = await evaluatePinterestWithAI({
    themeName: "Kỷ yếu áo dài nữ sinh sân trường",
    category: "graduation",
    extracted: {
      success: true,
      photoUrl: "https://i.pinimg.com/736x/1d/8f/76/1d8f766c9059d551916ba20323d0bac9.jpg",
      title: "Concept chụp ảnh kỉ yếu áo dài",
      extractedContent: "Kỉ yếu thanh xuân, Chụp ảnh áo dài, Nữ sinh sân trường nắng nhẹ",
      tags: ["pinterest", "kỉ yếu", "áo dài", "nữ sinh"],
    },
  });

  const mismatched = await evaluatePinterestWithAI({
    themeName: "Ảnh cưới Tuxedo sang trọng",
    category: "wedding",
    extracted: {
      success: true,
      photoUrl: "https://i.pinimg.com/736x/ab/cd/ef/abcdef123456.jpg",
      title: "Concept chụp ảnh kỉ yếu áo dài",
      extractedContent: "Kỉ yếu thanh xuân, Chụp ảnh áo dài, Nữ sinh sân trường",
      tags: ["pinterest", "kỉ yếu", "áo dài"],
    },
  });

  assert.ok(highMatch.suitabilityScore > mismatched.suitabilityScore);
  assert.ok(highMatch.suitabilityScore >= 8.0);
  assert.ok(mismatched.suitabilityScore < 7.0);
  assert.ok(highMatch.aiComment.length > 10);
});
