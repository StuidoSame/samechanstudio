import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { STORE_CATALOG, getStoreApp, getStoreListing, isOfficialStoreUrl } from "../app/lib/storeCatalog.ts";
import { safeUrl, detectContentLocale, imageDimensions, normalizeApple, normalizeGoogle, synchronize, writeSnapshotAtomic, STOREFRONTS } from "../scripts/store-sync.mjs";

const storefront = STOREFRONTS[0];
const fetchedAt = "2026-12-01T00:00:00.000Z";
const appleRow = {
  trackId: 123, wrapperType: "software", trackName: "Official title", sellerName: "SAME STUDIO",
  trackViewUrl: "https://apps.apple.com/kr/app/example/id123", description: "한국어 설명", version: "1.2.3",
  screenshotUrls: ["https://is1-ssl.mzstatic.com/image/example.jpg"], ipadScreenshotUrls: [],
};
const apple = (row = appleRow) => ({ resultCount: 1, results: [row] });
const dimensions = async () => ({ width: 320, height: 480 });

test("every catalog app tracks both store states independently; ZESTOC stays unreleased", () => {
  assert.equal(STORE_CATALOG.length, 8);
  assert.equal(getStoreApp("pulto")?.id, "runtronome");
  for (const app of STORE_CATALOG) {
    assert.deepEqual(Object.keys(app.stores), ["apple", "google"]);
    for (const platform of ["apple", "google"]) {
      const row = getStoreListing(app.id, platform, "ko");
      assert.ok(row);
      if (row.status !== "published") assert.equal(row.url, undefined);
      if (platform === "google") assert.notEqual(row.screenshotSource, "local", "Apple local images must never fill Google gallery");
    }
  }
  for (const platform of ["apple", "google"]) {
    const row = getStoreListing("zestoc", platform, "en");
    assert.equal(row.status, "coming-soon");
    assert.equal(row.url, undefined);
    assert.equal(row.version, undefined);
    assert.deepEqual(row.screenshots, []);
  }
  assert.equal(getStoreListing("missing", "apple", "en"), undefined);
});

test("store and asset allowlists reject credentials, lookalike hosts and active schemes", () => {
  for (const value of ["javascript:alert(1)", "https://apps.apple.com.evil.test/kr/app/id123", "https://u:p@apps.apple.com/kr/app/id123", "http://apps.apple.com/kr/app/id123"]) {
    assert.equal(safeUrl(value, "apple-store"), undefined);
    assert.equal(isOfficialStoreUrl(value, "apple"), false);
  }
  assert.equal(safeUrl("https://evil-mzstatic.com/image/a.jpg", "apple-image"), undefined);
  assert.equal(safeUrl("https://evil.test/path", "support"), undefined);
  assert.ok(safeUrl("https://play.google.com/store/apps/details/Example?id=com.example", "google-store"));
});

test("content language never follows country blindly and Han-only text stays unknown", () => {
  assert.equal(detectContentLocale("한국어 설명"), "ko");
  assert.equal(detectContentLocale("これは日本語の説明です"), "ja");
  assert.equal(detectContentLocale("Save places and memories."), "en");
  assert.equal(detectContentLocale("保存地點與回憶"), null);
  assert.equal(detectContentLocale(undefined), null);
});

test("Apple snapshot validates exact identity and uses measured dimensions", async () => {
  const row = await normalizeApple(apple(), { appleId: "123", storefront: STOREFRONTS[1], fetchedAt, dimensions });
  assert.equal(row.sourceLocale, "ko");
  assert.equal(row.storefrontLocale, "en");
  assert.equal(row.rating, undefined);
  assert.equal(row.ratingCount, undefined);
  assert.deepEqual(row.screenshots[0], { src: appleRow.screenshotUrls[0], width: 320, height: 480, device: "phone" });
  await assert.rejects(normalizeApple(apple(), { appleId: "456", storefront, fetchedAt, dimensions }), /identity mismatch/);
  await assert.rejects(normalizeApple(apple({ ...appleRow, sellerName: "Other publisher" }), { appleId: "123", storefront, fetchedAt, dimensions }), /developer/);
  await assert.rejects(normalizeApple(apple(), { appleId: "123", storefront, fetchedAt, dimensions: async () => { throw new Error("unavailable"); } }), /unavailable/);
});

