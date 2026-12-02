import { gameInt, gameObject } from "./gameStorage.ts";

export type TileDirection = "up" | "down" | "left" | "right";
export type Tile = { id: number; value: number; cell: number };
export type TileSave = { version: 1; tiles: Tile[]; nextId: number; score: number; best: number; moves: number; continued: boolean };
export type TileTransition = { state: TileSave; merged: number[]; retired: Tile[]; spawned: number | null };
export const TILE_SAVE = "same-studio-2048-v1";

function spawn(tiles: Tile[], id: number, random: () => number) {
  const used = new Set(tiles.map(tile => tile.cell));
  const free = Array.from({ length: 16 }, (_, cell) => cell).filter(cell => !used.has(cell));
  const cell = free[Math.floor(random() * free.length)];
  return cell === undefined ? null : { id, cell, value: random() < .9 ? 2 : 4 };
}

export function newTileGame(best = 0, random = Math.random): TileSave {
  const first = spawn([], 1, random)!;
  const second = spawn([first], 2, random)!;
  return { version: 1, tiles: [first, second], nextId: 3, score: 0, best, moves: 0, continued: false };
}

function cellAt(direction: TileDirection, line: number, step: number) {
  switch (direction) {
    case "left": return line * 4 + step;
    case "right": return line * 4 + 3 - step;
    case "up": return step * 4 + line;
    case "down": return (3 - step) * 4 + line;
  }
}

export function slideTiles(tiles: Tile[], direction: TileDirection) {
  const byCell = new Map(tiles.map(tile => [tile.cell, tile]));
  const result: Tile[] = [];
  const merged: number[] = [];
  const retired: Tile[] = [];
  let points = 0;
  let changed = false;
  for (let line = 0; line < 4; line++) {
    const values = Array.from({ length: 4 }, (_, step) => byCell.get(cellAt(direction, line, step))).filter((tile): tile is Tile => Boolean(tile));
    let step = 0;
    for (let i = 0; i < values.length; i++) {
      const tile = values[i];
      const next = values[i + 1];
      const cell = cellAt(direction, line, step++);
      if (next?.value === tile.value) {
        const value = tile.value * 2;
        merged.push(tile.id);
        retired.push({ ...next, cell });
        result.push({ id: tile.id, cell, value });
        points += value;
        changed = true;
        i++;
      } else {
        changed ||= tile.cell !== cell;
        result.push({ ...tile, cell });
      }
    }
  }
  return { tiles: result, points, changed, merged, retired };
}

export function shiftTiles(state: TileSave, direction: TileDirection, random = Math.random): TileTransition {
  const slide = slideTiles(state.tiles, direction);
  if (!slide.changed) return { state, merged: [], retired: [], spawned: null };
  const spawned = spawn(slide.tiles, state.nextId, random);
  const score = state.score + slide.points;
  return {
    state: { ...state, tiles: spawned ? [...slide.tiles, spawned] : slide.tiles, score, best: Math.max(score, state.best), moves: state.moves + 1, nextId: state.nextId + Number(Boolean(spawned)) },
    merged: slide.merged, retired: slide.retired, spawned: spawned?.id ?? null,
  };
}

export function tileOutcome(state: TileSave) {
  if (!state.continued && state.tiles.some(tile => tile.value >= 2048)) return "won";
  return state.tiles.length < 16 || slideTiles(state.tiles, "left").changed || slideTiles(state.tiles, "up").changed ? "playing" : "lost";
}

export function validateTileSave(value: unknown): TileSave | null {
  if (!gameObject(value) || value.version !== 1 || !Array.isArray(value.tiles) || value.tiles.length < 2 || value.tiles.length > 16 || typeof value.continued !== "boolean") return null;
  if (!gameInt(value.moves, 0, 10_000_000) || !gameInt(value.score, 0, Number.MAX_SAFE_INTEGER) || !gameInt(value.best, value.score, Number.MAX_SAFE_INTEGER) || !gameInt(value.nextId, 3, 10_000_003)) return null;
  const ids = new Set<number>();
  const cells = new Set<number>();
  const tiles: Tile[] = [];
  for (const tile of value.tiles) {
    if (!gameObject(tile) || !gameInt(tile.cell, 0, 15) || !gameInt(tile.id, 1, value.nextId - 1) || !gameInt(tile.value, 2, 2 ** 40) || !Number.isInteger(Math.log2(tile.value)) || ids.has(tile.id) || cells.has(tile.cell)) return null;
    ids.add(tile.id);
    cells.add(tile.cell);
    tiles.push({ id: tile.id, value: tile.value, cell: tile.cell });
  }
  const total = tiles.reduce((sum, tile) => sum + tile.value, 0);
  const spawned = value.moves + 2;
  if (value.nextId !== spawned + 1 || total < spawned * 2 || total > spawned * 4 || value.score % 4 || value.best % 4) return null;
  if (value.moves === 0 && (tiles.length !== 2 || value.score !== 0 || tiles.some(tile => tile.value > 4))) return null;
  if (value.continued && !tiles.some(tile => tile.value >= 2048)) return null;
  return { version: 1, tiles, nextId: value.nextId, score: value.score, best: value.best, moves: value.moves, continued: value.continued };
}
