export const DESKTOP_WIDGETS = ["clock", "calendar"] as const;
export const WIDGET_POSITION_KEY = "same-studio-widget-positions-v1";
export const WIDGET_HOLD_MS = 500;

export type DesktopWidgetId = typeof DESKTOP_WIDGETS[number];
export type WidgetLayout = "wide" | "regular" | "compact" | "short";
export type WidgetPoint = { x: number; y: number };
export type WidgetSize = { width: number; height: number };
export type WidgetRect = WidgetPoint & WidgetSize;
type WidgetPlacement = Partial<Record<DesktopWidgetId, WidgetPoint>>;
export type WidgetPositions = { version: 1; layouts: Partial<Record<WidgetLayout, WidgetPlacement>> };
type PositionSlot = { version: 1; point: WidgetPoint; resetAll: string | null; resetWidget: string | null };

const LAYOUTS: readonly WidgetLayout[] = ["wide", "regular", "compact", "short"];
const MAX_POSITION_LENGTH = 16_384;
const MAX_SLOT_LENGTH = 256;
const RESET_TOKEN = /^[0-9a-f]{32}$/;
const EDGE = 8;
const GAP = 8;
const EPSILON = .01;

export function emptyWidgetPositions(): WidgetPositions {
  return { version: 1, layouts: {} };
}

function object(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function ratio(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;
}

function decodeWidgetPositions(raw: string | null): WidgetPositions | undefined {
  if (raw === null) return emptyWidgetPositions();
  if (raw.length > MAX_POSITION_LENGTH) return;
  try {
    const saved = object(JSON.parse(raw));
    const layouts = object(saved?.layouts);
    if (saved?.version !== 1 || !layouts) return;
    const result = emptyWidgetPositions();
    for (const layout of LAYOUTS) {
      const data = object(layouts[layout]);
      if (!data) continue;
      const placement: WidgetPlacement = {};
      for (const id of DESKTOP_WIDGETS) {
        const point = object(data[id]);
        if (ratio(point?.x) && ratio(point?.y)) placement[id] = { x: point.x, y: point.y };
      }
      if (Object.keys(placement).length) result.layouts[layout] = placement;
    }
    return result;
  } catch {
    // A malformed browser preference falls back to the existing layout.
  }
}

export function parseWidgetPositions(raw: string | null): WidgetPositions {
  return decodeWidgetPositions(raw) ?? emptyWidgetPositions();
}

function positionKey(layout: WidgetLayout, id: DesktopWidgetId) {
  return `${WIDGET_POSITION_KEY}:${layout}:${id}`;
}

function resetKey(id?: DesktopWidgetId) {
  return id ? `${WIDGET_POSITION_KEY}:reset:${id}` : `${WIDGET_POSITION_KEY}:reset`;
}

function isResetToken(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && RESET_TOKEN.test(value));
}

function readReset(storage: Storage, id?: DesktopWidgetId) {
  const raw = storage.getItem(resetKey(id));
  return isResetToken(raw) ? raw : undefined;
}

function readSlot(raw: string | null): PositionSlot | null | undefined {
  if (raw === null) return null;
  if (raw.length > MAX_SLOT_LENGTH) return;
  try {
    const value = object(JSON.parse(raw));
    const point = object(value?.point);
    if (value?.version !== 1 || !ratio(point?.x) || !ratio(point?.y)
      || !isResetToken(value.resetAll) || !isResetToken(value.resetWidget)) return;
    return { version: 1, point: { x: point.x, y: point.y }, resetAll: value.resetAll, resetWidget: value.resetWidget };
  } catch { /* A corrupt slot does not affect the other placements. */ }
}

export function readWidgetPositions(view: Pick<Window, "localStorage"> = window): WidgetPositions {
  try {
    const storage = view.localStorage;
    const legacy = parseWidgetPositions(storage.getItem(WIDGET_POSITION_KEY));
    const placements = emptyWidgetPositions();
    const resetAll = readReset(storage);
    if (resetAll === undefined) return placements;

    for (const id of DESKTOP_WIDGETS) {
      const resetWidget = readReset(storage, id);
      if (resetWidget === undefined) continue;
      for (const layout of LAYOUTS) {
        const slot = readSlot(storage.getItem(positionKey(layout, id)));
        let point: WidgetPoint | undefined;
        if (slot && slot.resetAll === resetAll && slot.resetWidget === resetWidget) point = slot.point;
        else if (slot === null && resetAll === null && resetWidget === null) point = legacy.layouts[layout]?.[id];
        if (point) placements.layouts[layout] = { ...placements.layouts[layout], [id]: point };
      }
    }
    return placements;
  }
  catch { return emptyWidgetPositions(); }
}

