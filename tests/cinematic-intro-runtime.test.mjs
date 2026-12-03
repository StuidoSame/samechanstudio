import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setImmediate as flushPromises } from "node:timers/promises";
import test from "node:test";
import ts from "typescript";
import * as geometry from "../app/components/cinematic-intro/introGeometry.ts";
import * as diagnostics from "../app/components/cinematic-intro/introDiagnostics.ts";
import * as motion from "../app/components/cinematic-intro/introMotion.ts";
import { getDesktopViewportMetrics } from "../app/components/desktop/desktopViewport.ts";
import * as introFont from "../app/typography/introFont.ts";
import { persistBrowserLocale, resolveRequestLocale, restoreBrowserLocale } from "../app/i18n/locale.ts";
import { LOCALE_STORAGE_KEY, SUPPORTED_LOCALES } from "../app/i18n/types.ts";
import { applyFontLocale } from "../app/typography/fontLocale.ts";
import { installFontDiagnostics } from "../app/typography/fontDiagnostics.ts";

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

async function mountIntro({ decode = "resolve", font = "resolve", onComplete, search = "?intro=full", reducedMotion = false, width = 1440, height = 900 } = {}) {
  let now = 0, nextId = 0, stage, characters;
  const frames = new Map(), timers = new Map(), assetResolvers = [];
  const fontRequests = [], fontResolvers = [];
  let wordMeasurements = 0;
  const ready = [], complete = [], skip = [], events = [];
  const style = () => ({ setProperty(name, value) { this[name] = value; } });
  const scene = { style: style() }, display = { style: style() }, wallpaper = { style: style() };
  const displayClip = { style: style() };
  const wordmark = { style: style(), get offsetWidth() { wordMeasurements += 1; return 244; } };
  const media = Object.assign(eventTarget(), { matches: reducedMotion });
  const visual = Object.assign(eventTarget(), { height, offsetTop: 0, scale: 1 });
  const document = Object.assign(eventTarget(), { hidden: false, documentElement: { dataset: {} } });
  if (font !== "unsupported") document.fonts = {
    load(description, sample) {
      fontRequests.push({ description, sample });
      if (font === "throw") throw new Error("fixture font API failure");
      if (font === "reject") return Promise.reject(new Error("fixture font load failure"));
      if (font === "pending") return new Promise(resolve => fontResolvers.push(resolve));
      return Promise.resolve(font === "empty" ? [] : [{}]);
    },
  };
  const window = Object.assign(eventTarget(), {
    innerWidth: width, innerHeight: height, visualViewport: visual, location: { search },
    matchMedia: () => media,
    requestAnimationFrame(callback) { frames.set(++nextId, callback); return nextId; },
    cancelAnimationFrame(id) { frames.delete(id); },
    setTimeout(callback, delay) { timers.set(++nextId, { callback, at: now + delay }); return nextId; },
    clearTimeout(id) { timers.delete(id); },
    dispatchEvent(event) { events.push(event); return true; },
  });
  const introElement = {
    style: style(), dataset: {}, setAttribute(name, value) { this[name] = value; },
    get clientWidth() { return window.innerWidth; },
    get clientHeight() { return visual.scale === 1 ? Math.min(window.innerHeight, visual.height) : window.innerHeight; },
  };
  const context = {
    ...geometry, ...motion, ...diagnostics, ...introFont, getDesktopViewportMetrics, window, document, URLSearchParams,
    process: { env: { NODE_ENV: "development" } },
    Image: class {
      decode() {
        if (decode === "reject") return Promise.reject(new Error("fixture decode failure"));
        if (decode === "pending") return new Promise(resolve => assetResolvers.push(resolve));
        return Promise.resolve();
      }
    },
    CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } },
    sceneRef: { current: scene }, displayClipRef: { current: displayClip }, displayRef: { current: display }, wallpaperRef: { current: wallpaper },
    wordmarkRef: { current: wordmark }, introRef: { current: introElement },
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
    window, document, media, visual, introElement, scene, displayClip, display, wallpaper, wordmark, ready, complete, skip, events, frames, timers, cleanup, advanceTo,
    get now() { return now; }, get stage() { return stage; }, get characters() { return characters; },
    fontRequests, get wordMeasurements() { return wordMeasurements; },
    setHidden(hidden) { document.hidden = hidden; document.emit("visibilitychange"); },
    setVisualViewport(values, event = "resize") { Object.assign(visual, values); visual.emit(event); },
    async resolveAssets() { assetResolvers.forEach(resolve => resolve()); await flushPromises(); },
    async resolveFont() { fontResolvers.forEach(resolve => resolve([{}])); await flushPromises(); },
    camera() {
      const [translateX, translateY, scale] = scene.style.transform.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
      return { translateX, translateY, scale };
    },
    assertClean() {
      cleanup();
      assert.equal(frames.size, 0, "no pending frame after unmount");
      assert.equal(timers.size, 0, "no pending deadline after unmount");
      assert.equal(window.listenerCount + document.listenerCount + media.listenerCount + visual.listenerCount, 0, "all listeners removed");
    },
  };
}

