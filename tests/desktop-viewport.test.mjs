import assert from "node:assert/strict";
import test from "node:test";
import { getDesktopViewportMetrics } from "../app/components/desktop/desktopViewport.ts";

const layout = { width: 390, height: 844 };

function assertFiniteMetrics(metrics) {
  for (const value of Object.values(metrics)) assert.ok(Number.isFinite(value));
  assert.ok(metrics.width > 0 && metrics.height > 0);
  assert.ok(metrics.visualHeight > 0 && metrics.visualHeight <= metrics.height);
  assert.ok(metrics.visualTop >= 0 && metrics.visualTop + metrics.visualHeight <= metrics.height);
}

test("layout viewport fallback remains finite when visualViewport is absent or invalid", () => {
  const expected = { width: 390, height: 844, visualHeight: 844, visualTop: 0 };
  assert.deepEqual(getDesktopViewportMetrics(layout), expected);
  assert.deepEqual(getDesktopViewportMetrics(layout, null), expected);
  assert.deepEqual(getDesktopViewportMetrics(layout, { height: 400, offsetTop: 10, scale: 0 }), expected);
  assert.deepEqual(getDesktopViewportMetrics(layout, { height: 400, offsetTop: 10, scale: Number.NaN }), expected);
  assert.deepEqual(getDesktopViewportMetrics(layout, { height: 400, offsetTop: 10, scale: Number.POSITIVE_INFINITY }), expected);

  const fallback = getDesktopViewportMetrics({ width: 0, height: Number.NaN });
  assert.deepEqual(fallback, { width: 1440, height: 900, visualHeight: 900, visualTop: 0 });
  assertFiniteMetrics(fallback);
});

test("scale-one visual viewport reports keyboard height and restores the full area afterward", () => {
  const full = getDesktopViewportMetrics(layout, { height: 844, offsetTop: 0, scale: 1 });
  const keyboard = getDesktopViewportMetrics(layout, { height: 500, offsetTop: 344, scale: 1 }, full);
  assert.deepEqual(keyboard, { width: 390, height: 844, visualHeight: 500, visualTop: 344 });
  assertFiniteMetrics(keyboard);

  const restored = getDesktopViewportMetrics(layout, { height: 844, offsetTop: 0, scale: 1 }, keyboard);
  assert.deepEqual(restored, full);
  assertFiniteMetrics(restored);
});

test("pinch zoom ignores visual viewport dimensions but keeps current layout dimensions", () => {
  const previous = getDesktopViewportMetrics(layout, { height: 520, offsetTop: 300, scale: 1 });
  const zoomed = getDesktopViewportMetrics(layout, { height: 280, offsetTop: 250, scale: 1.25 }, previous);
  assert.deepEqual(zoomed, previous);
  assertFiniteMetrics(zoomed);

  const scaleNearOne = getDesktopViewportMetrics(layout, { height: 480, offsetTop: 364, scale: 1.005 }, previous);
  assert.deepEqual(scaleNearOne, { width: 390, height: 844, visualHeight: 480, visualTop: 364 });
});

test("visual viewport offsets clamp to the visible interval and orientation changes use new layout size", () => {
  const negativeTop = getDesktopViewportMetrics(layout, { height: 500, offsetTop: -24, scale: 1 });
  assert.equal(negativeTop.visualTop, 0);
  const excessiveTop = getDesktopViewportMetrics(layout, { height: 500, offsetTop: 900, scale: 1 });
  assert.equal(excessiveTop.visualTop, 344);

  const landscape = getDesktopViewportMetrics({ width: 844, height: 390 }, { height: 300, offsetTop: 90, scale: 1 });
  assert.deepEqual(landscape, { width: 844, height: 390, visualHeight: 300, visualTop: 90 });
  assertFiniteMetrics(landscape);
});
