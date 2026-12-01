import assert from "node:assert/strict";
import test from "node:test";
import {
  INTRO_ARTWORK_SIZE, INTRO_DISPLAY_REGION, getIntroGeometry, getIntroWallpaperProjection,
  interpolateIntroCamera, isIntroDisplayCoveringViewport, rebaseIntroCamera,
} from "../app/components/cinematic-intro/introGeometry.ts";

const viewports = [
  [320, 568], [360, 800], [390, 844], [430, 932], [768, 1024],
  [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1080],
];
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} ≈ ${expected}`);
const closeCamera = (actual, expected) => {
  close(actual.translateX, expected.translateX);
  close(actual.translateY, expected.translateY);
  close(actual.scale, expected.scale);
};

function projectedDisplay(geometry) {
  return INTRO_DISPLAY_REGION.corners.map(({ x, y }) => ({
    x: geometry.displayCenterX + geometry.translateX + (x * geometry.artworkWidth - geometry.originX) * geometry.scale,
    y: geometry.displayCenterY + geometry.translateY + (y * geometry.artworkHeight - geometry.originY) * geometry.scale,
  }));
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

  test(`${width}×${height}: every final viewport corner is inside the display polygon`, () => {
    const geometry = getIntroGeometry(width, height, 1);
    const wallpaper = getIntroWallpaperProjection(geometry, geometry);
    const coverScale = Math.max(width / 780, height / 402) * 1.02;
    close(wallpaper.left, (width - 780 * coverScale) / 2);
    close(wallpaper.top, (height - 402 * coverScale) / 2);
    close(wallpaper.width, 780 * coverScale);
    close(wallpaper.height, 402 * coverScale);
    assert.equal(isIntroDisplayCoveringViewport(geometry, geometry, width, height), true);
    const polygon = projectedDisplay(geometry);
    for (const point of [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]) {
      assert.ok(insideClockwisePolygon(point, polygon), `viewport corner ${JSON.stringify(point)} escapes display`);
    }
    assert.equal(isIntroDisplayCoveringViewport(getIntroGeometry(width, height), getIntroGeometry(width, height), width, height), false);
  });
}

test("wallpaper projection keeps the 780×402 crop centered through each viewport retarget", () => {
  for (const [width, height] of viewports) {
    const geometry = getIntroGeometry(width, height, 1);
    const projection = getIntroWallpaperProjection(geometry, geometry);
    close(projection.left + projection.width / 2, width / 2);
    close(projection.top + projection.height / 2, height / 2);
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