function assertWordmarkMatchesProjection(intro, width, height) {
  const camera = intro.camera();
  const fontSize = Number.parseFloat(intro.wordmark.style.fontSize);
  const baseFontSize = fontSize / camera.scale;
  const expected = geometry.getIntroWordmarkProjection(
    geometry.getIntroGeometry(width, height), camera, baseFontSize,
  );
  assert.ok(Math.abs(Number.parseFloat(intro.wordmark.style.left) - expected.centerX) < 1e-6);
  assert.ok(Math.abs(Number.parseFloat(intro.wordmark.style.top) - expected.centerY) < 1e-6);
  assert.ok(Math.abs(fontSize - expected.fontSize) < 1e-6);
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

test("zoom paints the screen texture at its projected size without moving its layout box", async () => {
  const intro = await mountIntro();
  try {
    const layout = geometry.getIntroGeometry(1440, 900);
    const backgroundSizes = [];
    for (const time of [100, 4300, 5300, 6000]) {
      intro.advanceTo(time);
      const projection = geometry.getIntroTextureProjection(layout, intro.camera());
      const { backgroundPosition, backgroundSize, left, top, width, height } = intro.display.style;
      assert.equal(backgroundPosition, `${projection.left}px ${projection.top}px`);
      assert.equal(backgroundSize, `${projection.width}px ${projection.height}px`);
      assert.deepEqual([left, top, width, height], [undefined, undefined, undefined, undefined]);
      backgroundSizes.push(backgroundSize);
    }
    assert.ok(new Set(backgroundSizes).size > 1, "camera zoom changes painted size");
  } finally { intro.assertClean(); }
});

test("resize during approach preserves the first projected frame and reaches the new desktop", async () => {
  const intro = await mountIntro();
  try {
    intro.advanceTo(4300);
    const before = geometry.getIntroWallpaperProjection(geometry.getIntroGeometry(1440, 900), intro.camera());
    const beforeFontSize = Number.parseFloat(intro.wordmark.style.fontSize);
    assertWordmarkMatchesProjection(intro, 1440, 900);
    intro.window.innerWidth = 390;
    intro.window.innerHeight = 844;
    intro.window.emit("resize");
    const after = geometry.getIntroWallpaperProjection(geometry.getIntroGeometry(390, 844), intro.camera());
    const afterFontSize = Number.parseFloat(intro.wordmark.style.fontSize);
    for (const field of ["left", "top", "width", "height"]) {
      assert.ok(Math.abs(before[field] - after[field]) < 1e-6, field + " remains continuous");
    }
    assert.ok(Math.abs(beforeFontSize - afterFontSize) < 1e-6, "projected wordmark size remains continuous");
    assertWordmarkMatchesProjection(intro, 390, 844);
    intro.advanceTo(8000);
    assert.equal(intro.complete.length, 1);
    assert.equal(intro.skip.length, 0);
    assert.equal(intro.wallpaper.style.opacity, "1");
  } finally { intro.assertClean(); }
});

test("scale-one visual viewport resize and pan preserve the camera while pinch events are ignored", async () => {
  const intro = await mountIntro();
  try {
    intro.advanceTo(4300);
    const before = geometry.getIntroWallpaperProjection(geometry.getIntroGeometry(1440, 900), intro.camera());
    intro.setVisualViewport({ height: 500, offsetTop: 260, scale: 1 }, "resize");
    assert.equal(intro.introElement.style.top, "260px");
    assert.equal(intro.introElement.style.height, "500px");
    const keyboard = geometry.getIntroWallpaperProjection(geometry.getIntroGeometry(1440, 500), intro.camera());
    for (const field of ["left", "top", "width", "height"]) {
      assert.ok(Math.abs(before[field] - keyboard[field]) < 1e-6, `${field} survives keyboard resize`);
    }
    assertWordmarkMatchesProjection(intro, 1440, 500);

    intro.setVisualViewport({ height: 500, offsetTop: 320, scale: 1 }, "scroll");
    assert.equal(intro.introElement.style.top, "320px");
    const panned = geometry.getIntroWallpaperProjection(geometry.getIntroGeometry(1440, 500), intro.camera());
    for (const field of ["left", "top", "width", "height"]) {
      assert.ok(Math.abs(keyboard[field] - panned[field]) < 1e-6, `${field} survives visual pan`);
    }

    const beforePinch = { transform: intro.scene.style.transform, clip: intro.displayClip.style.clipPath };
    intro.setVisualViewport({ height: 300, offsetTop: 200, scale: 1.2 }, "resize");
    intro.setVisualViewport({ height: 300, offsetTop: 200, scale: 1.2 }, "scroll");
    assert.equal(intro.introElement.style.top, "320px");
    assert.equal(intro.introElement.style.height, "500px");
    assert.equal(intro.scene.style.transform, beforePinch.transform);
    assert.equal(intro.displayClip.style.clipPath, beforePinch.clip);

    intro.setVisualViewport({ height: 900, offsetTop: 0, scale: 1 }, "resize");
    const restored = geometry.getIntroWallpaperProjection(geometry.getIntroGeometry(1440, 900), intro.camera());
    for (const field of ["left", "top", "width", "height"]) {
      assert.ok(Math.abs(panned[field] - restored[field]) < 1e-6, `${field} survives viewport restore`);
    }
    intro.advanceTo(8000);
    assert.equal(intro.complete.length, 1);
    assert.equal(intro.skip.length, 0);
  } finally { intro.assertClean(); }
});

test("development diagnostic pose renders once without advancing or invoking production callbacks", async () => {
  const intro = await mountIntro({ search: "?introAt=4500" });
  try {
    assert.equal(intro.frames.size, 0);
    assert.equal(intro.introElement.dataset.elapsedMs, "4500.0");
    assert.equal(intro.introElement.dataset.renderMode, "frozen-pose");
    const frozenTransform = intro.scene.style.transform;
    intro.advanceTo(9000);
    intro.setHidden(true);
    intro.setHidden(false);
    assert.equal(intro.frames.size, 0);
    assert.equal(intro.scene.style.transform, frozenTransform);
    assert.equal(intro.ready.length, 0);
    assert.equal(intro.complete.length, 0);
    assert.equal(intro.skip.length, 0);
    assert.equal(intro.events.filter(event => event.type === "same-studio:intro-complete").length, 0);
  } finally { intro.assertClean(); }
});

test("reduced motion uses its short timeline and still cleans every scheduled resource", async () => {
  const intro = await mountIntro({ search: "", reducedMotion: true });
  try {
    intro.advanceTo(700);
    assert.equal(intro.ready.length, 1);
    assert.equal(intro.complete.length, 1);
    assert.ok(intro.ready[0] >= motion.INTRO_TIMELINE.reducedDesktopReady);
    assert.ok(intro.complete[0] < motion.INTRO_TIMELINE.reducedComplete + 40);
    assert.deepEqual(intro.camera(), { translateX: 0, translateY: 0, scale: 1 });
    const completion = intro.events.find(event => event.type === "same-studio:intro-complete");
    assert.equal(completion.detail.reducedMotion, true);
    assert.equal(intro.frames.size, 0);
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

test("typing and width measurement wait for the actual English brand font and decoded images", async () => {
  const intro = await mountIntro({ font: "pending" });
  try {
    intro.advanceTo(1200);
    assert.equal(intro.frames.size, 0);
    assert.equal(intro.wordMeasurements, 0);
    assert.equal(intro.characters, undefined);
    assert.deepEqual(intro.fontRequests, [{ description: '700 38px "Nunito"', sample: "SAME STUDIO" }]);
    await intro.resolveFont();
    assert.ok(intro.wordMeasurements > 0);
    assert.equal(intro.introElement.dataset.fontState, "loaded");
    assert.equal(intro.wordmark.style.fontWeight, "700");
    assert.equal(intro.wordmark.style.fontFamily, '"Nunito", system-ui, sans-serif');
    intro.advanceTo(2300);
    assert.ok(intro.characters > 0, "typing starts on its own clock after readiness");
  } finally { intro.assertClean(); }
});

test("a font timeout uses a stable fallback and a late load cannot change running text", async () => {
  const intro = await mountIntro({ font: "pending" });
  try {
    intro.advanceTo(2050);
    await flushPromises();
    assert.equal(intro.introElement.dataset.fontState, "fallback");
    assert.equal(intro.wordmark.style.fontFamily, "system-ui, sans-serif");
    assert.equal(intro.timers.size, 0);
    const measured = intro.wordMeasurements;
    await intro.resolveFont();
    assert.equal(intro.wordmark.style.fontFamily, "system-ui, sans-serif");
    assert.equal(intro.wordMeasurements, measured, "no late remeasurement or font jump");
    intro.advanceTo(9300);
    assert.equal(intro.complete.length, 1);
  } finally { intro.assertClean(); }
});

test("unavailable, rejected, undeclared or broken font loading falls back without skipping the intro", async () => {
  for (const font of ["unsupported", "reject", "empty", "throw"]) {
    const intro = await mountIntro({ font });
    try {
      assert.equal(intro.introElement.dataset.fontState, "fallback", font);
      intro.advanceTo(7400);
      assert.equal(intro.complete.length, 1, font);
      assert.equal(intro.skip.length, 0, font);
    } finally { intro.assertClean(); }
  }
});

test("unmount cancels a pending font deadline and late readiness cannot restart playback", async () => {
  const intro = await mountIntro({ font: "pending" });
  intro.assertClean();
  await intro.resolveFont();
  assert.equal(intro.frames.size, 0);
  assert.equal(intro.wordMeasurements, 0);
  assert.equal(intro.ready.length + intro.complete.length + intro.skip.length, 0);
});

test("request and browser preferences agree on supported languages and Chinese variants", () => {
  const cases = [
    [["ko-KR"], "ko"], [["en-US"], "en"], [["fr-FR", "ja-JP"], "ja"],
    [["zh"], "zh-CN"], [["zh-SG"], "zh-CN"], [["zh-Hans-TW"], "zh-CN"],
    [["zh_Hant_CN"], "zh-TW"], [["zh-HK"], "zh-TW"], [["zh-MO"], "zh-TW"],
    [["zh-TW-u-nu-hanidec"], "zh-TW"], [["fr-Hans", "en"], "en"], [["fr-FR"], "ko"],
  ];
  for (const [languages, expected] of cases) {
    const browser = { localStorage: { getItem: () => "invalid" }, navigator: { languages } };
    assert.equal(resolveRequestLocale("invalid", languages.join(",")), expected, languages.join(","));
    const locale = restoreBrowserLocale(browser, { cookie: "" }, "ko");
    const root = { lang: "", dataset: {} };
    applyFontLocale(root, locale);
    assert.equal(root.lang, expected, languages.join(","));
    assert.equal(root.dataset.fontLocale, expected, languages.join(","));
  }
});

test("request locale validates exact saved values and honors weighted language order", () => {
  for (const locale of SUPPORTED_LOCALES) assert.equal(resolveRequestLocale(locale, "fr"), locale);
  assert.equal(resolveRequestLocale("zh-tw", "ko;q=0, en;q=0.4, ja;q=0.9, fr"), "ja");
  assert.equal(resolveRequestLocale(null, "ja;q=0.8, en;q=0.8"), "ja");
  assert.equal(resolveRequestLocale(null, "ja;q=1.5, en;q=bad, *;q=0.6, zh-Hant;q=0.500"), "zh-TW");
  assert.equal(resolveRequestLocale(null, "fr, en;q=0, ja;q=0"), "ko");
  assert.equal(resolveRequestLocale(null, null), "ko");
});

test("existing local storage wins and mirrors to a path-wide locale cookie", () => {
  const browser = {
    localStorage: { getItem(key) { assert.equal(key, LOCALE_STORAGE_KEY); return "zh-TW"; } },
    location: { protocol: "https:" },
    navigator: { languages: ["ja-JP"] },
  };
  const document = { cookie: `unrelated=value; ${LOCALE_STORAGE_KEY}=en` };
  assert.equal(restoreBrowserLocale(browser, document, "en"), "zh-TW");
  assert.equal(document.cookie, `${LOCALE_STORAGE_KEY}=zh-TW; Path=/; Max-Age=31536000; SameSite=Lax; Secure`);
  assert.equal(resolveRequestLocale("zh-TW", "ja-JP"), "zh-TW");
});

test("locale choice survives either storage API failing and falls back when both are blocked", () => {
  const blocked = () => { throw new Error("storage unavailable"); };
  const browser = {
    localStorage: { getItem: blocked, setItem: blocked },
    location: { protocol: "http:" },
    navigator: { language: "ja-JP" },
  };
  const document = { cookie: "" };
  persistBrowserLocale(browser, document, "en");
  assert.equal(document.cookie, `${LOCALE_STORAGE_KEY}=en; Path=/; Max-Age=31536000; SameSite=Lax`);
  assert.equal(restoreBrowserLocale(browser, document, "ko"), "en");

  const blockedDocument = Object.defineProperty({}, "cookie", { get: blocked, set: blocked });
  persistBrowserLocale(browser, blockedDocument, "en");
  assert.equal(restoreBrowserLocale(browser, blockedDocument, "ko"), "ja");

  const storage = new Map();
  const browserWithoutCookies = { ...browser, localStorage: { getItem: storage.get.bind(storage), setItem: storage.set.bind(storage) } };
  persistBrowserLocale(browserWithoutCookies, blockedDocument, "zh-CN");
  assert.equal(restoreBrowserLocale(browserWithoutCookies, blockedDocument, "ja"), "zh-CN");
});

test("development font diagnostics report existing faces and transfers and release all observers", async () => {
  const face = { family: "Nunito", weight: "400 700", status: "loaded" };
  const fonts = Object.assign(new Set([face]), eventTarget(), { status: "loaded", ready: Promise.resolve() });
  const resources = [{ name: "http://localhost/fonts/rounded/nunito/latin-ba344451eab2.woff2", transferSize: 39428, encodedBodySize: 39128, decodedBodySize: 39128 },
    { name: "http://localhost/assets/scene.webp" }];
  const window = Object.assign(eventTarget(), {
    location: { href: "http://localhost/" }, performance: { getEntriesByType: () => resources },
  });
  const document = { documentElement: { lang: "ja", dataset: { fontLocale: "ja" } }, fonts };
  const cleanup = installFontDiagnostics(window, document);
  await flushPromises();
  const report = JSON.parse(document.documentElement.dataset.typography);
  assert.equal(report.locale, "ja");
  assert.deepEqual(report.faces, [face]);
  assert.deepEqual(report.resources, [{ pathname: "/fonts/rounded/nunito/latin-ba344451eab2.woff2", transferSize: 39428, encodedBodySize: 39128, decodedBodySize: 39128 }]);
  face.status = "error";
  fonts.emit("loadingerror");
  assert.equal(JSON.parse(document.documentElement.dataset.typography).faces[0].status, "error");
  cleanup();
  assert.equal(fonts.listenerCount + window.listenerCount, 0);
  const previous = document.documentElement.dataset.typography;
  face.status = "loaded";
  fonts.emit("loadingdone");
  window.emit("resize");
  assert.equal(document.documentElement.dataset.typography, previous);
});
