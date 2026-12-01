import { readFile, writeFile, rename, unlink } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import sources from "../app/lib/storeSources.json" with { type: "json" };

export const STOREFRONTS = [
  { locale: "ko", country: "kr", appleLanguage: "ko_kr", googleLanguage: "ko" },
  { locale: "en", country: "us", appleLanguage: "en_us", googleLanguage: "en" },
  { locale: "ja", country: "jp", appleLanguage: "ja_jp", googleLanguage: "ja" },
  { locale: "zh-CN", country: "cn", appleLanguage: "zh_cn", googleLanguage: "zh_CN" },
  { locale: "zh-TW", country: "tw", appleLanguage: "zh_tw", googleLanguage: "zh_TW" },
];

const SNAPSHOT_PATH = fileURLToPath(new URL("../app/lib/storeSnapshots.json", import.meta.url));
const MAX_JSON_BYTES = 3_000_000;
const MAX_HTML_BYTES = 5_000_000;
const TIMEOUT_MS = 15_000;
const EXPECTED_DEVELOPER = /same\s*(studio|chan)|김새임|saeim\s*kim|kim\s*saeim/i;

export function safeUrl(value, kind) {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return undefined;
    const host = url.hostname;
    const allowed = kind === "apple-store" ? host === "apps.apple.com" :
      kind === "google-store" ? host === "play.google.com" && /^\/store\/apps\/details(?:\/[^/]+)?$/.test(url.pathname) :
      kind === "apple-image" ? host.endsWith(".mzstatic.com") :
      kind === "google-image" ? host.endsWith(".googleusercontent.com") || host.endsWith(".gstatic.com") :
      kind === "support" ? host === "samestudio.kr" || host === "www.samestudio.kr" : false;
    return allowed ? url.href : undefined;
  } catch { return undefined; }
}

function textValue(value) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
function finiteNumber(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? value : undefined;
}
function dateValue(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : undefined;
}
function compact(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));
}

// Lookup and public Play pages may ignore locale parameters. Region is never language proof.
// Han-only text stays unknown: no conversion or guessed Simplified/Traditional labeling.
export function detectContentLocale(description) {
  if (!description) return null;
  if (/[\uac00-\ud7af]/u.test(description)) return "ko";
  if (/[\u3040-\u30ff]/u.test(description)) return "ja";
  if (/[\u3400-\u9fff]/u.test(description)) return null;
  return /[a-zA-Z]{3,}/.test(description) ? "en" : null;
}

async function fetchText(url, maxBytes, fetchImpl = fetch) {
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "error" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (Number(response.headers.get("content-length")) > maxBytes) throw new Error("response exceeds byte budget");
  if (!response.body) throw new Error("missing response body");
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) throw new Error("response exceeds byte budget");
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  return Buffer.concat(chunks).toString("utf8");
}

export function imageDimensions(bytes) {
  if (bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 8 < bytes.length) {
      if (bytes[offset] !== 0xff) return undefined;
      const marker = bytes[offset + 1];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0xff) { offset += 1; continue; }
      const size = bytes.readUInt16BE(offset + 2);
      if (size < 2) return undefined;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5) };
      }
      offset += 2 + size;
    }
  }
  return undefined;
}

const dimensionCache = new Map();
async function probeDimensions(url, fetchImpl = fetch) {
  if (dimensionCache.has(url)) return dimensionCache.get(url);
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "error", headers: { Range: "bytes=0-65535" },
  });
  if (!response.ok || !response.body) throw new Error(`image HTTP ${response.status}`);
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  let dimensions;
  try {
    while (length < 65_536) {
      const { done, value } = await reader.read();
      if (done) break;
      const bounded = value.subarray(0, 65_536 - length);
      chunks.push(bounded);
      length += bounded.length;
      dimensions = imageDimensions(Buffer.concat(chunks));
      if (dimensions) break;
    }
  } finally { await reader.cancel(); }
  if (!dimensions || !dimensions.width || !dimensions.height) throw new Error("image dimensions unavailable");
  dimensionCache.set(url, dimensions);
  return dimensions;
}

