import assert from "node:assert/strict";
import test from "node:test";
import {
  DESKTOP_WINDOW_IDS, DESKTOP_WINDOW_MIN_BOUNDS, createDesktopState, desktopReducer,
  getActiveWindowId, getWindowGestureBounds, isCompactDesktop, GAME_WINDOW_IDS, getWindowDockId,
} from "../app/components/desktop/desktopState.ts";

const viewportMatrix = [
  ["compact mobile", 320, 568], ["small mobile", 360, 800], ["iPhone size", 375, 812],
  ["standard mobile", 390, 844], ["large mobile", 430, 932], ["mobile landscape", 844, 390],
  ["foldable cover", 360, 840], ["foldable inner", 720, 900], ["compact tablet", 600, 960],
  ["tablet portrait", 768, 1024], ["large tablet", 1024, 1366], ["tablet landscape", 1024, 768],
  ["small laptop", 1280, 720], ["laptop", 1366, 768], ["MacBook size", 1440, 900],
  ["desktop", 1920, 1080], ["QHD", 2560, 1440], ["ultrawide", 3440, 1440], ["4K", 3840, 2160],
];

function assertFiniteBounds(bounds) {
  for (const value of Object.values(bounds)) assert.ok(Number.isFinite(value));
}

function assertContained(bounds, workspace) {
  assertFiniteBounds(bounds);
  assert.ok(bounds.x >= 0 && bounds.y >= 0);
  assert.ok(bounds.width > 0 && bounds.height > 0);
  assert.ok(bounds.x + bounds.width <= workspace.width + 1e-8);
  assert.ok(bounds.y + bounds.height <= workspace.height + 1e-8);
}

function assertInvariants(state) {
  assert.deepEqual([...state.zOrder].sort(), [...DESKTOP_WINDOW_IDS].sort());
  assert.deepEqual(Object.keys(state.windows).sort(), [...DESKTOP_WINDOW_IDS].sort());
  for (const [id, window] of Object.entries(state.windows)) {
    assertContained(window.bounds, state.workspace);
    const minimum = DESKTOP_WINDOW_MIN_BOUNDS[id];
    assert.ok(window.bounds.width >= Math.min(minimum.width, state.workspace.width));
    assert.ok(window.bounds.height >= Math.min(minimum.height, state.workspace.height));
    assertFiniteBounds(window.preferredBounds);
    if (window.previousBounds) assertFiniteBounds(window.previousBounds);
    if (window.maximized) assert.deepEqual(window.bounds, { x: 0, y: 0, ...state.workspace });
    assert.ok(window.open || !window.minimized);
  }
}

