import { gameInt, gameObject } from "./gameStorage.ts";

export const GAME_LEVELS = ["easy", "normal", "hard", "expert"] as const;
export type GameLevel = typeof GAME_LEVELS[number];
export const MINE_CONFIG = {
  easy: { columns: 9, rows: 9, mines: 10 },
  normal: { columns: 16, rows: 16, mines: 40 },
  hard: { columns: 30, rows: 16, mines: 99 },
  expert: { columns: 36, rows: 24, mines: 180 },
} satisfies Record<GameLevel, { columns: number; rows: number; mines: number }>;

export type MineBoard = {
  level: GameLevel;
  status: "ready" | "playing" | "won" | "lost";
  mines: number[];
  counts: number[];
  cells: number[];
  first: number | null;
  exploded: number | null;
  elapsed: number;
};
type MineRecord = { wins: number; losses: number; best: number | null };
export type MineSave = { version: 1; level: GameLevel; boards: Record<GameLevel, MineBoard>; records: Record<GameLevel, MineRecord> };
export const MINE_SAVE = "same-studio-minesweeper-v1";
export const MAX_MINE_TIME = 100 * 60 * 60 * 1000;

export function newMineBoard(level: GameLevel): MineBoard {
  const { rows, columns } = MINE_CONFIG[level];
  return { level, status: "ready", mines: [], counts: [], cells: Array<number>(rows * columns).fill(0), first: null, exploded: null, elapsed: 0 };
}

function levels<T>(build: (level: GameLevel) => T) {
  return Object.fromEntries(GAME_LEVELS.map(level => [level, build(level)])) as Record<GameLevel, T>;
}

export function newMineSave(): MineSave {
  return { version: 1, level: "easy", boards: levels(newMineBoard), records: levels(() => ({ wins: 0, losses: 0, best: null })) };
}

export function neighbors(index: number, level: GameLevel): number[] {
  const { columns, rows } = MINE_CONFIG[level];
  const column = index % columns;
  const row = Math.floor(index / columns);
  const result: number[] = [];
  for (let y = Math.max(0, row - 1); y <= Math.min(rows - 1, row + 1); y++) {
    for (let x = Math.max(0, column - 1); x <= Math.min(columns - 1, column + 1); x++) {
      const neighbor = y * columns + x;
      if (neighbor !== index) result.push(neighbor);
    }
  }
  return result;
}

function mineCounts(level: GameLevel, mines: number[]) {
  const counts = Array<number>(MINE_CONFIG[level].columns * MINE_CONFIG[level].rows).fill(0);
  for (const mine of mines) for (const neighbor of neighbors(mine, level)) counts[neighbor]++;
  return counts;
}

export function mineReveal(board: MineBoard, index: number, random = Math.random): MineBoard {
  if (!gameInt(index, 0, board.cells.length - 1) || board.cells[index] === 1 || board.status === "won" || board.status === "lost") return board;
  let current = board;
  if (board.status === "ready") {
    const safe = new Set([index, ...neighbors(index, board.level)]);
    const candidate = board.cells.map((_, i) => i).filter(i => !safe.has(i));
    const amount = MINE_CONFIG[board.level].mines;
    for (let i = 0; i < amount; i++) {
      const j = i + Math.floor(random() * (candidate.length - i));
      [candidate[i], candidate[j]] = [candidate[j], candidate[i]];
    }
    const mines = candidate.slice(0, amount);
    current = { ...board, status: "playing", first: index, mines, counts: mineCounts(board.level, mines) };
  }
  const around = neighbors(index, board.level);
  // Revealing an already open numbered cell chords only with the matching flags.
  if (current.cells[index] === 2 && (current.counts[index] === 0 || around.filter(cell => current.cells[cell] === 1).length !== current.counts[index])) return board;
  const pending = current.cells[index] === 2 ? around : [index];
  const cells = [...current.cells];
  const mines = new Set(current.mines);
  for (let cursor = 0; cursor < pending.length; cursor++) {
    const cell = pending[cursor];
    if (cells[cell] !== 0) continue;
    if (mines.has(cell)) return { ...current, cells, status: "lost", exploded: cell };
    cells[cell] = 2;
    if (current.counts[cell] === 0) pending.push(...neighbors(cell, current.level));
  }
  const won = cells.filter(cell => cell === 2).length === cells.length - mines.size;
  return { ...current, cells, status: won ? "won" : "playing" };
}

