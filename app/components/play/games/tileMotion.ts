import type { TileDirection, TileSave, TileTransition } from "./tileEngine.ts";

export const TILE_MOTION = { slide: 160, queuedSlide: 112, merge: 142, spawn: 150, score: 146, pendingLimit: 2 } as const;

export function planTileMotion(before: TileSave, transition: TileTransition) {
  const { state: after, merged, retired, spawned } = transition;
  const destinations = new Map([...after.tiles, ...retired].map(tile => [tile.id, tile.cell]));
  const slides = before.tiles.flatMap(({ id, cell }) => {
    const destination = destinations.get(id);
    return destination === undefined || cell === destination ? [] : [{ id, from: cell, to: destination }];
  });
  const mergeEffects = after.tiles.filter(tile => merged.includes(tile.id));
  return { before, after, slides, mergeEffects, spawned, gained: after.score - before.score };
}

export type TileMotionPlan = ReturnType<typeof planTileMotion>;

export function tileTransform(cell: number) {
  const offset = (index: number) => index ? `calc(${index * 100}% + ${index} * var(--tile-gap))` : "0px";
  return `translate3d(${offset(cell % 4)}, ${offset(Math.floor(cell / 4))}, 0px)`;
}

export function tileSwipe(dx: number, dy: number, size: number): TileDirection | null {
  const horizontal = Math.abs(dx);
  const vertical = Math.abs(dy);
  const major = Math.max(horizontal, vertical);
  if (major < Math.min(30, Math.max(18, size * .07)) || major < Math.min(horizontal, vertical) * 1.3) return null;
  if (horizontal > vertical) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

type TileQueueEntry = { plan: TileMotionPlan; compressed: boolean };

/** The engine owns accepted moves. This queue only limits how far the picture can trail them. */
export function createTileMotionQueue() {
  let current: TileQueueEntry | null = null;
  const pending: TileQueueEntry[] = [];
  return {
    current: () => current,
    pending: () => pending.length,
    full: () => pending.length >= TILE_MOTION.pendingLimit,
    add(plan: TileMotionPlan) {
      if (current === null) return current = { plan, compressed: false };
      if (pending.length < TILE_MOTION.pendingLimit) pending.push({ plan, compressed: true });
      return null;
    },
    advance() {
      current = pending.shift() ?? null;
      return current;
    },
    clear() { current = null; pending.length = 0; },
  };
}
