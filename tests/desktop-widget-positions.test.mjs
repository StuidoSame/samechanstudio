import assert from "node:assert/strict";
import test from "node:test";
import {
  WIDGET_POSITION_KEY, desktopWidgetLayout, emptyWidgetPositions, fitWidgetPosition, normalizeWidgetPosition, parseWidgetPositions,
  recoverWidgetPositions, restoreWidgetPoint, updateStoredWidgetPositions, withoutWidgetPosition, withWidgetPosition,
} from "../app/components/desktop/desktopWidgetPositions.ts";

const desktop = { width: 1440, height: 760 };
const phone = { width: 304, height: 310 };
const clock = { x: 20, y: 20, width: 256, height: 86 };
const calendar = { x: 20, y: 130, width: 256, height: 172 };
const anchors = { clock, calendar };

test("widget travel accounts for its own measured size, viewport, and margins", () => {
  assert.deepEqual(fitWidgetPosition({ x: -900, y: 900 }, desktop, clock), { x: 8, y: 666 });
  assert.deepEqual(fitWidgetPosition({ x: 999, y: -900 }, phone, calendar), { x: 40, y: 8 });
  assert.equal(fitWidgetPosition({ x: 0, y: 0 }, { width: 200, height: 100 }, clock), undefined);
  assert.deepEqual(fitWidgetPosition({ x: -900, y: 900 }, { width: 262, height: 86 }, clock), { x: 3, y: 0 });
});

test("drop resolves against the fixed other widget without moving it", () => {
  const wanted = { x: 40, y: 100 };
  assert.deepEqual(fitWidgetPosition(wanted, desktop, clock, calendar), { x: 40, y: 36 });
  assert.deepEqual(fitWidgetPosition(wanted, desktop, clock, { ...calendar, x: 900 }), wanted);
  assert.equal(fitWidgetPosition(wanted, { width: 260, height: 100 }, clock, { ...calendar, x: 0, y: 0 }), undefined);
});

test("normalized coordinates round-trip on one workspace and recover against a smaller workspace", () => {
  const destination = { x: 788, y: 142 };
  const saved = normalizeWidgetPosition(destination, desktop, clock);
  assert.deepEqual(restoreWidgetPoint(saved, desktop, clock), destination);
  const restored = restoreWidgetPoint(saved, phone, clock);
  assert.ok(restored.x >= 8 && restored.x + clock.width <= phone.width - 8);
  assert.ok(restored.y >= 8 && restored.y + clock.height <= phone.height - 8);
  // A larger actual month height reduces vertical travel without changing the saved ratio.
  const taller = { ...calendar, height: 203 };
  assert.equal(restoreWidgetPoint({ x: 1, y: 1 }, phone, taller).y, 99);
});

test("when both saved centers collide on a narrow screen, both widgets remain reachable", () => {
  const sameCenter = { clock: { x: .5, y: .5 }, calendar: { x: .5, y: .5 } };
  const positions = recoverWidgetPositions(phone, anchors, sameCenter);
  for (const id of ["clock", "calendar"]) {
    assert.ok(positions[id].x >= 0 && positions[id].x + anchors[id].width <= phone.width);
    assert.ok(positions[id].y >= 0 && positions[id].y + anchors[id].height <= phone.height);
  }
  assert.ok(positions.clock.y + clock.height <= positions.calendar.y || positions.calendar.y + calendar.height <= positions.clock.y);
  assert.deepEqual(sameCenter, { clock: { x: .5, y: .5 }, calendar: { x: .5, y: .5 } });
});

test("default geometry is untouched and incompatible widget heights retain the natural scrollable layout", () => {
  const baseline = { clock: { x: 20, y: 20 }, calendar: { x: 20, y: 130 } };
  assert.deepEqual(recoverWidgetPositions(desktop, anchors, {}), baseline);
  assert.deepEqual(recoverWidgetPositions({ width: 260, height: 220 }, anchors, {
    clock: { x: 0, y: .5 }, calendar: { x: 0, y: .5 },
  }), baseline);
});

test("layout buckets preserve desktop placements after narrow or short reuse", () => {
  assert.equal(desktopWidgetLayout({ width: 1440, height: 900 }, desktop), "wide");
  assert.equal(desktopWidgetLayout({ width: 390, height: 844 }, { width: 374, height: 625 }), "compact");
  assert.equal(desktopWidgetLayout({ width: 720, height: 900 }, { width: 704, height: 700 }), "regular");
  assert.equal(desktopWidgetLayout({ width: 844, height: 390 }, { width: 828, height: 220 }), "short");
  const wide = withWidgetPosition(emptyWidgetPositions(), "wide", "clock", { x: .9, y: .8 });
  const both = withWidgetPosition(wide, "compact", "calendar", { x: .2, y: .4 });
  assert.deepEqual(both.layouts.wide, wide.layouts.wide);
  assert.deepEqual(withoutWidgetPosition(both, "clock"), { version: 1, layouts: { compact: { calendar: { x: .2, y: .4 } } } });
});