export function storeWidgetPosition(
  layout: WidgetLayout, id: DesktopWidgetId, point: WidgetPoint,
  view: Pick<Window, "localStorage"> = window,
): boolean {
  try {
    const storage = view.localStorage;
    const key = positionKey(layout, id);
    const resetAll = readReset(storage);
    const resetWidget = readReset(storage, id);
    if (resetAll === undefined || resetWidget === undefined || readSlot(storage.getItem(key)) === undefined
      || !decodeWidgetPositions(storage.getItem(WIDGET_POSITION_KEY)) || !ratio(point.x) || !ratio(point.y)) return false;
    // A move changes only this slot. Its reset tokens prevent a stale writer from reviving an older placement.
    const next: PositionSlot = { version: 1, point, resetAll, resetWidget };
    storage.setItem(key, JSON.stringify(next));
    return true;
  } catch {
    // Keep the in-memory layout functional without storage permission.
    return false;
  }
}

export function resetStoredWidgetPositions(id?: DesktopWidgetId, view: Pick<Window, "localStorage"> = window): boolean {
  try {
    const storage = view.localStorage;
    if (readReset(storage) === undefined || (id && readReset(storage, id) === undefined)
      || !decodeWidgetPositions(storage.getItem(WIDGET_POSITION_KEY))) return false;
    const token = Array.from(crypto.getRandomValues(new Uint32Array(4)), word => word.toString(16).padStart(8, "0")).join("");
    storage.setItem(resetKey(id), token);
    return true;
  } catch { return false; }
}

export function withWidgetPosition(positions: WidgetPositions, layout: WidgetLayout, id: DesktopWidgetId, point: WidgetPoint) {
  return { ...positions, layouts: { ...positions.layouts, [layout]: { ...positions.layouts[layout], [id]: point } } };
}

export function withoutWidgetPosition(positions: WidgetPositions, id: DesktopWidgetId): WidgetPositions {
  const result = emptyWidgetPositions();
  for (const layout of LAYOUTS) {
    const previous = positions.layouts[layout];
    if (!previous) continue;
    const other = id === "clock" ? "calendar" : "clock";
    if (previous[other]) result.layouts[layout] = { [other]: previous[other] };
  }
  return result;
}

