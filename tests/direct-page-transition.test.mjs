import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { bootstrapDirectPageTransition, claimDirectPageTransition, createDirectPageTransitionScript, createDirectPageReadyScript, DIRECT_PAGE_UNFOLD_DURATION } from "../app/components/documents/directPageUnfoldRuntime.ts";

function target() {
  const events = new Map();
  return {
    addEventListener(type, fn) { if (!events.has(type)) events.set(type, new Set()); events.get(type).add(fn); },
    removeEventListener(type, fn) { events.get(type)?.delete(fn); },
    emit(type, detail = {}) { for (const fn of [...(events.get(type) ?? [])]) fn({ type, ...detail }); },
    get listeners() { return [...events.values()].reduce((sum, group) => sum + group.size, 0); },
  };
}
function fixture({ hash = "", navigation = "navigate", reduced = false, hidden = false, support = true, failure = false } = {}) {
  const root = { dataset: {}, isConnected: true };
  const media = Object.assign(target(), { matches: reduced });
  const doc = Object.assign(target(), { documentElement: { dataset: {} }, hidden, querySelector: () => root });
  const timers = new Map(), microtasks = [];
  let nextId = 0;
  const host = Object.assign(target(), {
    document: doc, location: { hash }, CSS: { supports: () => support },
    performance: { getEntriesByType: () => [{ type: navigation }] },
    matchMedia: () => { if (failure) throw new Error("fixture media API failure"); return media; },
    visualViewport: Object.assign(target(), { width: 1440, height: 900, offsetLeft: 0, offsetTop: 0, scale: 1 }),
    setTimeout(fn, ms) { timers.set(++nextId, { fn, ms }); return nextId; },
    clearTimeout(id) { timers.delete(id); },
    queueMicrotask(fn) { microtasks.push(fn); },
  });
  return { host, doc, root, media, timers,
    flush() { while (microtasks.length) microtasks.shift()(); },
    assertClean() { assert.equal(timers.size, 0); assert.equal(host.listeners + doc.listeners + host.visualViewport.listeners + media.listeners, 0); },
  };
}
function prepare(f) { bootstrapDirectPageTransition(f.host, DIRECT_PAGE_UNFOLD_DURATION); }
function start(f) { prepare(f); f.host.__sameStudioDirectUnfold.ready?.(f.root); }

test("serialized preflight executes before hydration and completes at the real reveal animation end", () => {
  const f = fixture();
  vm.runInNewContext(createDirectPageTransitionScript(), { window: f.host, Date });
  assert.equal(f.doc.documentElement.dataset.directUnfold, "pending");
  assert.ok(f.doc.listeners > 0, "input cancellation is ready before complete markup or hydration");
  f.doc.currentScript = { parentElement: f.root };
  vm.runInNewContext(createDirectPageReadyScript(), { window: f.host, document: f.doc });
  assert.equal(f.doc.documentElement.dataset.directUnfold, "running");
  assert.ok(f.doc.listeners > 0, "input cancellation is ready without hydration");
  f.doc.emit("animationend", { animationName: "unrelated-animation" });
  assert.equal(f.host.__sameStudioDirectUnfold.status, "running");
  f.doc.emit("animationend", { animationName: "direct-page-unfold" });
  assert.equal(f.doc.documentElement.dataset.directUnfold, "completed");
  assert.equal(f.root.dataset.unfoldPhase, "completed");
  f.assertClean();
});

test("streamed markup starts one shared clock only after the end-of-wrapper readiness gate", () => {
  const f = fixture(); prepare(f);
  const entry = f.host.__sameStudioDirectUnfold;
  entry.startedAt -= 300; // The actual reader is still arriving in HTML chunks.
  const requestedAt = entry.startedAt;
  const pendingTimer = [...f.timers.keys()][0];
  assert.equal(entry.status, "pending");
  claimDirectPageTransition(f.root, f.host);
  assert.equal(f.root.dataset.unfoldPhase, "route-ready");
  entry.ready(f.root);
  assert.equal(entry.status, "running");
  assert.ok(entry.startedAt - requestedAt >= 300);
  assert.equal(f.doc.documentElement.dataset.directUnfold, "running");
  assert.equal(f.root.dataset.unfoldPhase, "unfolding");
  assert.equal(f.timers.has(pendingTimer), false, "the parse watchdog cannot truncate the synchronized animation");
  assert.equal(f.timers.size, 1, "there is one bounded arrival watchdog");
  assert.equal(entry.ready, undefined, "readiness is one-shot");
  f.doc.emit("animationend", { animationName: "direct-page-unfold" });
  f.assertClean();
});

