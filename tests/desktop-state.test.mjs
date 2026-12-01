import assert from "node:assert/strict";
import test from "node:test";
import {
  DESKTOP_WINDOW_IDS, createDesktopState, desktopReducer, getActiveWindowId,
} from "../app/components/desktop/desktopState.ts";

function assertContained(bounds, workspace) {
  for (const value of Object.values(bounds)) assert.ok(Number.isFinite(value));
  assert.ok(bounds.x >= 0 && bounds.y >= 0);
  assert.ok(bounds.width >= Math.min(280, workspace.width));
  assert.ok(bounds.height >= Math.min(180, workspace.height));
  assert.ok(bounds.x + bounds.width <= workspace.width + 1e-8);
  assert.ok(bounds.y + bounds.height <= workspace.height + 1e-8);
}

function assertInvariants(state) {
  assert.deepEqual([...state.zOrder].sort(), [...DESKTOP_WINDOW_IDS].sort());
  assert.deepEqual(Object.keys(state.windows).sort(), [...DESKTOP_WINDOW_IDS].sort());
  for (const window of Object.values(state.windows)) {
    assertContained(window.bounds, state.workspace);
    if (window.previousBounds) assertContained(window.previousBounds, state.workspace);
    if (window.maximized) assert.deepEqual(window.bounds, { x: 0, y: 0, ...state.workspace });
    assert.ok(window.open || !window.minimized);
  }
}

function freezeDeep(value) {
  Object.freeze(value);
  for (const child of Object.values(value)) if (child && typeof child === "object") freezeDeep(child);
  return value;
}

test("the six fixed windows start open with About in front and dock space reserved", () => {
  const state = createDesktopState(1672, 941);
  assert.deepEqual(state.workspace, { width: 1672, height: 758 });
  assert.equal(getActiveWindowId(state), "about");
  for (const window of Object.values(state.windows)) {
    assert.equal(window.open, true);
    assert.equal(window.minimized, false);
    assert.equal(window.maximized, false);
  }
  assert.deepEqual(state.windows.mapary.bounds, { x: 110, y: 96, width: 468, height: 310 });
  assert.deepEqual(state.windows.about.bounds, { x: 498, y: 360, width: 666, height: 378 });
  assertInvariants(state);
});

test("focus reorders a bounded list without mutating state or duplicating IDs", () => {
  const original = freezeDeep(createDesktopState(1648, 928));
  let state = desktopReducer(original, { type: "focus", id: "mapary" });
  assert.equal(getActiveWindowId(original), "about");
  assert.equal(getActiveWindowId(state), "mapary");
  assert.equal(state.windows, original.windows);
  assert.equal(desktopReducer(state, { type: "focus", id: "mapary" }), state);
  for (let index = 0; index < 500; index += 1) {
    const id = DESKTOP_WINDOW_IDS[index % DESKTOP_WINDOW_IDS.length];
    state = desktopReducer(state, { type: "focus", id });
    assert.equal(getActiveWindowId(state), id);
    assertInvariants(state);
  }
});

test("first measured viewport establishes reference layout exactly once after hydration", () => {
  const placeholder = createDesktopState(1440, 900);
  let state = desktopReducer(placeholder, { type: "initialize", width: 1672, height: 941 });
  assert.deepEqual(state.windows.about.bounds, { x: 498, y: 360, width: 666, height: 378 });
  state = desktopReducer(state, { type: "move", id: "about", x: 100, y: 120 });
  assert.equal(desktopReducer(state, { type: "initialize", width: 1672, height: 941 }), state);
  assert.equal(desktopReducer(state, { type: "initialize", width: 390, height: 844 }), state);
  state = desktopReducer(state, { type: "viewport", width: 1920, height: 1080 });
  assert.equal(state.windows.about.bounds.x, 100);
  assert.equal(state.windows.about.bounds.y, 120);
  assertInvariants(state);
});

test("close, minimize and reopen preserve geometry and select the next visible window", () => {
  let state = createDesktopState(1648, 928);
  state = desktopReducer(state, { type: "move", id: "about", x: 60, y: 70 });
  const bounds = state.windows.about.bounds;
  state = desktopReducer(state, { type: "minimize", id: "about" });
  assert.equal(getActiveWindowId(state), "contact");
  assert.equal(desktopReducer(state, { type: "minimize", id: "about" }), state);
  assert.equal(desktopReducer(state, { type: "focus", id: "about" }), state);
  state = desktopReducer(state, { type: "open", id: "about" });
  assert.equal(getActiveWindowId(state), "about");
  assert.equal(state.windows.about.bounds, bounds);
  state = desktopReducer(state, { type: "close", id: "about" });
  assert.equal(desktopReducer(state, { type: "close", id: "about" }), state);
  assert.equal(state.windows.about.minimized, false);
  state = desktopReducer(state, { type: "open", id: "about" });
  assert.equal(state.windows.about.bounds, bounds);
  for (const id of DESKTOP_WINDOW_IDS) state = desktopReducer(state, { type: "close", id });
  assert.equal(getActiveWindowId(state), null);
  assertInvariants(state);
});