export function mineFlag(board: MineBoard, index: number): MineBoard {
  if ((board.status !== "ready" && board.status !== "playing") || !gameInt(index, 0, board.cells.length - 1) || board.cells[index] === 2) return board;
  const cells = [...board.cells];
  cells[index] = cells[index] === 1 ? 0 : 1;
  return { ...board, cells };
}

export function updateMineSave(saved: MineSave, board: MineBoard): MineSave {
  const previous = saved.boards[board.level];
  const result = { ...saved, boards: { ...saved.boards, [board.level]: board } };
  if ((previous.status === "ready" || previous.status === "playing") && (board.status === "won" || board.status === "lost")) {
    const record = saved.records[board.level];
    result.records = { ...saved.records, [board.level]: board.status === "won"
      ? { ...record, wins: record.wins + 1, best: Math.min(record.best ?? board.elapsed, board.elapsed) }
      : { ...record, losses: record.losses + 1 } };
  }
  return result;
}

function validateBoard(value: unknown, level: GameLevel): MineBoard | null {
  if (!gameObject(value) || value.level !== level || !gameInt(value.elapsed, 0, MAX_MINE_TIME)) return null;
  const { rows, columns, mines } = MINE_CONFIG[level];
  const size = rows * columns;
  const { cells, exploded } = value;
  if (!Array.isArray(cells) || cells.length !== size || !cells.every(cell => gameInt(cell, 0, 2))) return null;
  if (value.status === "ready") {
    if (!Array.isArray(value.mines) || value.mines.length || value.first !== null || exploded !== null || value.elapsed !== 0 || cells.includes(2)) return null;
    return { ...newMineBoard(level), cells };
  }
  if (value.status !== "playing" && value.status !== "won" && value.status !== "lost") return null;
  if (!Array.isArray(value.mines) || value.mines.length !== mines || new Set(value.mines).size !== mines || !value.mines.every(mine => gameInt(mine, 0, size - 1))) return null;
  if (!gameInt(value.first, 0, size - 1) || cells[value.first] !== 2) return null;
  const mineSet = new Set(value.mines);
  if ([value.first, ...neighbors(value.first, level)].some(cell => mineSet.has(cell)) || value.mines.some(mine => cells[mine] === 2)) return null;
  const solved = cells.filter(cell => cell === 2).length === size - mines;
  if ((value.status === "won") !== solved || (value.status === "lost" ? !gameInt(exploded, 0, size - 1) || !mineSet.has(exploded) || cells[exploded] !== 0 : exploded !== null)) return null;
  return { level, status: value.status, mines: value.mines, counts: mineCounts(level, value.mines), cells, first: value.first, exploded: exploded as number | null, elapsed: value.elapsed };
}

export function validateMineSave(value: unknown): MineSave | null {
  if (!gameObject(value) || value.version !== 1 || !GAME_LEVELS.includes(value.level as GameLevel) || !gameObject(value.boards) || !gameObject(value.records)) return null;
  const data = newMineSave();
  data.level = value.level as GameLevel;
  for (const level of GAME_LEVELS) {
    const board = validateBoard(value.boards[level], level);
    const record = value.records[level];
    if (!board || !gameObject(record) || !gameInt(record.wins, 0, 1_000_000) || !gameInt(record.losses, 0, 1_000_000)) return null;
    if (record.wins ? !gameInt(record.best, 0, MAX_MINE_TIME) : record.best !== null) return null;
    if ((board.status === "won" && (!record.wins || Number(record.best) > board.elapsed)) || (board.status === "lost" && !record.losses)) return null;
    data.boards[level] = board;
    data.records[level] = { wins: record.wins, losses: record.losses, best: record.best as number | null };
  }
  return data;
}