test("Google public JSON-LD and explicit screenshot elements preserve real platform data", async () => {
  const json = { "@type": "SoftwareApplication", name: "Example", url: "https://play.google.com/store/apps/details/Example?id=com.example", author: { name: "SAME STUDIO" }, description: "Short public summary", image: "https://play-lh.googleusercontent.com/icon" };
  const html = `<script type="application/ld+json">${JSON.stringify(json)}</script><div data-g-id="description" inert>Full &amp; actual<br>description</div><img src="https://play-lh.googleusercontent.com/screenshot=w526-h296" srcset="https://play-lh.googleusercontent.com/screenshot=w1052-h592 2x" data-screenshot-index="0"><img src="https://play-lh.googleusercontent.com/unrelated">`;
  const row = await normalizeGoogle(html, { androidPackage: "com.example", storefront, fetchedAt, dimensions });
  assert.equal(row.description, "Full & actual\ndescription");
  assert.equal(row.shortDescription, "Short public summary");
  assert.equal(row.screenshots.length, 1);
  assert.equal(row.screenshots[0].src, "https://play-lh.googleusercontent.com/screenshot=w1052-h592");
  assert.equal(row.rating, undefined);
  assert.equal(row.ratingCount, undefined);
  assert.equal(row.version, undefined);
  await assert.rejects(normalizeGoogle(html, { androidPackage: "com.other", storefront, fetchedAt, dimensions }), /unavailable/);
  await assert.rejects(normalizeGoogle("<html>Consent or blocked</html>", { androidPackage: "com.example", storefront, fetchedAt, dimensions }), /unavailable/);
});

test("sync retains failed locale byte values, replaces only successes and reports failures", async () => {
  const old = { status: "published", fetchedAt: "2025-01-01T00:00:00.000Z", title: "Last good" };
  const previous = { schemaVersion: 1, listings: { sample: { apple: { ko: old, en: old } } } };
  const result = await synchronize(previous, {
    sourceConfig: { sample: { appleId: "123" } }, storefronts: STOREFRONTS.slice(0, 2),
    now: () => fetchedAt, dimensions, appleMinIntervalMs: 0,
    fetchImpl: async (url) => url.includes("country=kr") ? new Response("service unavailable", { status: 503 }) : new Response(JSON.stringify(apple())),
  });
  assert.equal(result.updated, 1);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].retained, true);
  assert.equal(result.failures[0].reason, "HTTP 503");
  assert.deepEqual(result.snapshot.listings.sample.apple.ko, old);
  assert.equal(result.snapshot.listings.sample.apple.en.fetchedAt, fetchedAt);
  assert.deepEqual(previous.listings.sample.apple.en, old, "input must remain unchanged");
  const failed = await synchronize(previous, {
    sourceConfig: { sample: { appleId: "123" } }, storefronts: [storefront],
    fetchImpl: async () => { throw new Error("TimeoutError"); },
  });
  assert.equal(failed.updated, 0);
  assert.deepEqual(failed.snapshot, previous);
  await assert.rejects(synchronize({ schemaVersion: 2, listings: {} }), /refusing to overwrite/);
  let called = false;
  const exhausted = await synchronize(previous, {
    sourceConfig: { sample: { appleId: "123" } }, storefronts: [storefront], timeBudgetMs: 0,
    fetchImpl: async () => { called = true; throw new Error("must not request"); },
  });
  assert.equal(called, false);
  assert.equal(exhausted.failures[0].reason, "sync time budget exhausted");
  assert.deepEqual(exhausted.snapshot, previous);
});

test("PNG dimensions come from bytes and atomic writes replace complete JSON only", async () => {
  const png = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png);
  png.writeUInt32BE(123, 16); png.writeUInt32BE(456, 20);
  assert.deepEqual(imageDimensions(png), { width: 123, height: 456 });
  assert.equal(imageDimensions(Buffer.from("not an image")), undefined);
  const directory = await mkdtemp(join(tmpdir(), "same-store-sync-"));
  try {
    const path = join(directory, "snapshot.json");
    await writeFile(path, "previous");
    await writeSnapshotAtomic(path, { schemaVersion: 1, listings: {} });
    assert.deepEqual(JSON.parse(await readFile(path, "utf8")), { schemaVersion: 1, listings: {} });
  } finally { await rm(directory, { recursive: true }); }
});