test("missing or late readiness fails open and cannot restart after its deadline", () => {
  const missing = fixture(); prepare(missing);
  [...missing.timers.values()][0].fn();
  assert.equal(missing.host.__sameStudioDirectUnfold.status, "completed");
  assert.equal(missing.host.__sameStudioDirectUnfold.ready, undefined);
  missing.doc.currentScript = { parentElement: missing.root };
  vm.runInNewContext(createDirectPageReadyScript(), { window: missing.host, document: missing.doc });
  assert.equal(missing.doc.documentElement.dataset.directUnfold, "completed");
  missing.assertClean();
  const late = fixture(); prepare(late);
  late.host.__sameStudioDirectUnfold.startedAt -= 1200;
  late.host.__sameStudioDirectUnfold.ready(late.root);
  assert.equal(late.host.__sameStudioDirectUnfold.reason, "readiness-deadline");
  late.assertClean();
});

test("interaction during streamed markup immediately releases the pending reveal", () => {
  const f = fixture(); prepare(f);
  f.doc.emit("keydown");
  assert.equal(f.doc.documentElement.dataset.directUnfold, "completed");
  assert.equal(f.host.__sameStudioDirectUnfold.reason, "interaction");
  assert.equal(f.host.__sameStudioDirectUnfold.ready, undefined);
  f.assertClean();
});

test("a cold first style flush anchors the watchdog to the actual primary CSS start exactly once", () => {
  const f = fixture(); start(f);
  const entry = f.host.__sameStudioDirectUnfold;
  entry.startedAt -= 200; // Readiness occurred before the browser could paint.
  const readyTime = entry.startedAt;
  const readyTimer = [...f.timers.keys()][0];
  for (const name of ["direct-page-window-frame", "direct-page-window-title", "direct-page-unfold-pending"]) f.doc.emit("animationstart", { animationName: name, elapsedTime: 0 });
  assert.equal([...f.timers.keys()][0], readyTimer);
  f.doc.emit("animationstart", { animationName: "direct-page-unfold", elapsedTime: 0 });
  assert.ok(entry.startedAt - readyTime >= 200);
  assert.equal(f.timers.has(readyTimer), false);
  assert.equal(f.timers.size, 1);
  const actualTimer = [...f.timers.keys()][0];
  assert.equal([...f.timers.values()][0].ms, DIRECT_PAGE_UNFOLD_DURATION + 150);
  f.doc.emit("animationstart", { animationName: "direct-page-unfold", elapsedTime: 0 });
  assert.equal([...f.timers.keys()][0], actualTimer, "duplicate starts do not restart the watchdog");
  f.doc.emit("animationend", { animationName: "direct-page-unfold" });
  assert.equal(entry.reason, "animationend");
  f.assertClean();
});

test("a late delivered start uses the actual animation progress instead of granting a second full duration", () => {
  for (const actualProgress of [250, null]) {
    const f = fixture(); start(f);
    f.doc.emit("animationstart", {
      animationName: "direct-page-unfold", elapsedTime: .4,
      target: { getAnimations: () => [{ animationName: "direct-page-unfold", currentTime: actualProgress }] },
    });
    const progressed = actualProgress ?? 400;
    assert.equal([...f.timers.values()][0].ms, DIRECT_PAGE_UNFOLD_DURATION - progressed + 150);
    [...f.timers.values()][0].fn();
    assert.equal(f.host.__sameStudioDirectUnfold.reason, "deadline");
    f.assertClean();
  }
});

test("missing actual animationstart still has a bounded ready-time failure path", () => {
  const f = fixture(); start(f);
  const fallback = [...f.timers.values()][0];
  assert.equal(fallback.ms, DIRECT_PAGE_UNFOLD_DURATION + 150);
  fallback.fn();
  f.doc.emit("animationstart", { animationName: "direct-page-unfold", elapsedTime: 0 });
  assert.equal(f.host.__sameStudioDirectUnfold.status, "completed");
  f.assertClean();
});

test("an absent animation event has a finite fail-open deadline and leaves no listener or timer", () => {
  const f = fixture(); start(f);
  const [{ fn, ms }] = f.timers.values();
  assert.ok(ms >= DIRECT_PAGE_UNFOLD_DURATION && ms <= 1200);
  fn();
  assert.equal(f.host.__sameStudioDirectUnfold.reason, "deadline");
  assert.equal(f.doc.documentElement.dataset.directUnfold, "completed");
  f.assertClean();
});

for (const [name, options, reason] of [
  ["deep anchor", { hash: "#rights" }, "anchor"], ["history entry", { navigation: "back_forward" }, "history"],
  ["reduced motion", { reduced: true }, "reduced-motion"], ["background document", { hidden: true }, "background"],
  ["unsupported clipping", { support: false }, "unsupported"],
]) test(`${name} remains immediately readable without transition listeners`, () => {
  const f = fixture(options); start(f);
  assert.equal(f.host.__sameStudioDirectUnfold.status, "skipped");
  assert.equal(f.host.__sameStudioDirectUnfold.reason, reason);
  assert.equal(f.doc.documentElement.dataset.directUnfold, "skipped");
  f.assertClean();
});

