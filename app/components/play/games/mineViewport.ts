import { gameObject } from "./gameStorage.ts";
import { GAME_LEVELS, MINE_CONFIG, type GameLevel } from "./minesEngine.ts";

type Point = { x: number; y: number };
export type MineView = Point & { scale: number };
export type MineFit = {
  viewport: Point;
  board: Point;
  cell: number;
  gap: number;
  frame: number;
  columns: number;
  maxZoom: number;
};

export const MINE_VIEW_SAVE = "same-studio-minesweeper-view-v1";
export const MINE_FIT_VIEW: MineView = { x: .5, y: .5, scale: 1 };
export const MINE_TOUCH_CELL = 16;
const MAX_ZOOM = 64;

export type MineViews = { version: 1; levels: Partial<Record<GameLevel, MineView>> };

export function validateMineViews(value: unknown): MineViews | null {
  if (!gameObject(value) || value.version !== 1 || !gameObject(value.levels)) return null;
  const levels: MineViews["levels"] = {};
  for (const level of GAME_LEVELS) {
    const view = value.levels[level];
    if (!gameObject(view) || typeof view.x !== "number" || typeof view.y !== "number" || typeof view.scale !== "number") continue;
    if (view.x >= 0 && view.x <= 1 && view.y >= 0 && view.y <= 1 && view.scale >= 1 && view.scale <= MAX_ZOOM) {
      levels[level] = { x: view.x, y: view.y, scale: view.scale };
    }
  }
  return { version: 1, levels };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const center = (point: Point): Point => ({ x: point.x / 2, y: point.y / 2 });

export function fitMineBoard(level: GameLevel, width: number, height: number, dpr = 1): MineFit | null {
  if (!(width > 0 && height > 0) || !Number.isFinite(width) || !Number.isFinite(height)) return null;
  const { columns, rows } = MINE_CONFIG[level];
  const frame = Math.min(4, width / 6, height / 6);
  const innerWidth = width - 2 * frame;
  const innerHeight = height - 2 * frame;
  const ideal = Math.min(innerWidth / columns, innerHeight / rows);
  const gap = Math.min(2, ideal * .085);
  const available = Math.min((innerWidth - gap * (columns - 1)) / columns, (innerHeight - gap * (rows - 1)) / rows);
  const maxCell = level === "easy" ? 44 : 38;
  const resolution = ideal >= 16 ? (Number.isFinite(dpr) ? Math.max(1, dpr) : 1) : 64;
  const exact = Math.min(maxCell, available);
  const cell = Math.max(exact / 2, Math.floor(exact * resolution) / resolution);
  return {
    viewport: { x: width, y: height },
    board: { x: cell * columns + gap * (columns - 1) + 2 * frame, y: cell * rows + gap * (rows - 1) + 2 * frame },
    cell, gap, frame, columns,
    maxZoom: clamp(44 / cell, 3, MAX_ZOOM),
  };
}

function axisPosition(viewSize: number, boardSize: number, desired: number) {
  return boardSize <= viewSize ? (viewSize - boardSize) / 2 : clamp(desired, viewSize - boardSize, 0);
}

export function projectMineView(fit: MineFit, view: MineView) {
  const scale = clamp(view.scale, 1, fit.maxZoom);
  return {
    x: axisPosition(fit.viewport.x, fit.board.x * scale, fit.viewport.x / 2 - view.x * fit.board.x * scale),
    y: axisPosition(fit.viewport.y, fit.board.y * scale, fit.viewport.y / 2 - view.y * fit.board.y * scale),
    scale,
  };
}

function viewFromOrigin(fit: MineFit, scale: number, origin: Point): MineView {
  const width = fit.board.x * scale;
  const height = fit.board.y * scale;
  return {
    x: (fit.viewport.x / 2 - axisPosition(fit.viewport.x, width, origin.x)) / width,
    y: (fit.viewport.y / 2 - axisPosition(fit.viewport.y, height, origin.y)) / height,
    scale,
  };
}

export function zoomMineView(fit: MineFit, view: MineView, target: number, from = center(fit.viewport), to = from): MineView {
  const scale = clamp(target, 1, fit.maxZoom);
  if (scale === 1) return MINE_FIT_VIEW;
  const origin = projectMineView(fit, view);
  const ratio = scale / origin.scale;
  return viewFromOrigin(fit, scale, { x: to.x - (from.x - origin.x) * ratio, y: to.y - (from.y - origin.y) * ratio });
}

export function panMineView(fit: MineFit, view: MineView, dx: number, dy: number): MineView {
  const origin = projectMineView(fit, view);
  return viewFromOrigin(fit, origin.scale, { x: origin.x + dx, y: origin.y + dy });
}

export function revealMineCellInView(fit: MineFit, view: MineView, index: number): MineView {
  const origin = projectMineView(fit, view);
  const step = fit.cell + fit.gap;
  const x = origin.x + (fit.frame + (index % fit.columns) * step) * origin.scale;
  const y = origin.y + (fit.frame + Math.floor(index / fit.columns) * step) * origin.scale;
  const cell = fit.cell * origin.scale;
  const shift = (start: number, extent: number) => start < 0 ? -start : Math.min(0, extent - start - cell);
  const dx = shift(x, fit.viewport.x);
  const dy = shift(y, fit.viewport.y);
  return dx || dy ? panMineView(fit, view, dx, dy) : view;
}