export async function normalizeApple(payload, { appleId, storefront, fetchedAt, dimensions = probeDimensions }) {
  if (payload?.resultCount !== 1 || !Array.isArray(payload.results) || payload.results.length !== 1) throw new Error("lookup has no unique software listing");
  const row = payload.results[0];
  if (String(row.trackId) !== appleId || row.wrapperType !== "software") throw new Error("Apple identity mismatch");
  const title = textValue(row.trackName);
  const developer = textValue(row.sellerName) ?? textValue(row.artistName);
  if (!title || !developer || !EXPECTED_DEVELOPER.test(developer)) throw new Error("Apple title/developer validation failed");
  const url = safeUrl(row.trackViewUrl, "apple-store");
  if (!url || !new URL(url).pathname.endsWith(`/id${appleId}`)) throw new Error("Apple download identity mismatch");
  const screenshots = [];
  for (const [field, device] of [["screenshotUrls", "phone"], ["ipadScreenshotUrls", "ipad"]]) {
    if (row[field] !== undefined && !Array.isArray(row[field])) throw new Error(`invalid ${field}`);
    for (const candidate of row[field] ?? []) {
      const src = safeUrl(candidate, "apple-image");
      if (!src) throw new Error("unsafe Apple screenshot URL");
      screenshots.push({ src, ...await dimensions(src), device });
    }
  }
  const description = textValue(row.description);
  return compact({
    status: "published", source: "apple-lookup", sourceUrl: `https://itunes.apple.com/lookup?id=${appleId}&country=${storefront.country}&lang=${storefront.appleLanguage}`,
    fetchedAt, storefrontLocale: storefront.locale, sourceLocale: detectContentLocale(description),
    title, developer, description, icon: safeUrl(row.artworkUrl512 ?? row.artworkUrl100, "apple-image"), screenshots, url,
    version: textValue(row.version), releaseNotes: textValue(row.releaseNotes),
    releaseDate: dateValue(row.releaseDate), updatedAt: dateValue(row.currentVersionReleaseDate),
    rating: finiteNumber(row.averageUserRating, 0, 5), ratingCount: finiteNumber(row.userRatingCount),
  });
}

function decodeEntities(value) {
  return value.replace(/&#(x[\da-f]+|\d+);/gi, (match, code) => {
    const point = Number.parseInt(code.startsWith("x") ? code.slice(1) : code, code.startsWith("x") ? 16 : 10);
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match;
  }).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}
function softwareApplications(value) {
  if (Array.isArray(value)) return value.flatMap(softwareApplications);
  if (!value || typeof value !== "object") return [];
  return [value["@type"] === "SoftwareApplication" ? value : null, ...softwareApplications(value["@graph"])].filter(Boolean);
}