for (const [targetName, event, detail] of [
  ["doc", "pointerdown"], ["doc", "keydown"], ["doc", "wheel"], ["doc", "focusin"],
  ["host", "resize"], ["host", "orientationchange"], ["host", "pagehide"], ["host", "popstate"], ["host", "hashchange"],
  ["host", "error"], ["host", "unhandledrejection"], ["host", "pageshow", { persisted: true }],
  ["doc", "animationcancel", { animationName: "direct-page-unfold" }],
]) test(`${event} immediately settles and never replays on the same document`, () => {
  const f = fixture(); start(f);
  f[targetName].emit(event, detail);
  assert.equal(f.host.__sameStudioDirectUnfold.status, "completed");
  f.assertClean();
  const entry = f.host.__sameStudioDirectUnfold;
  start(f);
  assert.strictEqual(f.host.__sameStudioDirectUnfold, entry);
  f.assertClean();
});

test("visibility and motion preference changes release the page rather than pause a hidden transition", () => {
  for (const event of ["background", "motion", "visual-viewport"]) {
    const f = fixture(); start(f);
    if (event === "background") { f.doc.hidden = true; f.doc.emit("visibilitychange"); }
    if (event === "motion") { f.media.matches = true; f.media.emit("change"); }
    if (event === "visual-viewport") { f.host.visualViewport.height = 700; f.host.visualViewport.emit("resize"); }
    assert.equal(f.host.__sameStudioDirectUnfold.status, "completed");
    f.assertClean();
  }
});

test("WebKit's initial unchanged visual viewport resize does not cancel the actual reveal", () => {
  const f = fixture(); start(f);
  for (let count = 0; count < 3; count += 1) f.host.visualViewport.emit("resize");
  assert.equal(f.host.__sameStudioDirectUnfold.status, "running");
  assert.equal(f.timers.size, 1);
  f.doc.emit("animationend", { animationName: "direct-page-unfold" });
  assert.equal(f.host.__sameStudioDirectUnfold.reason, "animationend");
  f.assertClean();
});

test("an initially unmeasurable visual viewport establishes its first layout before detecting later changes", () => {
  const f = fixture();
  f.host.visualViewport.width = 0; f.host.visualViewport.height = 0;
  start(f);
  f.host.visualViewport.emit("resize");
  f.host.visualViewport.width = 390; f.host.visualViewport.height = 844;
  f.host.visualViewport.emit("resize");
  assert.equal(f.host.__sameStudioDirectUnfold.status, "running");
  f.host.visualViewport.height = 500; f.host.visualViewport.emit("resize");
  assert.equal(f.host.__sameStudioDirectUnfold.reason, "viewport");
  f.assertClean();
});

test("real visual viewport size, offset and pinch scale changes cancel immediately", () => {
  for (const [key, value] of [["width", 390], ["height", 500], ["offsetLeft", 10], ["offsetTop", 12], ["scale", 1.25]]) {
    const f = fixture(); start(f);
    f.host.visualViewport[key] = value; f.host.visualViewport.emit("resize");
    assert.equal(f.host.__sameStudioDirectUnfold.reason, "viewport", key);
    f.assertClean();
  }
});

test("setup failure fails open and an actual refresh creates a separate eligible entry", () => {
  const failed = fixture({ failure: true }); start(failed);
  assert.equal(failed.doc.documentElement.dataset.directUnfold, "completed");
  assert.equal(failed.host.__sameStudioDirectUnfold.reason, "failure");
  failed.assertClean();
  const fresh = fixture({ navigation: "reload" }); start(fresh);
  assert.equal(fresh.host.__sameStudioDirectUnfold.status, "running");
  fresh.host.emit("pagehide"); fresh.assertClean();
});

test("a later setup failure removes already installed input listeners before exposing the page", () => {
  const f = fixture();
  f.host.addEventListener = () => { throw new Error("fixture listener API failure"); };
  start(f);
  assert.equal(f.doc.documentElement.dataset.directUnfold, "completed");
  assert.equal(f.host.__sameStudioDirectUnfold.reason, "failure");
  f.assertClean();
});

test("Strict Mode effect cleanup keeps the same DOM animation, while real remount and removal cancel it", () => {
  const f = fixture(); start(f);
  const cleanup = claimDirectPageTransition(f.root, f.host);
  cleanup(); f.flush();
  assert.equal(f.host.__sameStudioDirectUnfold.status, "running");
  claimDirectPageTransition(f.root, f.host);
  assert.equal(f.root.dataset.unfoldPhase, "unfolding");
  const replacement = { dataset: {}, isConnected: true };
  claimDirectPageTransition(replacement, f.host);
  assert.equal(f.host.__sameStudioDirectUnfold.reason, "remount");
  assert.equal(replacement.dataset.unfoldPhase, "completed");
  f.assertClean();
  const removed = fixture(); start(removed);
  const dispose = claimDirectPageTransition(removed.root, removed.host);
  removed.root.isConnected = false; dispose(); removed.flush();
  assert.equal(removed.host.__sameStudioDirectUnfold.reason, "unmount");
  removed.assertClean();
});