test("corrupt positions are isolated by widget and unsupported storage versions are ignored", () => {
  assert.deepEqual(parseWidgetPositions("not JSON"), emptyWidgetPositions());
  assert.deepEqual(parseWidgetPositions(JSON.stringify({ version: 2, layouts: {} })), emptyWidgetPositions());
  const raw = JSON.stringify({ version: 1, layouts: {
    compact: { clock: { x: .5, y: 1 }, calendar: { x: 2, y: 0 } },
    regular: { clock: { x: "1", y: null } },
    unexpected: { clock: { x: 0, y: 0 } },
  } });
  const parsed = { version: 1, layouts: { compact: { clock: { x: .5, y: 1 } } } };
  assert.deepEqual(parseWidgetPositions(raw), parsed);
  assert.deepEqual(parseWidgetPositions(JSON.stringify(parsed)), parsed);
});

function widgetStorage(raw = null) {
  const values = new Map([["unrelated", "keep"]]);
  if (raw !== null) values.set(WIDGET_POSITION_KEY, raw);
  const writes = [];
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {
      writes.push(["set", key]);
      values.set(key, value);
    },
    removeItem(key) {
      writes.push(["remove", key]);
      values.delete(key);
    },
  };
  return { values, writes, localStorage: storage };
}

test("independent edits use current storage, and reset only removes the selected widget across layouts", () => {
  const browser = widgetStorage();
  const placeClock = positions => withWidgetPosition(positions, "wide", "clock", { x: .8, y: .2 });
  const placeCalendar = positions => withWidgetPosition(positions, "compact", "calendar", { x: .1, y: .9 });
  const resetClock = positions => withoutWidgetPosition(positions, "clock");

  assert.equal(updateStoredWidgetPositions(placeClock, browser), true);
  assert.equal(updateStoredWidgetPositions(placeCalendar, browser), true);
  assert.deepEqual(parseWidgetPositions(browser.localStorage.getItem(WIDGET_POSITION_KEY)), placeCalendar(placeClock(emptyWidgetPositions())));
  assert.equal(updateStoredWidgetPositions(resetClock, browser), true);
  assert.deepEqual(parseWidgetPositions(browser.localStorage.getItem(WIDGET_POSITION_KEY)), placeCalendar(emptyWidgetPositions()));
  assert.equal(updateStoredWidgetPositions(resetClock, browser), true);
  assert.equal(browser.writes.length, 3);
  assert.equal(updateStoredWidgetPositions(emptyWidgetPositions, browser), true);
  assert.equal(browser.localStorage.getItem(WIDGET_POSITION_KEY), null);
  assert.equal(browser.localStorage.getItem("unrelated"), "keep");
});

test("a valid placement can be changed while other valid placements are recovered from a partially corrupt v1 value", () => {
  const calendar = { x: .2, y: .7 };
  const browser = widgetStorage(JSON.stringify({ version: 1, layouts: { wide: { clock: { x: 3, y: 0 }, calendar } } }));
  const clock = { x: .75, y: .1 };
  assert.equal(updateStoredWidgetPositions(positions => withWidgetPosition(positions, "wide", "clock", clock), browser), true);
  assert.deepEqual(parseWidgetPositions(browser.localStorage.getItem(WIDGET_POSITION_KEY)).layouts.wide, { clock, calendar });
});

test("unreadable widget data stays byte-for-byte intact on move and reset", () => {
  for (const raw of ["", "{", "null", "[]", '{"version":1,"layouts":null}', '{"version":2,"layouts":{}}', " ".repeat(16_385)]) {
    const browser = widgetStorage(raw);
    assert.deepEqual(parseWidgetPositions(raw), emptyWidgetPositions());
    assert.equal(updateStoredWidgetPositions(positions => withWidgetPosition(positions, "wide", "clock", { x: 0, y: 0 }), browser), false);
    assert.equal(updateStoredWidgetPositions(emptyWidgetPositions, browser), false);
    assert.deepEqual(browser.writes, []);
    assert.equal(browser.localStorage.getItem(WIDGET_POSITION_KEY), raw);
  }
});

test("denied access, failed reads, quota errors and failed removals report failure without changing saved placements", () => {
  const raw = JSON.stringify(withWidgetPosition(emptyWidgetPositions(), "wide", "calendar", { x: .5, y: .5 }));
  const browser = widgetStorage(raw);
  const denied = () => { throw new DOMException("Denied by fixture", "SecurityError"); };
  const quota = () => { throw new DOMException("No space in fixture", "QuotaExceededError"); };
  const move = positions => withWidgetPosition(positions, "wide", "clock", { x: .7, y: .2 });
  assert.equal(updateStoredWidgetPositions(move, { get localStorage() { denied(); } }), false);
  assert.equal(updateStoredWidgetPositions(move, { localStorage: { ...browser.localStorage, getItem: denied } }), false);
  assert.equal(updateStoredWidgetPositions(move, { localStorage: { ...browser.localStorage, setItem: quota } }), false);
  assert.equal(updateStoredWidgetPositions(emptyWidgetPositions, { localStorage: { ...browser.localStorage, removeItem: denied } }), false);
  assert.deepEqual(browser.writes, []);
  assert.equal(browser.localStorage.getItem(WIDGET_POSITION_KEY), raw);
});