export function desktopWidgetLayout(viewport: WidgetSize, workspace: WidgetSize): WidgetLayout {
  if (workspace.height < 310 && viewport.width >= 600) return "short";
  if (viewport.width >= 900) return "wide";
  return viewport.width >= 600 ? "regular" : "compact";
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function travelFor(workspace: WidgetSize, widget: WidgetSize): WidgetRect | undefined {
  if (widget.width <= 0 || widget.height <= 0 || widget.width > workspace.width + EPSILON || widget.height > workspace.height + EPSILON) return;
  const x = Math.min(EDGE, Math.max(0, (workspace.width - widget.width) / 2));
  const y = Math.min(EDGE, Math.max(0, (workspace.height - widget.height) / 2));
  return { x, y, width: Math.max(0, workspace.width - widget.width - 2 * x), height: Math.max(0, workspace.height - widget.height - 2 * y) };
}

export function normalizeWidgetPosition(point: WidgetPoint, workspace: WidgetSize, widget: WidgetSize): WidgetPoint | undefined {
  const travel = travelFor(workspace, widget);
  if (!travel) return;
  return {
    x: travel.width ? clamp((point.x - travel.x) / travel.width, 0, 1) : 0,
    y: travel.height ? clamp((point.y - travel.y) / travel.height, 0, 1) : 0,
  };
}

export function restoreWidgetPoint(point: WidgetPoint, workspace: WidgetSize, widget: WidgetSize): WidgetPoint | undefined {
  const travel = travelFor(workspace, widget);
  if (travel) return { x: travel.x + point.x * travel.width, y: travel.y + point.y * travel.height };
}

function closestPoint(point: WidgetPoint, bounds: WidgetRect) {
  return { x: clamp(point.x, bounds.x, bounds.x + bounds.width), y: clamp(point.y, bounds.y, bounds.y + bounds.height) };
}

function overlaps(a: WidgetRect, b: WidgetRect) {
  return a.x + a.width > b.x + EPSILON && b.x + b.width > a.x + EPSILON
    && a.y + a.height > b.y + EPSILON && b.y + b.height > a.y + EPSILON;
}

/** Choose the closest in-bounds placement in the four regions surrounding the other card. */
export function fitWidgetPosition(point: WidgetPoint, workspace: WidgetSize, widget: WidgetSize, obstacle?: WidgetRect): WidgetPoint | undefined {
  const travel = travelFor(workspace, widget);
  if (!travel) return;
  const clamped = closestPoint(point, travel);
  if (!obstacle || !overlaps({ ...clamped, width: widget.width, height: widget.height }, obstacle)) return clamped;
  const right = travel.x + travel.width;
  const bottom = travel.y + travel.height;
  let closest: WidgetPoint | undefined;
  let error = Infinity;
  for (const gap of [GAP, 0]) {
    const leftCut = Math.min(right, obstacle.x - widget.width - gap);
    const rightCut = Math.max(travel.x, obstacle.x + obstacle.width + gap);
    const topCut = Math.min(bottom, obstacle.y - widget.height - gap);
    const bottomCut = Math.max(travel.y, obstacle.y + obstacle.height + gap);
    const candidates: WidgetRect[] = [
      { ...travel, width: leftCut - travel.x },
      { ...travel, x: rightCut, width: right - rightCut },
      { ...travel, height: topCut - travel.y },
      { ...travel, y: bottomCut, height: bottom - bottomCut },
    ];
    for (const candidate of candidates) {
      if (candidate.width < 0 || candidate.height < 0) continue;
      const current = closestPoint(point, candidate);
      const distance = (current.x - point.x) ** 2 + (current.y - point.y) ** 2;
      if (distance < error) {
        closest = current;
        error = distance;
      }
    }
    if (closest) return closest;
  }
}

function distance(a: WidgetPoint, b: WidgetPoint) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

/** Restore without rewriting preferences. If both saved points collide, try leaving either one fixed. */
export function recoverWidgetPositions(workspace: WidgetSize, anchors: Record<DesktopWidgetId, WidgetRect>, positions: WidgetPlacement): Record<DesktopWidgetId, WidgetPoint> {
  const natural = {
    clock: { x: anchors.clock.x, y: anchors.clock.y },
    calendar: { x: anchors.calendar.x, y: anchors.calendar.y },
  };
  const clock = positions.clock && restoreWidgetPoint(positions.clock, workspace, anchors.clock);
  const calendar = positions.calendar && restoreWidgetPoint(positions.calendar, workspace, anchors.calendar);
  if (!clock && !calendar) return natural;
  if (!clock && calendar) {
    return { ...natural, calendar: fitWidgetPosition(calendar, workspace, anchors.calendar, anchors.clock) ?? natural.calendar };
  }
  if (clock && !calendar) {
    return { ...natural, clock: fitWidgetPosition(clock, workspace, anchors.clock, anchors.calendar) ?? natural.clock };
  }
  if (!clock || !calendar) return natural;
  const clockMoved = fitWidgetPosition(clock, workspace, anchors.clock, { ...anchors.calendar, ...calendar });
  const calendarMoved = fitWidgetPosition(calendar, workspace, anchors.calendar, { ...anchors.clock, ...clock });
  if (clockMoved && (!calendarMoved || distance(clockMoved, clock) <= distance(calendarMoved, calendar))) return { clock: clockMoved, calendar };
  if (calendarMoved) return { clock, calendar: calendarMoved };

  // Neither saved position leaves enough room for the other card. Try a
  // pair against the edges before falling back to the original scrollable grid.
  const cornerRatios = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }];
  let closest: typeof natural | undefined;
  let error = Infinity;
  const consider = (a: WidgetPoint, b: WidgetPoint) => {
    const cost = distance(a, clock) + distance(b, calendar);
    if (cost < error) {
      closest = { clock: a, calendar: b };
      error = cost;
    }
  };
  for (const corner of cornerRatios) {
    const a = restoreWidgetPoint(corner, workspace, anchors.clock);
    const b = restoreWidgetPoint(corner, workspace, anchors.calendar);
    const otherB = a && fitWidgetPosition(calendar, workspace, anchors.calendar, { ...anchors.clock, ...a });
    const otherA = b && fitWidgetPosition(clock, workspace, anchors.clock, { ...anchors.calendar, ...b });
    if (a && otherB) consider(a, otherB);
    if (b && otherA) consider(otherA, b);
  }
  return closest ?? natural;
}
