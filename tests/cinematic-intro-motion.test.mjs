import assert from "node:assert/strict";
import test from "node:test";
import {
  INTRO_TIMELINE,
  INTRO_WORDMARK,
  getIntroMotion,
  getIntroWordmarkOpacity,
  introSmootherstep,
  interpolateLogIntroCamera,
} from "../app/components/cinematic-intro/introMotion.ts";

const close = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≈ ${expected}`);

test("cinematic timeline keeps typing, camera, handoff, arrival, and completion ordered", () => {
  assert.ok(INTRO_TIMELINE.establishEnd < INTRO_TIMELINE.typingEnd);
  assert.ok(INTRO_TIMELINE.typingEnd < INTRO_TIMELINE.cameraStart);
  assert.ok(INTRO_TIMELINE.cameraStart < INTRO_TIMELINE.handoffStart);
  assert.ok(INTRO_TIMELINE.handoffStart < INTRO_TIMELINE.desktopReady);
  assert.ok(INTRO_TIMELINE.desktopReady < INTRO_TIMELINE.complete);
  assert.ok(INTRO_TIMELINE.handoffStart < INTRO_TIMELINE.cameraEnd);
  assert.ok(INTRO_TIMELINE.cameraEnd < INTRO_TIMELINE.desktopReady);

  const samples = [0, 800, 940, 2340, 3199, 3200, 5599, 5600, 6099, 6100, 6899, 6900, 7200]
    .map(time => getIntroMotion(time));
  const stageOrder = ["scene-ready", "typing", "brand-hold", "zooming", "wallpaper-handoff", "desktop-arrival", "completed"];
  let lastStage = 0;
  for (const { stage } of samples) {
    const currentStage = stageOrder.indexOf(stage);
    assert.ok(currentStage >= lastStage, `${stage} follows the previous stage`);
    lastStage = currentStage;
  }
});

test("typing reveals all eleven characters, including the space, then holds for 860 ms", () => {
  assert.equal(INTRO_WORDMARK, "SAME STUDIO");
  assert.equal(INTRO_WORDMARK.length, 11);
  assert.equal(getIntroMotion(799).characters, 0);
  assert.equal(getIntroMotion(800).characters, 0);
  assert.equal(getIntroMotion(939).characters, 0);
  assert.equal(getIntroMotion(940).characters, 1);
  for (let count = 1; count <= INTRO_WORDMARK.length; count += 1) {
    assert.equal(getIntroMotion(800 + count * 140).characters, count);
  }

  assert.equal(getIntroMotion(2340).stage, "brand-hold");
  assert.equal(getIntroMotion(2340).characters, INTRO_WORDMARK.length);
  assert.equal(getIntroMotion(3199).stage, "brand-hold");
  assert.equal(getIntroMotion(3200).stage, "zooming");
  assert.equal(3200 - 2340, 860);
});

test("motion outputs progress monotonically and switch at their exact timeline boundaries", () => {
  const cameraSamples = [3200, 3850, 4500, 5150, 5800, 6100, 6900].map(time => getIntroMotion(time));
  close(cameraSamples[0].cameraProgress, 0);
  close(cameraSamples[2].cameraProgress, 0.5);
  close(cameraSamples[4].cameraProgress, 1);
  assert.ok(cameraSamples.every(({ cameraProgress }) => cameraProgress >= 0 && cameraProgress <= 1));
  for (let index = 1; index < cameraSamples.length; index += 1) {
    assert.ok(cameraSamples[index].cameraProgress >= cameraSamples[index - 1].cameraProgress);
  }

  const handoffSamples = [5600, 5725, 5850, 5975, 6100].map(time => getIntroMotion(time).handoffProgress);
  close(handoffSamples[0], 0);
  close(handoffSamples.at(-1), 1);
  for (let index = 1; index < handoffSamples.length; index += 1) {
    assert.ok(handoffSamples[index] >= handoffSamples[index - 1]);
  }
  assert.equal(getIntroMotion(6099).desktopReady, false);
  assert.equal(getIntroMotion(6100).desktopReady, true);
  assert.equal(getIntroMotion(6899).complete, false);
  assert.equal(getIntroMotion(6900).complete, true);
});

test("scene and wordmark timeline fades advance without reversing", () => {
  const sceneSamples = Array.from({ length: 66 }, (_, index) => getIntroMotion(index * 10).sceneOpacity);
  close(sceneSamples[0], 0);
  close(getIntroMotion(650).sceneOpacity, 1);
  for (let index = 1; index < sceneSamples.length; index += 1) {
    assert.ok(sceneSamples[index] >= sceneSamples[index - 1]);
  }

  close(getIntroMotion(5300).wordmarkOpacity, 1);
  close(getIntroMotion(5525).wordmarkOpacity, 0.5);
  close(getIntroMotion(5750).wordmarkOpacity, 0);
});

test("smootherstep has near-zero endpoint velocity and acceleration", () => {
  const h = 0.001;
  close(introSmootherstep(0), 0);
  close(introSmootherstep(1), 1);
  let previous = 0;
  for (let index = 1; index <= 100; index += 1) {
    const value = introSmootherstep(index / 100);
    assert.ok(value > previous);
    previous = value;
  }

  const startVelocity = (introSmootherstep(h) - introSmootherstep(0)) / h;
  const endVelocity = (introSmootherstep(1) - introSmootherstep(1 - h)) / h;
  const startAcceleration = (introSmootherstep(2 * h) - 2 * introSmootherstep(h) + introSmootherstep(0)) / (h * h);
  const endAcceleration = (introSmootherstep(1) - 2 * introSmootherstep(1 - h) + introSmootherstep(1 - 2 * h)) / (h * h);
  assert.ok(Math.abs(startVelocity) < 0.001);
  assert.ok(Math.abs(endVelocity) < 0.001);
  assert.ok(Math.abs(startAcceleration) < 0.1);
  assert.ok(Math.abs(endAcceleration) < 0.1);

  const leftVelocity = (introSmootherstep(0.5) - introSmootherstep(0.5 - h)) / h;
  const rightVelocity = (introSmootherstep(0.5 + h) - introSmootherstep(0.5)) / h;
  assert.ok(Math.abs(leftVelocity - rightVelocity) < 0.01);
});

test("log camera interpolation moves monotonically through a ninefold zoom without overshoot", () => {
  const from = { translateX: -240, translateY: 80, scale: 1 };
  const to = { translateX: 360, translateY: -460, scale: 9 };
  assert.deepEqual(interpolateLogIntroCamera(from, to, 0), from);
  assert.deepEqual(interpolateLogIntroCamera(from, to, 1), to);
  close(interpolateLogIntroCamera(from, to, 0.5).scale, 3);

  let previous = from;
  for (let index = 1; index <= 1000; index += 1) {
    const camera = interpolateLogIntroCamera(from, to, index / 1000);
    assert.ok(camera.scale >= previous.scale && camera.scale <= 9);
    assert.ok(camera.translateX >= from.translateX && camera.translateX <= to.translateX);
    assert.ok(camera.translateY <= from.translateY && camera.translateY >= to.translateY);
    previous = camera;
  }
  assert.deepEqual(interpolateLogIntroCamera(from, to, -1), from);
  assert.deepEqual(interpolateLogIntroCamera(from, to, 2), to);
});

test("wordmark remains opacity-only, fades by projected width, and respects the timeline ceiling", () => {
  const opacityAt = ratio => getIntroWordmarkOpacity(ratio * 1000, 1000);
  assert.equal(typeof opacityAt(0.5), "number");
  close(opacityAt(0.64), 1);
  close(opacityAt(0.65), 1);
  close(opacityAt(0.735), 0.5);
  close(opacityAt(0.82), 0);
  close(opacityAt(1), 0);

  let previous = 1;
  for (let index = 60; index <= 90; index += 1) {
    const opacity = opacityAt(index / 100);
    assert.ok(opacity <= previous);
    previous = opacity;
  }
  close(getIntroWordmarkOpacity(300, 1000, 0.35), 0.35);
  close(getIntroWordmarkOpacity(735, 1000, 0.35), 0.35);
});

test("reduced motion reveals the desktop and completes on its shorter timeline", () => {
  const beforeReady = getIntroMotion(239, true);
  assert.equal(beforeReady.stage, "scene-ready");
  assert.equal(beforeReady.characters, INTRO_WORDMARK.length);
  assert.equal(beforeReady.cameraProgress, 0);
  assert.equal(beforeReady.desktopReady, false);

  const ready = getIntroMotion(240, true);
  assert.equal(ready.stage, "desktop-arrival");
  assert.equal(ready.desktopReady, true);
  close(ready.handoffProgress, 1);
  assert.equal(getIntroMotion(419, true).complete, false);
  assert.equal(getIntroMotion(420, true).stage, "completed");
  assert.equal(getIntroMotion(420, true).complete, true);
});
