import assert from "node:assert/strict";
import test from "node:test";
import {
  desktopWidgetLayout, emptyWidgetPositions, fitWidgetPosition, normalizeWidgetPosition, parseWidgetPositions,
  recoverWidgetPositions, restoreWidgetPoint, withoutWidgetPosition, withWidgetPosition,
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