test("maximize saves user bounds; minimize and reopen retain the maximized state", () => {
  let state = createDesktopState(1648, 928);
  state = desktopReducer(state, { type: "resize", id: "mapary", width: 600, height: 360 });
  state = desktopReducer(state, { type: "move", id: "mapary", x: 100, y: 90 });
  const restored = { ...state.windows.mapary.bounds };
  state = desktopReducer(state, { type: "toggle-maximize", id: "mapary" });
  assert.deepEqual(state.windows.mapary.previousBounds, restored);
  assert.equal(desktopReducer(state, { type: "move", id: "mapary", x: 500, y: 500 }), state);
  assert.equal(desktopReducer(state, { type: "resize", id: "mapary", width: 300, height: 200 }), state);
  state = desktopReducer(state, { type: "minimize", id: "mapary" });
  state = desktopReducer(state, { type: "open", id: "mapary" });
  assert.equal(state.windows.mapary.maximized, true);
  assertInvariants(state);
  state = desktopReducer(state, { type: "toggle-maximize", id: "mapary" });
  assert.deepEqual(state.windows.mapary.bounds, restored);
  assert.equal(state.windows.mapary.previousBounds, null);
  assert.equal(state.windows.mapary.maximized, false);
});

test("viewport changes clamp current and saved bounds, including closed windows", () => {
  let state = createDesktopState(1648, 928);
  state = desktopReducer(state, { type: "move", id: "mapary", x: 1000, y: 400 });
  state = desktopReducer(state, { type: "toggle-maximize", id: "mapary" });
  state = desktopReducer(state, { type: "close", id: "contact" });
  const oldState = freezeDeep(state);
  state = desktopReducer(state, { type: "viewport", width: 768, height: 600 });
  assertInvariants(state);
  assert.equal(state.windows.contact.open, false);
  assert.equal(oldState.viewport.width, 1648);
  const expectedRestore = { ...state.windows.mapary.previousBounds };
  state = desktopReducer(state, { type: "toggle-maximize", id: "mapary" });
  assert.deepEqual(state.windows.mapary.bounds, expectedRestore);
  const userBounds = state.windows.mapary.bounds;
  state = desktopReducer(state, { type: "viewport", width: 1920, height: 1080 });
  assert.deepEqual(state.windows.mapary.bounds, userBounds);
  assert.equal(desktopReducer(state, { type: "viewport", width: 1920, height: 1080 }), state);
});

test("mobile starts with full workspace windows while preserving all six window states", () => {
  for (const [width, height] of [[390, 844], [320, 568], [844, 390], [1280, 480], [240, 300], [1, 1]]) {
    let state = createDesktopState(width, height);
    for (const window of Object.values(state.windows)) assert.deepEqual(window.bounds, { x: 0, y: 0, ...state.workspace });
    state = desktopReducer(state, { type: "minimize", id: "about" });
    state = desktopReducer(state, { type: "open", id: "mapary" });
    assert.equal(getActiveWindowId(state), "mapary");
    assert.equal(state.windows.about.minimized, true);
    state = desktopReducer(state, { type: "viewport", width: 1648, height: 928 });
    assert.equal(state.windows.about.minimized, true);
    assertInvariants(state);
  }
});

test("invalid or repeated inputs stay finite and never introduce missing window IDs", () => {
  let state = createDesktopState(Number.NaN, Number.POSITIVE_INFINITY);
  assertInvariants(state);
  for (const type of ["open", "focus", "close", "minimize", "toggle-maximize", "move", "resize"]) {
    assert.equal(desktopReducer(state, { type, id: "missing", x: 0, y: 0, width: 0, height: 0 }), state);
  }
  assert.equal(desktopReducer(state, { type: "move", id: "about", x: Number.NaN, y: Number.POSITIVE_INFINITY }), state);
  assert.equal(desktopReducer(state, { type: "resize", id: "about", width: Number.NaN, height: Number.NEGATIVE_INFINITY }), state);
  assert.equal(desktopReducer(state, { type: "viewport", width: Number.NaN, height: Number.POSITIVE_INFINITY }), state);
  for (let index = 0; index < 100; index += 1) {
    const id = DESKTOP_WINDOW_IDS[index % DESKTOP_WINDOW_IDS.length];
    state = desktopReducer(state, { type: "open", id });
    state = desktopReducer(state, { type: "move", id, x: index % 2 ? -500 : 10000, y: 10000 });
    state = desktopReducer(state, { type: "resize", id, width: index % 2 ? -10 : 10000, height: -20 });
    state = desktopReducer(state, { type: "toggle-maximize", id });
    state = desktopReducer(state, { type: "viewport", width: index % 2 ? 390 : 1440, height: index % 2 ? 844 : 900 });
    state = desktopReducer(state, { type: "minimize", id });
    state = desktopReducer(state, { type: "close", id });
    assertInvariants(state);
  }
});