export async function normalizeGoogle(html, { androidPackage, storefront, fetchedAt, dimensions = probeDimensions }) {
  const records = [];
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { records.push(...softwareApplications(JSON.parse(match[1]))); } catch { /* Non-listing JSON-LD is not trusted. */ }
  }
  const row = records.find((candidate) => {
    const url = safeUrl(candidate.url, "google-store");
    return url && new URL(url).searchParams.get("id") === androidPackage;
  });
  if (!row) throw new Error("public Google SoftwareApplication JSON-LD unavailable");
  const title = textValue(row.name);
  const developer = textValue(row.author?.name);
  if (!title || !developer || !EXPECTED_DEVELOPER.test(developer)) throw new Error("Google title/developer validation failed");
  const shortDescription = textValue(row.description) ? decodeEntities(row.description) : undefined;
  const descriptionHtml = html.match(/<div\b[^>]*\bdata-g-id=["']description["'][^>]*>([\s\S]*?)<\/div>/i)?.[1];
  const description = descriptionHtml ? textValue(decodeEntities(descriptionHtml.replace(/<br\s*\/?\s*>/gi, "\n").replace(/<[^>]*>/g, ""))) : undefined;
  const screenshots = [];
  for (const match of html.matchAll(/<img\b[^>]*\bdata-screenshot-index=["']\d+["'][^>]*>/gi)) {
    const sourceSet = match[0].match(/\bsrcset=["']([^"']+)["']/i)?.[1];
    const declaredSources = sourceSet?.split(",").map((entry) => {
      const [url, density] = entry.trim().split(/\s+/);
      return { url, density: Number.parseFloat(density) || 1 };
    }).filter((entry) => safeUrl(decodeEntities(entry.url), "google-image")).sort((a, b) => b.density - a.density);
    const source = declaredSources?.[0]?.url ?? match[0].match(/\bsrc=["']([^"']+)["']/i)?.[1];
    const src = safeUrl(source ? decodeEntities(source) : undefined, "google-image");
    if (!src) throw new Error("unsafe Google screenshot URL");
    screenshots.push({ src, ...await dimensions(src), device: "phone" });
  }
  const url = `https://play.google.com/store/apps/details?id=${androidPackage}&hl=${storefront.googleLanguage}&gl=${storefront.country.toUpperCase()}`;
  return compact({
    status: "published", source: "google-public", sourceUrl: url, fetchedAt,
    storefrontLocale: storefront.locale, sourceLocale: detectContentLocale(description ?? shortDescription),
    title, developer, description, shortDescription, icon: safeUrl(typeof row.image === "string" ? row.image : row.image?.url, "google-image"),
    screenshots, url,
    rating: finiteNumber(Number(row.aggregateRating?.ratingValue), 0, 5),
    ratingCount: row.aggregateRating?.ratingCount !== undefined ? finiteNumber(Number(row.aggregateRating.ratingCount)) : undefined,
  });
}

export async function synchronize(previous, { fetchImpl = fetch, now = () => new Date().toISOString(), sourceConfig = sources, storefronts = STOREFRONTS, dimensions, timeBudgetMs = 300_000, appleMinIntervalMs = 3_100, onProgress, onCheckpoint } = {}) {
  if (previous?.schemaVersion !== 1 || !previous.listings || typeof previous.listings !== "object" || Array.isArray(previous.listings)) throw new Error("invalid previous snapshot; refusing to overwrite");
  const next = structuredClone(previous);
  const failures = [];
  let updated = 0;
  let lastAppleRequestAt = 0;
  const deadline = Date.now() + timeBudgetMs;
  const boundedFetch = (url, options = {}) => fetchImpl(url, {
    ...options,
    signal: AbortSignal.any([...(options.signal ? [options.signal] : []), AbortSignal.timeout(Math.max(1, deadline - Date.now()))]),
  });
  for (const [appId, config] of Object.entries(sourceConfig)) {
    if (config.status === "coming-soon") continue;
    for (const platform of ["apple", "google"]) {
      const identifier = platform === "apple" ? config.appleId : config.androidPackage;
      if (!identifier) continue;
      for (const storefront of storefronts) {
        try {
          if (Date.now() >= deadline) throw new Error("sync time budget exhausted");
          if (platform === "apple") {
            const waitMs = Math.max(0, lastAppleRequestAt + appleMinIntervalMs - Date.now());
            if (Date.now() + waitMs >= deadline) throw new Error("sync time budget exhausted");
            if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
            lastAppleRequestAt = Date.now();
          }
          const fetchedAt = now();
          const url = platform === "apple" ? `https://itunes.apple.com/lookup?id=${identifier}&country=${storefront.country}&lang=${storefront.appleLanguage}` :
            `https://play.google.com/store/apps/details?id=${identifier}&hl=${storefront.googleLanguage}&gl=${storefront.country.toUpperCase()}`;
          const raw = await fetchText(url, platform === "apple" ? MAX_JSON_BYTES : MAX_HTML_BYTES, boundedFetch);
          const listing = platform === "apple" ? await normalizeApple(JSON.parse(raw), { appleId: identifier, storefront, fetchedAt, dimensions: dimensions ?? ((src) => probeDimensions(src, boundedFetch)) }) :
            await normalizeGoogle(raw, { androidPackage: identifier, storefront, fetchedAt, dimensions: dimensions ?? ((src) => probeDimensions(src, boundedFetch)) });
          next.listings[appId] ??= {};
          next.listings[appId][platform] ??= {};
          next.listings[appId][platform][storefront.locale] = listing;
          updated += 1;
          await onCheckpoint?.({ schemaVersion: 1, listings: next.listings });
          await onProgress?.({ appId, platform, locale: storefront.locale, status: "updated", updated });
        } catch (error) {
          failures.push({ appId, platform, locale: storefront.locale, reason: error instanceof Error ? error.message : "unknown sync failure", retained: Boolean(previous.listings[appId]?.[platform]?.[storefront.locale]) });
          await onProgress?.({ ...failures[failures.length - 1], status: "retained-or-unverified", updated });
        }
      }
    }
  }
  // Stable identity/platform/locale order makes snapshots deterministic for the same input and time.
  const listings = {};
  for (const appId of Object.keys(next.listings).sort()) {
    listings[appId] = {};
    for (const platform of ["apple", "google"]) {
      if (!next.listings[appId][platform]) continue;
      listings[appId][platform] = {};
      for (const locale of STOREFRONTS.map((entry) => entry.locale)) {
        if (next.listings[appId][platform][locale]) listings[appId][platform][locale] = next.listings[appId][platform][locale];
      }
    }
  }
  return { snapshot: { schemaVersion: 1, listings }, failures, updated };
}

export async function writeSnapshotAtomic(path, snapshot) {
  const temporaryPath = `${path}.${process.pid}.tmp`;
  try {
    await writeFile(temporaryPath, `${JSON.stringify(snapshot, null, 2)}\n`, { flag: "wx" });
    await rename(temporaryPath, path);
  } finally {
    await unlink(temporaryPath).catch((error) => { if (error.code !== "ENOENT") throw error; });
  }
}

async function main() {
  if (process.argv.slice(2).some((argument) => argument !== "--check")) throw new Error("usage: node scripts/store-sync.mjs [--check]");
  const previous = JSON.parse(await readFile(SNAPSHOT_PATH, "utf8"));
  if (process.argv.includes("--check")) {
    if (previous.schemaVersion !== 1 || typeof previous.listings !== "object") throw new Error("invalid store snapshot");
    let count = 0;
    for (const [appId, platforms] of Object.entries(previous.listings)) {
      for (const [platform, locales] of Object.entries(platforms)) {
        for (const [locale, row] of Object.entries(locales)) {
          const identifier = platform === "apple" ? sources[appId]?.appleId : sources[appId]?.androidPackage;
          const url = safeUrl(row.url, platform === "apple" ? "apple-store" : "google-store");
          if (!identifier || !url || !dateValue(row.fetchedAt) || !STOREFRONTS.some((entry) => entry.locale === locale) || row.status !== "published") throw new Error(`invalid stored listing ${appId}/${platform}/${locale}`);
          if (platform === "apple" ? !new URL(url).pathname.endsWith(`/id${identifier}`) : new URL(url).searchParams.get("id") !== identifier) throw new Error(`stored identity mismatch ${appId}/${platform}/${locale}`);
          for (const image of row.screenshots) {
            if (!safeUrl(image.src, platform === "apple" ? "apple-image" : "google-image") || !(image.width > 0 && image.height > 0)) throw new Error(`invalid stored screenshot ${appId}/${platform}/${locale}`);
          }
          count += 1;
        }
      }
    }
    console.log(`Store snapshot check passed: ${count} verified public listings. No network requests.`);
    return;
  }
  const result = await synchronize(previous, {
    onCheckpoint: (snapshot) => writeSnapshotAtomic(SNAPSHOT_PATH, snapshot),
    onProgress: (progress) => console.log(JSON.stringify(progress)),
  });
  if (result.updated > 0) await writeSnapshotAtomic(SNAPSHOT_PATH, result.snapshot);
  console.log(JSON.stringify({ updated: result.updated, failures: result.failures }, null, 2));
  if (result.failures.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => { console.error(`Store sync failed: ${error.message}`); process.exitCode = 1; });
}
