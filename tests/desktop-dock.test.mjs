import assert from "node:assert/strict";
import test from "node:test";
import { dockScaleAtDistance } from "../app/components/desktop/dockMagnification.ts";

const close = (actual, expected, tolerance = 1e-10) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≈ ${expected}`);

test("dock magnification peaks at the pointer and follows the cosine-squared curve", () => {
  close(dockScaleAtDistance(0, 200, 2), 2);
  close(dockScaleAtDistance(50, 200, 2), 1.8535533905932737);
  close(dockScaleAtDistance(100, 200, 2), 1.5);
  close(dockScaleAtDistance(150, 200, 2), 1.1464466094067263);
  close(dockScaleAtDistance(200, 200, 2), 1);
});

test("distance influence is symmetric, monotonic, and zero outside its radius", () => {
  for (const distance of [0, 20, 45, 90, 135, 180]) {
    close(dockScaleAtDistance(distance), dockScaleAtDistance(-distance));
  }
  const samples = [0, 18, 45, 90, 135, 180, 240].map(distance => dockScaleAtDistance(distance));
  for (let index = 1; index < samples.length; index += 1) {
    assert.ok(samples[index] <= samples[index - 1]);
  }
  close(dockScaleAtDistance(180), 1);
  close(dockScaleAtDistance(500), 1);
});

test("invalid distance or radius stays at the unscaled baseline", () => {
  for (const args of [
    [Number.NaN], [Number.POSITIVE_INFINITY], [25, 0], [25, Number.NaN], [25, -10], [25, 180, Number.NaN],
  ]) {
    assert.equal(dockScaleAtDistance(...args), 1);
  }
  assert.equal(dockScaleAtDistance(0, 180, 0.8), 1);
});
