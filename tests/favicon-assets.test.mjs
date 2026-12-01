import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import test from "node:test";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import ts from "typescript";
import {
  APPROVED_MASTER_SHA256,
  APPLE_TOUCH_ICON_SIZE,
  DEFAULT_MASTER_PATH,
  FAVICON_SIZES,
  cleanDetachedLowAlphaComponents,
  generateFaviconAssets,
  validatePngCompressedIco,
} from "../scripts/generate-favicon-assets.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const publicRoot = join(root, "public");
const versionedDir = join(publicRoot, "assets", "favicon", "orbit-v1");
const reportPath = join(root, "assets", "branding", "same-studio-orbit-v1-report.json");

function hash(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function setPixel(rgba, width, x, y, color) {
  rgba.set(color, (y * width + x) * 4);
}

function getStaticFaviconLinks() {
  const filename = join(root, "app", "lib", "seo.ts");
  const source = ts.createSourceFile(filename, readFileSync(filename, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const declaration = source.statements
    .filter(ts.isVariableStatement)
    .flatMap(statement => statement.declarationList.declarations)
    .find(item => ts.isIdentifier(item.name) && item.name.text === "FAVICON_LINKS");
  assert.ok(declaration?.initializer, "seo.ts exports a static FAVICON_LINKS array");
  const array = ts.isAsExpression(declaration.initializer) ? declaration.initializer.expression : declaration.initializer;
  assert.ok(ts.isArrayLiteralExpression(array), "FAVICON_LINKS is an array literal");
  return array.elements.map(element => {
    assert.ok(ts.isObjectLiteralExpression(element), "each favicon link is a static object");
    const href = element.properties.find(property => ts.isPropertyAssignment(property)
      && ts.isIdentifier(property.name)
      && property.name.text === "href");
    assert.ok(href && ts.isPropertyAssignment(href) && ts.isStringLiteral(href.initializer), "each favicon href is literal");
    return href.initializer.text;
  });
}

test("approved master is stored byte-for-byte outside the public asset tree", async () => {
  const bytes = await readFile(DEFAULT_MASTER_PATH);
  const metadata = await sharp(bytes).metadata();
  assert.equal(hash(bytes), APPROVED_MASTER_SHA256);
  assert.deepEqual([metadata.width, metadata.height, metadata.format, metadata.channels, metadata.hasAlpha], [1284, 1225, "png", 4, true]);
  assert.equal(DEFAULT_MASTER_PATH.includes(`${join("public", "assets")}`), false);
  assert.equal(await stat(DEFAULT_MASTER_PATH).then(file => file.size), 912891);
});

test("cleanup removes only detached alpha-1/2 components beyond the preserved soft-edge margin", () => {
  const width = 40;
  const height = 40;
  const input = Buffer.alloc(width * height * 4);
  setPixel(input, width, 10, 10, [120, 80, 220, 255]);
  setPixel(input, width, 18, 10, [0, 0, 255, 2]);
  setPixel(input, width, 19, 12, [255, 0, 255, 1]);
  setPixel(input, width, 19, 13, [255, 0, 255, 2]);
  setPixel(input, width, 0, 0, [90, 40, 180, 3]);

  const result = cleanDetachedLowAlphaComponents(input, width, height);
  const offset = (x, y) => (y * width + x) * 4;
  assert.equal(result.rgba[offset(18, 10) + 3], 2, "alpha-2 fringe at the inclusive 8px boundary is preserved");
  assert.deepEqual([...result.rgba.subarray(offset(19, 12), offset(19, 12) + 4)], [0, 0, 0, 0]);
  assert.deepEqual([...result.rgba.subarray(offset(19, 13), offset(19, 13) + 4)], [0, 0, 0, 0]);
  assert.deepEqual([...result.rgba.subarray(offset(10, 10), offset(10, 10) + 4)], [120, 80, 220, 255]);
  assert.deepEqual([...result.rgba.subarray(offset(0, 0), offset(0, 0) + 4)], [90, 40, 180, 3]);
  assert.deepEqual(result.report, {
    removedComponents: 1,
    removedPixels: 2,
    maximumRemovedAlpha: 2,
    minimumRemovedChebyshevDistance: 9,
    retainedLowAlphaComponents: 1,
    preservedAlphaAtOrAboveCoreThreshold: true,
  });
});

test("the generated icon set has exact dimensions, transparent canvases, and preserved crop ratio", async () => {
  const report = JSON.parse(await readFile(reportPath, "utf8"));
  assert.equal(report.master.sha256, APPROVED_MASTER_SHA256);
  assert.deepEqual(report.cleanup.retainedMainCoresAtAlpha16, 2);
  assert.equal(report.cleanup.maximumRemovedAlpha, 2);
  assert.ok(report.cleanup.removedComponents > 0);
  assert.ok(report.cleanup.removedPixels > 0);
  assert.ok(report.cleanup.minimumDiscardedOutsideCropDistance > 8);
  assert.ok(report.cleanup.maximumDiscardedOutsideCropAlpha <= 2);
  assert.equal(report.cleanup.preservedAlphaAtOrAboveCoreThreshold, true);

  const crop = report.crop.sourceBounds;
  const sourceRatio = crop.width / crop.height;
  const sizes = [...FAVICON_SIZES, APPLE_TOUCH_ICON_SIZE];
  for (const size of sizes) {
    const filename = size === APPLE_TOUCH_ICON_SIZE ? "apple-touch-icon.png" : `favicon-${size}x${size}.png`;
    const png = await readFile(join(versionedDir, filename));
    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels], [size, size, 4], filename);
    let transparentPixels = 0;
    let left = size;
    let top = size;
    let right = -1;
    let bottom = -1;
    for (let index = 0; index < size * size; index++) {
      const alpha = data[index * 4 + 3];
      if (alpha === 0) transparentPixels++;
      if (alpha < 16) continue;
      const x = index % size;
      const y = Math.floor(index / size);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
    assert.ok(transparentPixels > 0, `${filename} retains transparent canvas pixels`);
    assert.ok(left >= 0 && top >= 0 && right < size && bottom < size, `${filename} keeps artwork within bounds`);
    assert.ok(right - left + 1 <= size - report.outputs.find(output => output.width === size)?.transparentPadding * 2 + 1);
    assert.ok(bottom - top + 1 <= size - report.outputs.find(output => output.width === size)?.transparentPadding * 2 + 1);
    if (size >= 32) {
      const measuredRatio = (right - left + 1) / (bottom - top + 1);
      assert.ok(Math.abs(measuredRatio - sourceRatio) < 0.09, `${filename} keeps the source crop ratio`);
    }
  }
});

test("PNG-compressed ICO has three decodable 32-bit frames and matches the root fallback", async () => {
  const versionedIco = await readFile(join(versionedDir, "favicon.ico"));
  const fallbackIco = await readFile(join(publicRoot, "favicon.ico"));
  assert.deepEqual(fallbackIco, versionedIco);
  const frames = await validatePngCompressedIco(versionedIco);
  assert.deepEqual(frames.map(frame => [frame.width, frame.height]), [[16, 16], [32, 32], [48, 48]]);
  assert.equal(hash(versionedIco), hash(fallbackIco));
});

test("all static favicon links and manifest icon files resolve to generated assets", async () => {
  const hrefs = getStaticFaviconLinks();
  assert.deepEqual(hrefs, [
    "/assets/favicon/orbit-v1/favicon.ico",
    "/assets/favicon/orbit-v1/favicon-16x16.png",
    "/assets/favicon/orbit-v1/favicon-32x32.png",
    "/assets/favicon/orbit-v1/favicon-48x48.png",
    "/assets/favicon/orbit-v1/favicon-96x96.png",
    "/assets/favicon/orbit-v1/apple-touch-icon.png",
    "/site.webmanifest?v=orbit-v1",
  ]);
  for (const href of hrefs) {
    const pathname = new URL(href, "https://same.test").pathname;
    assert.ok((await stat(join(publicRoot, pathname.slice(1)))).isFile(), `${href} resolves to a public file`);
  }

  const manifest = JSON.parse(await readFile(join(publicRoot, "site.webmanifest"), "utf8"));
  assert.deepEqual(manifest.icons.map(icon => [icon.src, icon.sizes, icon.purpose]), [
    ["/assets/favicon/orbit-v1/favicon-192x192.png", "192x192", "any"],
    ["/assets/favicon/orbit-v1/favicon-512x512.png", "512x512", "any"],
  ]);
  for (const icon of manifest.icons) {
    assert.ok((await stat(join(publicRoot, new URL(icon.src, "https://same.test").pathname.slice(1)))).isFile(), icon.src);
  }
});

test("independent generation runs produce byte-identical derivatives and report", async () => {
  const directory = await mkdtemp(join(tmpdir(), "same-studio-favicon-"));
  try {
    const left = join(directory, "first");
    const right = join(directory, "second");
    const leftReport = await generateFaviconAssets({
      sourcePath: DEFAULT_MASTER_PATH,
      outputDir: left,
      masterPath: DEFAULT_MASTER_PATH,
      fallbackPath: null,
      reportPath: join(directory, "first-report.json"),
      reviewDir: null,
    });
    const rightReport = await generateFaviconAssets({
      sourcePath: DEFAULT_MASTER_PATH,
      outputDir: right,
      masterPath: DEFAULT_MASTER_PATH,
      fallbackPath: null,
      reportPath: join(directory, "second-report.json"),
      reviewDir: null,
    });
    const names = [
      ...FAVICON_SIZES.map(size => `favicon-${size}x${size}.png`),
      "apple-touch-icon.png",
      "favicon.ico",
    ];
    for (const name of names) assert.deepEqual(await readFile(join(left, name)), await readFile(join(right, name)), name);
    assert.deepEqual(leftReport, rightReport);
    assert.equal(await readFile(join(directory, "first-report.json"), "utf8"), await readFile(join(directory, "second-report.json"), "utf8"));
  } finally {
    const cleanupTarget = resolve(directory);
    assert.equal(dirname(cleanupTarget), resolve(tmpdir()), "cleanup stays inside the explicit temporary parent");
    assert.ok(basename(cleanupTarget).startsWith("same-studio-favicon-"), "cleanup targets only this test's temporary directory");
    await rm(cleanupTarget, { recursive: true, force: true });
  }
});
