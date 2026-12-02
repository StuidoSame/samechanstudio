import assert from "node:assert/strict";
import test from "node:test";
import { newTileGame, shiftTiles, slideTiles, validateTileSave } from "../app/components/play/games/tileEngine.ts";
import { createTileMotionQueue, planTileMotion, tileSwipe } from "../app/components/play/games/tileMotion.ts";

test("the slide keeps source values, identifies the exact contact, and isolates spawn until the post-move board", () => {
  const before = { ...newTileGame(), tiles: [{ id: 1, cell: 0, value: 2 }, { id: 2, cell: 3, value: 2 }] };
  const transition = shiftTiles(before, "left", () => .85);
  const plan = planTileMotion(before, transition);

  assert.deepEqual(plan.before.tiles.map(tile => [tile.id, tile.cell, tile.value]), [[1, 0, 2], [2, 3, 2]]);
  assert.deepEqual(plan.slides, [{ id: 2, from: 3, to: 0 }]);
  assert.deepEqual(plan.mergeEffects, [{ id: 1, cell: 0, value: 4 }]);
  assert.equal(plan.gained, 4);
  assert.equal(plan.spawned, 3);
  assert.equal(plan.after.tiles.filter(tile => tile.id === 2).length, 0);
  assert.deepEqual(validateTileSave(plan.after)?.tiles.map(tile => tile.id), [1, 3]);
});

test("simultaneous pairs meet at distinct destinations and only the receiving identities remain", () => {
  const before = { ...newTileGame(), moves: 2, nextId: 5, tiles: [0, 1, 2, 3].map(cell => ({ id: cell + 1, cell, value: 2 })) };
  const plan = planTileMotion(before, shiftTiles(before, "left", () => 0));

  assert.deepEqual(plan.slides, [{ id: 2, from: 1, to: 0 }, { id: 3, from: 2, to: 1 }, { id: 4, from: 3, to: 1 }]);
  assert.deepEqual(plan.mergeEffects.map(tile => [tile.id, tile.cell, tile.value]), [[1, 0, 4], [3, 1, 4]]);
  assert.equal(plan.gained, 8);
  assert.equal(plan.after.tiles.length, 3);
});

test("paired movement preserves the established one-merge-per-tile outcomes", () => {
  const rows = [[2, 2, 2, 2], [2, 2, 4, 0], [4, 4, 8, 8], [2, 0, 2, 2]];
  const results = [[4, 4, 0, 0], [4, 4, 0, 0], [8, 16, 0, 0], [4, 2, 0, 0]];
  rows.forEach((row, index) => {
    const tiles = row.flatMap((value, cell) => value ? [{ id: cell + 1, value, cell }] : []);
    const next = slideTiles(tiles, "left");
    assert.deepEqual(Array.from({ length: 4 }, (_, cell) => next.tiles.find(tile => tile.cell === cell)?.value ?? 0), results[index]);
  });
});

test("pending slides are bounded, preserve accepted game order, and can be abandoned while retaining the last valid save", () => {
  const queue = createTileMotionQueue();
  let state = newTileGame(0, () => 0);
  const accepted = [];
  for (const direction of ["down", "right", "up", "left", "down"]) {
    if (queue.full()) continue;
    const next = shiftTiles(state, direction, () => .5);
    if (next.state === state) continue;
    const plan = planTileMotion(state, next);
    queue.add(plan);
    accepted.push(plan);
    state = next.state;
  }

  assert.equal(state.moves, 3);
  assert.ok(queue.full());
  assert.equal(queue.current()?.plan, accepted[0]);
  assert.equal(queue.current()?.compressed, false);
  assert.equal(queue.advance()?.plan, accepted[1]);
  assert.equal(queue.current()?.compressed, true);
  assert.equal(queue.advance()?.plan, accepted[2]);
  queue.clear();
  assert.equal(queue.advance(), null);
  assert.equal(queue.pending(), 0);
  assert.equal(validateTileSave(state)?.moves, 3);
});

test("swipes require a clear direction and meaningful distance at compact and wide board sizes", () => {
  assert.equal(tileSwipe(-50, 4, 320), "left");
  assert.equal(tileSwipe(48, -11, 320), "right");
  assert.equal(tileSwipe(13, -80, 430), "up");
  assert.equal(tileSwipe(-7, 42, 164), "down");
  assert.equal(tileSwipe(31, 30, 164), null);
  assert.equal(tileSwipe(11, 6, 164), null);
  assert.equal(tileSwipe(25, 7, 460), null);
});
