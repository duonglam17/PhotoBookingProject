const assert = require("node:assert/strict");
const { test } = require("node:test");
const r2StorageService = require("../services/r2StorageService");

const R2_KEYS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_NAME",
  "R2_PUBLIC_URL",
];

function withTempR2Env(values, fn) {
  const backup = {};
  for (const k of R2_KEYS) {
    backup[k] = process.env[k];
    if (values[k] === undefined) delete process.env[k];
    else process.env[k] = values[k];
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const k of R2_KEYS) {
        if (backup[k] === undefined) delete process.env[k];
        else process.env[k] = backup[k];
      }
    });
}

test("isR2Configured returns false when env vars are empty and true when complete", async () => {
  await withTempR2Env({}, () => {
    assert.equal(r2StorageService.isR2Configured(), false);
  });

  await withTempR2Env(
    {
      R2_ACCOUNT_ID: "demo-account-id",
      R2_ACCESS_KEY_ID: "demo-access-key",
      R2_SECRET_ACCESS_KEY: "demo-secret-key",
      R2_BUCKET_NAME: "pdun-photos",
      R2_PUBLIC_URL: "https://pub-demo.r2.dev/",
    },
    () => {
      assert.equal(r2StorageService.isR2Configured(), true);
      assert.equal(r2StorageService.getR2Config().publicUrl, "https://pub-demo.r2.dev");
    }
  );
});

test("buildObjectKey sanitizes folder path and preserves extension", () => {
  const key = r2StorageService.buildObjectKey("wedding-01.PNG", "../albums/client 1/");
  assert.ok(key.startsWith("albums/client1/img-"));
  assert.ok(key.endsWith(".png"));
});

test("createPresignedUploadUrl generates valid S3/R2 signed upload URL and public CDN URL", async () => {
  await withTempR2Env(
    {
      R2_ACCOUNT_ID: "demo-account-123",
      R2_ACCESS_KEY_ID: "AKIAEXAMPLE123",
      R2_SECRET_ACCESS_KEY: "SECRETEXAMPLE456",
      R2_BUCKET_NAME: "pdun-photos",
      R2_PUBLIC_URL: "https://cdn.pdunfoto.vn",
    },
    async () => {
      const signed = await r2StorageService.createPresignedUploadUrl({
        filename: "album-photo.jpg",
        contentType: "image/jpeg",
        folder: "galleries",
      });

      assert.ok(signed.uploadUrl.includes("demo-account-123.r2.cloudflarestorage.com"));
      assert.ok(signed.uploadUrl.includes("X-Amz-Signature="));
      assert.ok(signed.publicUrl.startsWith("https://cdn.pdunfoto.vn/galleries/img-"));
      assert.equal(signed.expiresIn, 300);
    }
  );
});
