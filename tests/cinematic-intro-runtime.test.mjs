import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setImmediate as flushPromises } from "node:timers/promises";
import test from "node:test";
import ts from "typescript";
import * as geometry from "../app/components/cinematic-intro/introGeometry.ts";
import * as motion from "../app/components/cinematic-intro/introMotion.ts";

// Execute the production lifecycle, rather than a second implementation of its
// clock. The AST selection tolerates formatting changes and ignores JSX/hooks.
const filename = new URL("../app/components/cinematic-intro/CinematicIntro.tsx", import.meta.url);
const source = ts.createSourceFile(filename.pathname, readFileSync(filename, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const effects = [];
function findEffect(node) {
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "useEffect" && node.arguments.length === 2
    && ts.isArrayLiteralExpression(node.arguments[1]) && node.arguments[1].elements.length === 0) {
    effects.push(node.arguments[0]);
  }
  ts.forEachChild(node, findEffect);
}
findEffect(source);
assert.equal(effects.length, 1, "select the production mount/unmount effect");
assert.ok(ts.isArrowFunction(effects[0]) && ts.isBlock(effects[0].body));
const body = effects[0].body.getText(source).slice(1, -1);
const script = ts.transpileModule(body, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;

function eventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(callback);
    },
    removeEventListener(type, callback) { listeners.get(type)?.delete(callback); },
    emit(type, event = {}) {
      for (const callback of [...(listeners.get(type) ?? [])]) callback({ type, ...event });
    },
    get listenerCount() { return [...listeners.values()].reduce((count, set) => count + set.size, 0); },
  };
}

async function mountIntro({ decode = "resolve", onComplete } = {}) {
  let now = 0, nextId = 0, stage, characters;
  const frames = new Map(), timers = new Map(), assetResolvers = [];
  const ready = [], complete = [], skip = [], events = [];
  const style = () => ({ setProperty(name, value) { this[name] = value; } });
  const scene = { style: style() }, display = { style: style() }, wallpaper = { style: style() };
  const wordmark = { style: style(), offsetWidth: 244 };
  const media = Object.assign(eventTarget(), { matches: false });
  const document = Object.assign(eventTarget(), { hidden: false, documentElement: { dataset: {} } });
  const window = Object.assign(eventTarget(), {
    innerWidth: 1440, innerHeight: 900, location: { search: "?intro=full" },
    matchMedia: () => media,
    requestAnimationFrame(callback) { frames.set(++nextId, callback); return nextId; },
    cancelAnimationFrame(id) { frames.delete(id); },
    setTimeout(callback, delay) { timers.set(++nextId, { callback, at: now + delay }); return nextId; },
    clearTimeout(id) { timers.delete(id); },
    dispatchEvent(event) { events.push(event); return true; },
  });
  const context = {
    ...geometry, ...motion, window, document, URLSearchParams, process: { env: { NODE_ENV: "development" } },
    Image: class {
      decode() {
        if (decode === "reject") return Promise.reject(new Error("fixture decode failure"));
        if (decode === "pending") return new Promise(resolve => assetResolvers.push(resolve));
        return Promise.resolve();
      }
    },
    CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } },
    sceneRef: { current: scene }, displayRef: { current: display }, wallpaperRef: { current: wallpaper },
    wordmarkRef: { current: wordmark }, introRef: { current: { setAttribute() {} } },
    callbacks: { current: {
      onSkip: () => skip.push(now), onDesktopReady: () => ready.push(now),
      onComplete: () => { complete.push(now); onComplete?.(window); },
    } },
    setStage: value => { stage = value; }, setCharacters: value => { characters = value; },
  };
  const cleanup = new Function(...Object.keys(context), script)(...Object.values(context));
  await flushPromises();
  const advanceTo = target => {
    while (now < target) {
      now = Math.min(target, now + 1000 / 60);
      for (const [id, timer] of [...timers]) {
        if (timer.at <= now && timers.delete(id)) timer.callback();
      }
      const scheduled = [...frames.values()];
      frames.clear();
      for (const callback of scheduled) callback(now);
    }
  };
  return {
    window, document, media, scene, wallpaper, ready, complete, skip, events, frames, timers, cleanup, advanceTo,
    get now() { return now; }, get stage() { return stage; }, get characters() { return characters; },
    setHidden(hidden) { document.hidden = hidden; document.emit("visibilitychange"); },
    async resolveAssets() { assetResolvers.forEach(resolve => resolve()); await flushPromises(); },
    camera() {
      const [translateX, translateY, scale] = scene.style.transform.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
      return { translateX, translateY, scale };
    },
    assertClean() {
      cleanup();
      assert.equal(frames.size, 0, "no pending frame after unmount");
      assert.equal(timers.size, 0, "no pending deadline after unmount");
      assert.equal(window.listenerCount + document.listenerCount + media.listenerCount, 0, "all listeners removed");
    },
  };
}

