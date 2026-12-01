import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  INTRO_ARTWORK_SIZE, INTRO_TEXTURE_REGION, INTRO_VIEWPORT_GUARD, INTRO_WALLPAPER_REGION,
  getIntroDisplayProjection, getIntroGeometry, getIntroTextureProjection, getIntroWallpaperProjection, getIntroWordmarkProjection,
  interpolateIntroCamera, isIntroDisplayCoveringViewport, rebaseIntroCamera,
} from "../app/components/cinematic-intro/introGeometry.ts";
import { getIntroDiagnosticTime } from "../app/components/cinematic-intro/introDiagnostics.ts";

const viewports = [
  [320, 568], [360, 800], [375, 812], [390, 844], [430, 932],
  [844, 390], [360, 840], [720, 900], [600, 960], [768, 1024],
  [1024, 1366], [1024, 768], [1280, 720], [1366, 768], [1440, 900],
  [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160],
];
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≈ ${expected}`);
const closeCamera = (actual, expected) => {
  close(actual.translateX, expected.translateX);
  close(actual.translateY, expected.translateY);
  close(actual.scale, expected.scale);
};

function projectedDisplay(geometry) {
  return getIntroDisplayProjection(geometry, geometry);
}

function insideClockwisePolygon(point, polygon) {
  return polygon.every((a, index) => {
    const b = polygon[(index + 1) % polygon.length];
    return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) >= -1e-7;
  });
}

for (const [width, height] of viewports) {
  test(`${width}×${height}: contain preserves the full product artwork`, () => {
    const geometry = getIntroGeometry(width, height);
    close(geometry.fit, Math.min(width / 1672, height / 941));
    close(geometry.artworkWidth / geometry.artworkHeight, INTRO_ARTWORK_SIZE.width / INTRO_ARTWORK_SIZE.height);
    assert.ok(geometry.left >= -1e-8 && geometry.top >= -1e-8);
    assert.ok(geometry.left + geometry.artworkWidth <= width + 1e-8);
    assert.ok(geometry.top + geometry.artworkHeight <= height + 1e-8);
    assert.equal(geometry.scale, 1);
    assert.equal(geometry.translateX, 0);
    assert.equal(geometry.translateY, 0);
  });

  test(`${width}×${height}: safe crop covers the viewport with a centered one-pixel guard`, () => {
    const geometry = getIntroGeometry(width, height, 1);
    const crop = getIntroWallpaperProjection(geometry, geometry);
    close(geometry.targetScale, Math.max(
      (width + 2 * INTRO_VIEWPORT_GUARD) / geometry.wallpaper.width,
      (height + 2 * INTRO_VIEWPORT_GUARD) / geometry.wallpaper.height,
    ));
    close(crop.width / crop.height, INTRO_WALLPAPER_REGION.width / INTRO_WALLPAPER_REGION.height);
    close(crop.left + crop.width / 2, width / 2);
    close(crop.top + crop.height / 2, height / 2);
    assert.ok(crop.left <= -INTRO_VIEWPORT_GUARD + 1e-8);
    assert.ok(crop.top <= -INTRO_VIEWPORT_GUARD + 1e-8);
    assert.ok(crop.left + crop.width >= width + INTRO_VIEWPORT_GUARD - 1e-8);
    assert.ok(crop.top + crop.height >= height + INTRO_VIEWPORT_GUARD - 1e-8);
    assert.ok(
      Math.abs(crop.width - (width + 2 * INTRO_VIEWPORT_GUARD)) < 1e-8
        || Math.abs(crop.height - (height + 2 * INTRO_VIEWPORT_GUARD)) < 1e-8,
      "the limiting cover axis keeps exactly one CSS pixel on both sides",
    );
    assert.equal(isIntroDisplayCoveringViewport(geometry, geometry, width, height), true);
    const polygon = projectedDisplay(geometry);
    for (const point of [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]) {
      assert.ok(insideClockwisePolygon(point, polygon), `viewport corner ${JSON.stringify(point)} escapes display`);
    }
    assert.equal(isIntroDisplayCoveringViewport(getIntroGeometry(width, height), getIntroGeometry(width, height), width, height), false);
  });
}

test("safe source crop and viewport guard match the shared screen region", () => {
  assert.deepEqual(INTRO_WALLPAPER_REGION, { left: 447, top: 170, width: 776, height: 398 });
  assert.deepEqual(INTRO_TEXTURE_REGION, { left: 425, top: 166, width: 820, height: 406 });
  assert.equal(INTRO_VIEWPORT_GUARD, 1);
  const svg = readFileSync(new URL("../public/assets/cinematic-intro/lavender-display.svg", import.meta.url), "utf8");
  const root = svg.match(/<svg\b[^>]*>/)?.[0];
  assert.ok(root, "shared SVG has a root element");
  assert.match(root, /\bviewBox="-20 -2 820 406"/);
  assert.match(root, /\bwidth="776"/);
  assert.match(root, /\bheight="398"/);
  assert.match(svg, /<view\b[^>]*id="safe"[^>]*viewBox="2 2 776 398"/);
});

test("projected display polygon and safe crop stay inside the shared native texture plane", () => {
  const tolerance = 1e-7;
  for (const [width, height] of viewports) {
    for (const progress of [0, 0.5, 1]) {
      const geometry = getIntroGeometry(width, height, progress);
      const texture = getIntroTextureProjection(geometry, geometry);
      const safe = getIntroWallpaperProjection(geometry, geometry);
      const polygon = getIntroDisplayProjection(geometry, geometry);
      close(texture.width / texture.height, INTRO_TEXTURE_REGION.width / INTRO_TEXTURE_REGION.height);
      for (const point of polygon) {
        assert.ok(point.x >= texture.left - tolerance && point.x <= texture.left + texture.width + tolerance);
        assert.ok(point.y >= texture.top - tolerance && point.y <= texture.top + texture.height + tolerance);
      }
      assert.ok(safe.left >= texture.left - tolerance);
      assert.ok(safe.top >= texture.top - tolerance);
      assert.ok(safe.left + safe.width <= texture.left + texture.width + tolerance);
      assert.ok(safe.top + safe.height <= texture.top + texture.height + tolerance);
    }
  }
});

test("wordmark stays at the camera center and uses camera scale without a second type scale", () => {
  for (const [width, height] of viewports) {
    for (const progress of [0, 0.45, 1]) {
      const geometry = getIntroGeometry(width, height, progress);
      const wordmark = getIntroWordmarkProjection(geometry, geometry);
      const nativeFontSize = Math.max(12, 38 * geometry.fit);
      close(wordmark.centerX, geometry.displayCenterX + geometry.translateX);
      close(wordmark.centerY, geometry.displayCenterY + geometry.translateY);
      close(wordmark.fontSize, nativeFontSize * geometry.scale);
      close(wordmark.fontSize / nativeFontSize, geometry.scale);
    }
  }
});

test("wordmark font projection can remain continuous when its contain scale changes", () => {
  const previous = getIntroGeometry(390, 844, 0.65);
  const next = getIntroGeometry(1440, 900, 0.65);
  const oldBaseFont = Math.max(12, 38 * previous.fit);
  const newBaseFont = oldBaseFont * next.fit / previous.fit;
  const rebased = rebaseIntroCamera(previous, next, previous);
  const before = getIntroWordmarkProjection(previous, previous, oldBaseFont);
  const after = getIntroWordmarkProjection(next, rebased, newBaseFont);
  close(before.fontSize, after.fontSize);
});

test("development diagnostic poses clamp to the timeline and invalid requests are ignored", () => {
  assert.equal(getIntroDiagnosticTime("?introAt=4500", false, 6900), null);
  assert.equal(getIntroDiagnosticTime("?introAt=4500", true, 6900), 4500);
  assert.equal(getIntroDiagnosticTime("?introAt=-1", true, 6900), 0);
  assert.equal(getIntroDiagnosticTime("?introAt=9000", true, 6900), 6900);
  for (const search of ["", "?introAt=", "?introAt=%20%20", "?introAt=NaN", "?introAt=Infinity", "?introAt=12x"]) {
    assert.equal(getIntroDiagnosticTime(search, true, 6900), null, search);
  }
});

test("resize can recompute the current zoom without resetting progress or reading stale layout", () => {
  for (const progress of [0.12, 0.45, 0.8]) {
    for (const [width, height] of viewports) {
      const geometry = getIntroGeometry(width, height, progress);
      close(geometry.scale, 1 + (geometry.targetScale - 1) * progress);
      close(geometry.translateX, geometry.targetTranslateX * progress);
      close(geometry.translateY, geometry.targetTranslateY * progress);
      assert.deepEqual(geometry, getIntroGeometry(width, height, progress));
    }
  }
});

test("a resized camera can retarget from its current transform without a first-frame discontinuity", () => {
  const previous = getIntroGeometry(390, 844, 0.45);
  const resized = getIntroGeometry(844, 390, 1);
  const from = rebaseIntroCamera(previous, resized);
  const target = { translateX: resized.translateX, translateY: resized.translateY, scale: resized.scale };
  const oldPolygon = projectedDisplay(previous);
  const rebasedPolygon = projectedDisplay({ ...resized, ...from });
  oldPolygon.forEach((point, index) => {
    close(rebasedPolygon[index].x, point.x);
    close(rebasedPolygon[index].y, point.y);
  });
  closeCamera(interpolateIntroCamera(from, target, 0), from);
  closeCamera(interpolateIntroCamera(from, target, 1), target);
  closeCamera(interpolateIntroCamera(from, target, -1), from);
  closeCamera(interpolateIntroCamera(from, target, 2), target);
});