function close(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≈ ${expected}`);
}

function openAllDesktopWindows(state) {
  let next = state;
  for (const id of state.zOrder) next = desktopReducer(next, { type: "open", id });
  return next;
}

function freezeDeep(value) {
  Object.freeze(value);
  for (const child of Object.values(value)) if (child && typeof child === "object") freezeDeep(child);
  return value;
}

test("all registered windows start closed with no active window and dock space reserved", () => {
  const state = createDesktopState(1672, 941);
  assert.deepEqual(state.workspace, { width: 1672, height: 758 });
  assert.equal(getActiveWindowId(state), null);
  for (const window of Object.values(state.windows)) {
    assert.equal(window.open, false);
    assert.equal(window.minimized, false);
    assert.equal(window.maximized, false);
  }
  assert.deepEqual(state.windows.mapary.bounds, { x: 110, y: 96, width: 468, height: 310 });
  assert.deepEqual(state.windows.about.bounds, { x: 546, y: 104, width: 580, height: 550 });
  assertInvariants(state);
});

test("three independent games share the Game launcher and preserve sibling state", () => {
  let state = createDesktopState(1440, 900);
  for (const id of GAME_WINDOW_IDS) { assert.equal(getWindowDockId(id), "game"); state = desktopReducer(state, { type: "open", id }); }
  assert.equal(getWindowDockId("drum"), "drum");
  state = desktopReducer(state, { type: "minimize", id: "minesweeper" });
  assert.equal(state.windows.minesweeper.minimized, true);
  assert.equal(state.windows["game-2048"].minimized, false);
  assert.equal(state.windows.rhythm.minimized, false);
  state = desktopReducer(state, { type: "open", id: "minesweeper" });
  assert.equal(getActiveWindowId(state), "minesweeper");
  assert.equal(state.zOrder.filter(id => id === "minesweeper").length, 1);
  assertInvariants(state);
});

for (const [name, width, height] of viewportMatrix) {
  test(`${name} ${width}×${height} keeps window bounds inside the usable workspace`, () => {
    const state = createDesktopState(width, height);
    assert.deepEqual(state.viewport, { width, height });
    assertInvariants(state);
  });
}

test("initial desktop composition stays capped and centered against the 1672×941 reference", () => {
  const reference = createDesktopState(1672, 941);
  const wide = createDesktopState(3840, 2160);
  assert.deepEqual(reference.workspace, { width: 1672, height: 758 });
  const offsetX = (wide.workspace.width - 1672) / 2;
  const offsetY = (wide.workspace.height - 758) / 2;
  for (const id of DESKTOP_WINDOW_IDS) {
    close(wide.windows[id].preferredBounds.x - reference.windows[id].preferredBounds.x, offsetX);
    close(wide.windows[id].preferredBounds.y - reference.windows[id].preferredBounds.y, offsetY);
    close(wide.windows[id].preferredBounds.width, reference.windows[id].preferredBounds.width);
    close(wide.windows[id].preferredBounds.height, reference.windows[id].preferredBounds.height);
  }
});

test("compact classification changes at the width and height boundaries and handles portrait folds", () => {
  assert.equal(isCompactDesktop(767, 768), true);
  assert.equal(isCompactDesktop(768, 768), false);
  assert.equal(isCompactDesktop(1199, 800), false);
  assert.equal(isCompactDesktop(1199, 1200), true);
  assert.equal(isCompactDesktop(1200, 1201), false);
  assert.equal(isCompactDesktop(1024, 599), true);
  assert.equal(isCompactDesktop(1024, 600), false);
  assert.equal(isCompactDesktop(1024, 1025), true);
  assert.equal(isCompactDesktop(1024, 1024), false);
  assert.equal(isCompactDesktop(360, 840), true);
  assert.equal(isCompactDesktop(720, 900), true);
  assert.equal(isCompactDesktop(768, 1024), true);
  assert.equal(isCompactDesktop(1024, 1366), true);
});

test("per-window resize minimums are enforced, then limited only by a smaller workspace", () => {
  for (const [id, minimum] of Object.entries(DESKTOP_WINDOW_MIN_BOUNDS)) {
    let state = openAllDesktopWindows(createDesktopState(1920, 1080));
    state = desktopReducer(state, { type: "resize", id, width: 1, height: 1 });
    assert.equal(state.windows[id].bounds.width, minimum.width, `${id} width minimum`);
    assert.equal(state.windows[id].bounds.height, minimum.height, `${id} height minimum`);
    assertInvariants(state);

    state = desktopReducer(state, { type: "viewport", width: 1920, height: 1080, workspace: { width: 280, height: 190 } });
    assert.equal(state.windows[id].bounds.width, 280, `${id} width fits a smaller workspace`);
    assert.equal(state.windows[id].bounds.height, 190, `${id} height fits a smaller workspace`);
    assertInvariants(state);
  }
});

test("pointer previews match committed movement and keep the resize origin at the workspace edge", () => {
  const id = "mapary";
  let state = desktopReducer(createDesktopState(1672, 941), { type: "open", id });
  const moved = getWindowGestureBounds(state.windows[id].bounds, { x: 5000, y: -5000 }, state.workspace, id, "move");
  state = desktopReducer(state, { type: "move", id, x: moved.x, y: moved.y });
  assert.deepEqual(state.windows[id].bounds, moved);

  const resized = getWindowGestureBounds(moved, { x: 5000, y: -5000 }, state.workspace, id, "resize");
  assert.equal(resized.x, moved.x);
  assert.equal(resized.width, moved.width);
  assert.equal(resized.height, DESKTOP_WINDOW_MIN_BOUNDS[id].height);
  const committed = desktopReducer(state, { type: "resize", id, width: resized.width, height: resized.height });
  assert.deepEqual(committed.windows[id].bounds, resized);

  const keyboard = desktopReducer(state, { type: "resize", id, width: moved.width + 40, height: moved.height });
  assert.equal(keyboard.windows[id].bounds.width, moved.width + 40);
  assert.equal(keyboard.windows[id].bounds.x, moved.x - 40);
});

test("document selection changes only its target reader and preserves a repeated no-op", () => {
  const id = "support";
  const initial = desktopReducer(createDesktopState(1440, 900), { type: "open-document", id, appId: "mapary" });
  const update = { type: "document-reading", id, appId: "mapary", reading: { scrollTop: 180 } };
  const updated = desktopReducer(initial, update);
  const other = desktopReducer(updated, { type: "document-select", id, appId: "runtronome", reading: { view: "reader", scrollTop: -5 } });
  assert.equal(other.documents[id].reading.mapary.scrollTop, 180);
  assert.equal(other.documents[id].reading.runtronome.scrollTop, 0);
  assert.equal(other.documents.privacy, initial.documents.privacy);
  assert.equal(other.windows, initial.windows);

  const select = { type: "document-select", id, appId: "mapary", reading: { view: "reader" } };
  const restored = desktopReducer(other, select);
  assert.equal(restored.documents[id].appId, "mapary");
  assert.equal(restored.documents[id].reading, other.documents[id].reading);
  assert.equal(desktopReducer(restored, select), restored);
});

test("focus reorders a bounded list without mutating state or duplicating IDs", () => {
  const original = freezeDeep(openAllDesktopWindows(createDesktopState(1648, 928)));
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
  assert.deepEqual(state.windows.about.bounds, { x: 546, y: 104, width: 580, height: 550 });
  assert.equal(getActiveWindowId(state), null);
  for (const window of Object.values(state.windows)) assert.equal(window.open, false);
  state = openAllDesktopWindows(state);
  state = desktopReducer(state, { type: "move", id: "about", x: 100, y: 120 });
  assert.equal(desktopReducer(state, { type: "initialize", width: 1672, height: 941 }), state);
  assert.equal(desktopReducer(state, { type: "initialize", width: 390, height: 844 }), state);
  state = desktopReducer(state, { type: "viewport", width: 1920, height: 1080 });
  assert.equal(state.windows.about.bounds.x, 100);
  assert.equal(state.windows.about.bounds.y, 120);
  assertInvariants(state);
});

test("close, minimize and reopen preserve geometry and select the next visible window", () => {
  let state = openAllDesktopWindows(createDesktopState(1648, 928));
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
  let state = openAllDesktopWindows(createDesktopState(1648, 928));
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

test("viewport clamps current bounds but preserves preferred restore geometry, including closed windows", () => {
  let state = openAllDesktopWindows(createDesktopState(1648, 928));
  state = desktopReducer(state, { type: "move", id: "mapary", x: 1000, y: 400 });
  const preferred = { ...state.windows.mapary.preferredBounds };
  state = desktopReducer(state, { type: "toggle-maximize", id: "mapary" });
  assert.deepEqual(state.windows.mapary.previousBounds, preferred);
  state = desktopReducer(state, { type: "close", id: "contact" });
  const oldState = freezeDeep(state);
  state = desktopReducer(state, { type: "viewport", width: 768, height: 600 });
  assertInvariants(state);
  assert.equal(state.windows.contact.open, false);
  assert.equal(oldState.viewport.width, 1648);
  assert.deepEqual(state.windows.mapary.previousBounds, preferred);
  state = desktopReducer(state, { type: "toggle-maximize", id: "mapary" });
  assertContained(state.windows.mapary.bounds, state.workspace);
  assert.deepEqual(state.windows.mapary.preferredBounds, preferred);
  state = desktopReducer(state, { type: "viewport", width: 1920, height: 1080 });
  assert.deepEqual(state.windows.mapary.bounds, preferred);
  assert.equal(desktopReducer(state, { type: "viewport", width: 1920, height: 1080 }), state);
});

test("compact layouts keep model bounds valid and preserve all registered window states", () => {
  for (const [width, height] of [[390, 844], [320, 568], [844, 390], [1280, 480], [240, 300], [1, 1]]) {
    let state = openAllDesktopWindows(createDesktopState(width, height));
    for (const window of Object.values(state.windows)) assertContained(window.bounds, state.workspace);
    state = desktopReducer(state, { type: "minimize", id: "about" });
    state = desktopReducer(state, { type: "open", id: "mapary" });
    assert.equal(getActiveWindowId(state), "mapary");
    assert.equal(state.windows.about.minimized, true);
    state = desktopReducer(state, { type: "viewport", width: 1648, height: 928 });
    assert.equal(state.windows.about.minimized, true);
    assertInvariants(state);
  }
});

test("preferred bounds survive a 1440px to compact mobile to 1440px viewport round trip", () => {
  let state = openAllDesktopWindows(createDesktopState(1440, 900));
  state = desktopReducer(state, { type: "resize", id: "about", width: 700, height: 400 });
  state = desktopReducer(state, { type: "move", id: "about", x: 200, y: 120 });
  const preferred = { ...state.windows.about.preferredBounds };

  state = desktopReducer(state, { type: "viewport", width: 390, height: 844 });
  assertContained(state.windows.about.bounds, state.workspace);
  assert.deepEqual(state.windows.about.preferredBounds, preferred);
  for (const id of DESKTOP_WINDOW_IDS) assertContained(state.windows[id].bounds, state.workspace);

  state = desktopReducer(state, { type: "viewport", width: 1440, height: 900 });
  assert.deepEqual(state.windows.about.bounds, preferred);
  assert.deepEqual(state.windows.about.preferredBounds, preferred);
  assertInvariants(state);
});

test("preferred bounds survive fold cover, inner display, and landscape cycles", () => {
  let state = openAllDesktopWindows(createDesktopState(1440, 900));
  state = desktopReducer(state, { type: "resize", id: "mapary", width: 620, height: 380 });
  state = desktopReducer(state, { type: "move", id: "mapary", x: 180, y: 140 });
  const preferred = { ...state.windows.mapary.preferredBounds };

  for (const [width, height] of [[360, 840], [720, 900], [844, 390], [1440, 900]]) {
    state = desktopReducer(state, { type: "viewport", width, height });
    assert.deepEqual(state.windows.mapary.preferredBounds, preferred);
    for (const id of DESKTOP_WINDOW_IDS) assertContained(state.windows[id].bounds, state.workspace);
  }
  assert.deepEqual(state.windows.mapary.bounds, preferred);
  assertInvariants(state);
});

test("measured workspace shrink and recovery do not overwrite user bounds", () => {
  let state = openAllDesktopWindows(createDesktopState(1440, 900, { width: 1440, height: 717 }));
  state = desktopReducer(state, { type: "resize", id: "about", width: 700, height: 400 });
  state = desktopReducer(state, { type: "move", id: "about", x: 200, y: 120 });
  const preferred = { ...state.windows.about.preferredBounds };

  state = desktopReducer(state, { type: "viewport", width: 1440, height: 900, workspace: { width: 620, height: 650 } });
  assert.deepEqual(state.workspace, { width: 620, height: 650 });
  assertContained(state.windows.about.bounds, state.workspace);
  assert.deepEqual(state.windows.about.preferredBounds, preferred);

  state = desktopReducer(state, { type: "move", id: "about", x: 0, y: 80 });
  assert.equal(state.windows.about.preferredBounds.y, 80);
  assert.equal(state.windows.about.preferredBounds.width, preferred.width);
  assert.equal(state.windows.about.preferredBounds.height, preferred.height);
  state = desktopReducer(state, { type: "resize", id: "about", width: 580, height: 350 });
  assert.equal(state.windows.about.preferredBounds.width, 580);
  assert.equal(state.windows.about.preferredBounds.height, 350);

  state = desktopReducer(state, { type: "viewport", width: 1440, height: 900, workspace: { width: 1440, height: 717 } });
  assert.deepEqual(state.windows.about.bounds, { ...preferred, x: 0, y: 80, width: 580, height: 350 });
  assertInvariants(state);
});

test("compact maximize, move, and resize actions are no-ops while window and Apps order stay intact", () => {
  let state = openAllDesktopWindows(createDesktopState(390, 844));
  state = desktopReducer(state, { type: "minimize", id: "apps" });
  state = desktopReducer(state, { type: "close", id: "contact" });
  const before = state;
  for (const action of [
    { type: "toggle-maximize", id: "about" },
    { type: "move", id: "about", x: 40, y: 50 },
    { type: "resize", id: "about", width: 700, height: 500 },
  ]) {
    assert.equal(desktopReducer(state, action), before);
  }

  state = desktopReducer(state, { type: "viewport", width: 1440, height: 900 });
  assert.equal(state.windows.apps.minimized, true);
  assert.equal(state.windows.contact.open, false);
  assert.deepEqual(state.zOrder, before.zOrder);
  assertInvariants(state);
});

test("invalid or repeated inputs stay finite and never introduce missing window IDs", () => {
  let state = openAllDesktopWindows(createDesktopState(Number.NaN, Number.POSITIVE_INFINITY));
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