test("production effect reveals the desktop and completes once, then cleans up", async () => {
  const intro = await mountIntro();
  try {
    intro.advanceTo(8000);
    assert.equal(intro.ready.length, 1);
    assert.equal(intro.complete.length, 1);
    assert.equal(intro.skip.length, 0);
    assert.ok(intro.ready[0] >= 6100 && intro.ready[0] < 6150);
    assert.ok(intro.complete[0] >= 6900 && intro.complete[0] < 6950);
    assert.equal(intro.stage, "completed");
    assert.equal(intro.characters, motion.INTRO_WORDMARK.length);
    assert.equal(intro.events.filter(event => event.type === "same-studio:intro-complete").length, 1);
    assert.equal(intro.frames.size, 0);
  } finally { intro.assertClean(); }
});

test("resize during approach preserves the first projected frame and reaches the new desktop", async () => {
  const intro = await mountIntro();
  try {
    intro.advanceTo(4300);
    const before = geometry.getIntroWallpaperProjection(geometry.getIntroGeometry(1440, 900), intro.camera());
    intro.window.innerWidth = 390;
    intro.window.innerHeight = 844;
    intro.window.emit("resize");
    const after = geometry.getIntroWallpaperProjection(geometry.getIntroGeometry(390, 844), intro.camera());
    for (const field of ["left", "top", "width", "height"]) {
      assert.ok(Math.abs(before[field] - after[field]) < 1e-6, field + " remains continuous");
    }
    intro.advanceTo(8000);
    assert.equal(intro.complete.length, 1);
    assert.equal(intro.skip.length, 0);
    assert.equal(intro.wallpaper.style.opacity, "1");
  } finally { intro.assertClean(); }
});

test("five hidden seconds freeze production visible time and are excluded from cadence metrics", async () => {
  const intro = await mountIntro();
  try {
    intro.advanceTo(1600);
    const characters = intro.characters, transform = intro.scene.style.transform;
    intro.setHidden(true);
    assert.equal(intro.frames.size, 0);
    intro.advanceTo(6600);
    assert.equal(intro.characters, characters);
    assert.equal(intro.scene.style.transform, transform);
    assert.equal(intro.complete.length, 0);
    intro.setHidden(false);
    intro.advanceTo(12300);
    assert.equal(intro.ready.length, 1);
    assert.equal(intro.complete.length, 1);
    assert.ok(intro.complete[0] >= 11900, "hidden wall time does not finish the visible movie");
    const measurement = JSON.parse(intro.document.documentElement.dataset.cinematicMeasurement);
    assert.ok(measurement.durationMs >= 6900 && measurement.durationMs < 6960);
    assert.ok(measurement.maxIntervalMs < 17, "hidden gap is absent from sampled rAF intervals");
    assert.equal(measurement.over33ms, 0);
  } finally { intro.assertClean(); }
});

test("decode rejection and an unresolved image both release through a finite skip", async () => {
  for (const decode of ["reject", "pending"]) {
    const intro = await mountIntro({ decode });
    try {
      intro.advanceTo(6500);
      assert.equal(intro.skip.length, 1, decode);
      assert.ok(intro.skip[0] <= 6020, "six-second loading deadline is finite");
      assert.equal(intro.ready.length + intro.complete.length, 0);
      assert.equal(intro.frames.size, 0);
      await intro.resolveAssets();
      assert.equal(intro.frames.size, 0, "a late decode cannot restart an aborted intro");
    } finally { intro.assertClean(); }
  }
});

test("Escape and page exit cancel a running intro without later completion", async () => {
  for (const interruption of ["Escape", "pagehide"]) {
    const intro = await mountIntro();
    try {
      intro.advanceTo(3900);
      if (interruption === "Escape") intro.window.emit("keydown", { key: "Escape" });
      else intro.window.emit("pagehide");
      assert.equal(intro.frames.size, 0);
      intro.advanceTo(9000);
      assert.equal(intro.complete.length, 0);
      assert.equal(intro.skip.length, interruption === "Escape" ? 1 : 0);
    } finally { intro.assertClean(); }
  }
});

test("a completion callback that reenters resize and throws cannot complete twice", async () => {
  const intro = await mountIntro({ onComplete(window) {
    window.emit("resize");
    throw new Error("fixture consumer callback failure");
  } });
  try {
    intro.advanceTo(9000);
    assert.equal(intro.ready.length, 1);
    assert.equal(intro.complete.length, 1);
    assert.equal(intro.events.filter(event => event.type === "same-studio:intro-complete").length, 1);
    assert.equal(intro.skip.length, 1, "a throwing consumer releases input through the fallback");
    assert.equal(intro.frames.size, 0);
  } finally { intro.assertClean(); }
});
