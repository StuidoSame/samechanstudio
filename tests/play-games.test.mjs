import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { readGame, updateGame } from "../app/components/play/games/gameStorage.ts";
import { commitMineBoard, GAME_LEVELS, MINE_CONFIG, MINE_SAVE, mineFlag, mineReveal, neighbors, newMineBoard, newMineSave, selectMineLevel, updateMineSave, validateMineSave } from "../app/components/play/games/minesEngine.ts";
import { commitTileGame, initializeTileGame, loadTileGame, newTileGame, shiftTiles, slideTiles, TILE_SAVE, tileOutcome, validateTileSave } from "../app/components/play/games/tileEngine.ts";
import { newLegacyRhythmSave, validateLegacyRhythmSave } from "../app/components/play/games/rhythmRecords.ts";
import { getGameMessages } from "../app/i18n/gameMessages.ts";

const gameUIFile = new URL("../app/components/play/games/gameUI.tsx", import.meta.url);
const gameUIScript = ts.transpileModule(readFileSync(gameUIFile, "utf8"), {
  fileName: gameUIFile.pathname,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function storageFixture(t, entries) {
  const values = new Map(entries);
  const faults = { read: false, quota: false };
  const writes = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: {
    getItem(key) {
      if (faults.read) throw new DOMException("Synthetic blocked read", "SecurityError");
      return values.get(key) ?? null;
    },
    setItem(key, raw) {
      writes.push(key);
      if (faults.quota) throw new DOMException("Synthetic quota", "QuotaExceededError");
      values.set(key, raw);
    },
  } } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  });
  return { values, faults, writes };
}

function loadGameUI(react = {}, environment = {}) {
  const exports = {};
  runInNewContext(gameUIScript, {
    exports,
    require: name => {
      if (name === "react") return react;
      assert.equal(name, "react/jsx-runtime");
      return {};
    },
    ...environment,
  });
  return exports;
}

test("game dialogs wrap only at the selected focus boundaries and leave IME and result Escape alone", () => {
  const { handleGameDialogKey } = loadGameUI();
  const ownerDocument = { activeElement: null };
  const button = () => ({ focus() { ownerDocument.activeElement = this; } });
  const first = button(), middle = button(), last = button();
  const selector = "button:not(:disabled), select:not(:disabled)";
  const currentTarget = {
    ownerDocument,
    querySelectorAll(value) { assert.equal(value, selector); return [first, middle, last]; },
  };
  let closed = 0;
  function press(key, { reverse = false, composing = false, dismissible = true } = {}) {
    let prevented = false, stopped = false;
    const event = { key, currentTarget, shiftKey: reverse, nativeEvent: { isComposing: composing },
      preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } };
    handleGameDialogKey(event, selector, dismissible ? () => { closed += 1; } : undefined);
    return { prevented, stopped };
  }
  middle.focus();
  assert.equal(press("Tab").prevented, false);
  last.focus();
  assert.equal(press("Tab", { composing: true }).prevented, false);
  assert.equal(press("Tab").prevented, true);
  assert.equal(ownerDocument.activeElement, first);
  assert.equal(press("Tab", { reverse: true }).prevented, true);
  assert.equal(ownerDocument.activeElement, last);
  assert.equal(press("Escape", { dismissible: false }).prevented, false);
  assert.equal(press("Escape", { composing: true }).prevented, false);
  assert.deepEqual(press("Escape"), { prevented: true, stopped: true });
  assert.equal(closed, 1);
});

test("deactivating a game removes listeners and discards its queued visibility refresh", () => {
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), { hidden: false });
  const queued = [], updates = [];
  let setup;
  const { useGameActivity } = loadGameUI({
    useState: initial => [initial, value => updates.push(value)],
    useEffect: effect => { setup = effect; },
  }, { window, document, queueMicrotask: callback => queued.push(callback) });

  assert.equal(useGameActivity(true), true);
  const cleanup = setup();
  assert.equal(queued.length, 1);
  window.dispatchEvent(new Event("blur"));
  assert.deepEqual(updates, [false]);
  cleanup();
  queued[0]();
  window.dispatchEvent(new Event("focus"));
  window.dispatchEvent(new Event("pageshow"));
  document.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("blur"));
  assert.deepEqual(updates, [false]);
});

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test("all four minefields have real dimensions, unique mines and a safe opening neighborhood", () => {
  const shapes = [[9,9,10],[16,16,40],[30,16,99],[36,24,180]];
  GAME_LEVELS.forEach((level, index) => {
    const { columns, rows, mines } = MINE_CONFIG[level];
    assert.deepEqual([columns, rows, mines], shapes[index]);
    for (const first of [0, columns + 1, columns * rows - 1]) {
      const board = mineReveal(newMineBoard(level), first, seeded(333 + index));
      assert.equal(board.cells.length, columns * rows);
      assert.equal(new Set(board.mines).size, mines);
      assert.ok([first, ...neighbors(first, level)].every(cell => !board.mines.includes(cell) && board.cells[cell] === 2));
      for (let i = 0; i < board.cells.length; i++) {
        assert.equal(board.counts[i], neighbors(i, level).filter(cell => board.mines.includes(cell)).length);
      }
    }
  });
});

test("Minesweeper flags protect squares, chords reveal, and each terminal result updates one record", () => {
  const data = newMineSave();
  let board = mineReveal(data.boards.easy, 40, seeded(42));
  const hidden = board.cells.findIndex((cell, index) => cell === 0 && !board.mines.includes(index));
  board = mineFlag(board, hidden);
  assert.equal(mineReveal(board, hidden), board);
  board = mineFlag(board, hidden);
  const center = board.cells.findIndex((cell, index) => cell === 2 && board.counts[index] > 0 && neighbors(index,"easy").some(i => board.cells[i] === 0 && !board.mines.includes(i)));
  assert.ok(center >= 0);
  for (const neighbor of neighbors(center, "easy")) if (board.mines.includes(neighbor)) board = mineFlag(board, neighbor);
  const chord = mineReveal(board, center);
  assert.ok(neighbors(center,"easy").filter(i => !board.mines.includes(i)).every(i => chord.cells[i] === 2));
  const loseIndex = board.mines.find(index => board.cells[index] === 0);
  const lost = mineReveal(board, loseIndex);
  assert.equal(lost.status, "lost");
  assert.equal(lost.exploded, loseIndex);
  const ledger = updateMineSave(updateMineSave(data,board),lost);
  assert.equal(ledger.records.easy.losses, 1);
  assert.equal(updateMineSave(ledger,lost).records.easy.losses, 1);
  for (let i = 0; i < chord.cells.length; i++) if (!chord.mines.includes(i)) board = mineReveal(board,i);
  assert.equal(board.status, "won");
  const winning = updateMineSave(data,{ ...board, elapsed: 12_500 });
  assert.deepEqual(winning.records.easy,{ wins:1,losses:0,best:12_500 });
});

test("minefield save reconstitutes counts and isolates corrupted layouts, sizes and states", () => {
  const board = mineReveal(newMineBoard("expert"),45,seeded(20));
  const data = updateMineSave(newMineSave(),board);
  assert.deepEqual(validateMineSave(JSON.parse(JSON.stringify(data))),data);
  const fix = patch => ({ ...data, boards:{...data.boards,expert:{...board,...patch}} });
  for (const patch of [{ mines: [...board.mines.slice(1), board.mines[1]] }, { mines: [...board.mines.slice(1), board.first] },
    { cells: board.cells.slice(0, -1) }, { status: "won" }]) {
    const corrupt = fix(patch);
    corrupt.level = "unrecognized";
    corrupt.records = { ...data.records, expert: { wins: 9, losses: -1, best: 9500 } };
    assert.deepEqual(validateMineSave(corrupt).boards.expert, newMineBoard("expert"));
    assert.deepEqual(validateMineSave(corrupt).records.expert, { wins: 9, losses: 0, best: 9500 });
    assert.equal(validateMineSave(corrupt).level, "easy");
  }
  assert.deepEqual(validateMineSave(fix({ counts:[1] })).boards.expert.counts,board.counts);
  const badTimer = fix({ elapsed: -1 });
  badTimer.records = { ...data.records, expert: { wins: 2, losses: 1, best: 5000 } };
  assert.deepEqual(validateMineSave(badTimer).boards.expert, newMineBoard("expert"));
  assert.deepEqual(validateMineSave(badTimer).records.expert, badTimer.records.expert);
});

test("minefield writes preserve other levels and an old timer or duplicate finish cannot replace the current round", t => {
  const easy = mineReveal(newMineBoard("easy"), 40, seeded(57));
  const original = updateMineSave(newMineSave(), easy);
  const damaged = { marker: "uninterpretable-board" };
  original.boards.expert = damaged;
  original.records.expert = { wins: 2, losses: 0, best: 30_000 };
  const { values, writes } = storageFixture(t, [[MINE_SAVE, JSON.stringify(original)]]);
  const first = readGame(MINE_SAVE, validateMineSave);
  const old = readGame(MINE_SAVE, validateMineSave);
  const finished = mineReveal({ ...easy, elapsed: 8450 }, easy.mines[0]);
  assert.equal(finished.status, "lost");
  assert.equal(commitMineBoard(first, finished, "play", window.localStorage).save.records.easy.losses, 1);
  assert.equal(commitMineBoard(old, { ...easy, elapsed: 10_000 }, "checkpoint", window.localStorage).conflicted, true);
  assert.equal(commitMineBoard(old, finished, "play", window.localStorage).save.records.easy.losses, 1);
  assert.equal(commitMineBoard(old, newMineBoard("easy"), "reset", window.localStorage).conflicted, true);
  assert.equal(writes.length, 1);
  const selected = selectMineLevel(old, "normal", window.localStorage).save;
  assert.equal(selected.level, "normal");
  assert.deepEqual(selected.boards.easy, finished);
  const normal = mineReveal(selected.boards.normal, 55, seeded(18));
  const updated = commitMineBoard(selected, normal, "play", window.localStorage).save;
  const reset = commitMineBoard(updated, newMineBoard("normal"), "reset", window.localStorage).save;
  assert.deepEqual(reset.boards.easy, finished);
  assert.deepEqual(reset.records.expert, original.records.expert);
  assert.deepEqual(JSON.parse(values.get(MINE_SAVE)).boards.expert, damaged);
});

test("resetting a recovered terminal minefield persists the reconstructed record before removing the board", t => {
  const opened = mineReveal(newMineBoard("easy"), 40, seeded(8));
  const won = { ...opened, status: "won", elapsed: 230, cells: opened.cells.map((_, index) => opened.mines.includes(index) ? 0 : 2) };
  const initial = updateMineSave(newMineSave(), won);
  initial.records.easy = null;
  initial.records.normal = { wins: 3, losses: 1, best: 4200 };
  storageFixture(t, [[MINE_SAVE, JSON.stringify(initial)]]);
  const visible = readGame(MINE_SAVE, validateMineSave);
  assert.deepEqual(visible.records.easy, { wins: 1, losses: 0, best: 230 });
  assert.equal(commitMineBoard(visible, newMineBoard("easy"), "reset", window.localStorage).persisted, true);
  const reopened = readGame(MINE_SAVE, validateMineSave);
  assert.equal(reopened.boards.easy.status, "ready");
  assert.deepEqual(reopened.records.easy, visible.records.easy);
  assert.deepEqual(reopened.records.normal, initial.records.normal);
});

const tiles = (values, coordinates = values.map((_,index)=>index)) => values.flatMap((value,index)=>value?[{id:index+1,value,cell:coordinates[index]}]:[]);
const aligned = (items, coordinates) => coordinates.map(cell=>items.find(tile=>tile.cell===cell)?.value??0);

test("the number puzzle merges each pair once and keeps destination tile identity", () => {
  const examples = [[[2,2,2,2],[4,4,0,0]],[[2,2,4,0],[4,4,0,0]],[[4,4,8,8],[8,16,0,0]],[[2,0,2,2],[4,2,0,0]]];
  for (const [row, expected] of examples) {
    const moved = slideTiles(tiles(row),"left");
    assert.deepEqual(aligned(moved.tiles,[0,1,2,3]),expected);
    assert.equal(moved.tiles[0].id,1);
  }
  const moved = slideTiles(tiles([2,2,4,4]),"right");
  assert.deepEqual(aligned(moved.tiles,[0,1,2,3]),[0,0,4,8]);
  assert.deepEqual(moved.retired.map(item=>item.cell),[3,2]);
  const column = tiles([2,2,4,4],[0,4,8,12]);
  assert.deepEqual(aligned(slideTiles(column,"up").tiles,[0,4,8,12]),[4,8,0,0]);
  assert.deepEqual(aligned(slideTiles(column,"down").tiles,[0,4,8,12]),[0,0,4,8]);
});

test("number puzzle spawns once after a valid move and persists best, victory and loss correctly", () => {
  const base = newTileGame(0,()=>0);
  assert.equal(base.tiles.length,2);
  const moved = shiftTiles(base,"left",()=>.99);
  assert.equal(moved.state.score,4);
  assert.equal(moved.state.best,4);
  assert.equal(moved.state.moves,1);
  assert.equal(moved.state.tiles.find(tile=>tile.id===moved.spawned).value,4);
  const noOp = {...base,tiles:tiles([2,4])};
  assert.equal(shiftTiles(noOp,"left",()=>assert.fail("random called on no-op")).state,noOp);
  const winning = shiftTiles({...base,tiles:tiles([1024,1024])},"left",()=>0).state;
  assert.equal(tileOutcome(winning),"won");
  assert.equal(tileOutcome({...winning,continued:true}),"playing");
  const blocked = {...base,tiles:tiles(Array.from({length:16},(_,i)=>(Math.floor(i/4)+i%4)%2===0?2:4))};
  assert.equal(tileOutcome(blocked),"lost");
  assert.deepEqual(validateTileSave(JSON.parse(JSON.stringify(moved.state))),moved.state);
  assert.equal(validateTileSave({...moved.state,tiles:[moved.state.tiles[0],moved.state.tiles[0]]}),null);
  assert.equal(validateTileSave({...moved.state,tiles:[{...moved.state.tiles[0],value:6},moved.state.tiles[1]]}),null);
  assert.equal(validateTileSave({...moved.state,best:0}).best,moved.state.score);
  assert.equal(validateTileSave({...moved.state,moves:100}),null);
  assert.equal(validateTileSave({...moved.state,score:3}),null);
});

test("2048 recovers stable IDs and best separately and merges a newer best into an old tab's committed board", t => {
  const current = shiftTiles(newTileGame(36, () => 0), "left", () => .99).state;
  const damaged = { ...current, nextId: -1, tiles: current.tiles.map(tile => ({ ...tile, id: 999 })) };
  const starting = JSON.stringify(damaged);
  const { values, writes } = storageFixture(t, [[TILE_SAVE, starting]]);
  const recovered = loadTileGame();
  initializeTileGame(recovered, window.localStorage);
  assert.equal(writes.length, 0);
  assert.equal(values.get(TILE_SAVE), starting);
  assert.deepEqual(recovered.tiles.map(({ cell, value }) => ({ cell, value })), current.tiles.map(({ cell, value }) => ({ cell, value })));
  assert.deepEqual(recovered.tiles.map(tile => tile.id), [1, 2]);
  assert.equal(recovered.nextId, current.nextId);
  values.set(TILE_SAVE, JSON.stringify({ ...current, best: 120 }));
  const moved = shiftTiles(recovered, "down", () => .43).state;
  assert.ok(moved.moves > recovered.moves);
  const committed = commitTileGame(recovered, moved, window.localStorage).state;
  assert.equal(committed.best, 120);
  assert.deepEqual(loadTileGame(), committed);
  const newerBytes = values.get(TILE_SAVE);
  const stale = commitTileGame(recovered, shiftTiles(recovered, "right", () => .2).state, window.localStorage);
  assert.equal(stale.conflicted, true);
  assert.deepEqual(stale.state, committed);
  assert.equal(values.get(TILE_SAVE), newerBytes);
  const reset = commitTileGame(committed, newTileGame(recovered.best, () => .3), window.localStorage).state;
  assert.equal(reset.moves, 0);
  assert.equal(reset.best, committed.best);
  const corruptBoard = JSON.stringify({ ...current, tiles: [], best: 108 });
  values.set(TILE_SAVE, corruptBoard);
  assert.equal(loadTileGame().best, 108);
  initializeTileGame(loadTileGame(), window.localStorage);
  assert.equal(values.get(TILE_SAVE), corruptBoard);
});

test("game storage distinguishes a missing value from corrupt bytes, future versions, read failures and quota", t => {
  const { values, faults, writes } = storageFixture(t, []);
  const initial = newTileGame(20, () => 0);
  const update = () => updateGame(TILE_SAVE, validateTileSave, () => initial, undefined, window.localStorage);
  for (const raw of ["", "{", "null", JSON.stringify({ version: 2 }), "x".repeat(250_001)]) {
    values.set(TILE_SAVE, raw);
    initializeTileGame(initial, window.localStorage);
    assert.deepEqual(update(), { value: initial, persisted: false });
    assert.equal(values.get(TILE_SAVE), raw);
  }
  const current = JSON.stringify(newTileGame(52, () => 0));
  values.set(TILE_SAVE, current);
  faults.read = true;
  assert.deepEqual(update(), { value: initial, persisted: false });
  assert.equal(writes.length, 0);
  assert.equal(values.get(TILE_SAVE), current);
  faults.read = false;
  faults.quota = true;
  assert.deepEqual(update(), { value: initial, persisted: false });
  assert.equal(writes.length, 1);
  assert.equal(values.get(TILE_SAVE), current);
  faults.quota = false;
  values.delete(TILE_SAVE);
  initializeTileGame(initial, window.localStorage);
  assert.equal(writes.length, 2);
  assert.deepEqual(loadTileGame(), initial);
});

test("Rhythm save validates record limits and preserves preferences when the chart version changes", () => {
  const save=newLegacyRhythmSave();
  assert.deepEqual(validateLegacyRhythmSave(save),save);
  assert.deepEqual(validateLegacyRhythmSave({...save,settings:{...save.settings,offset:151}}),save);
  const old={...save,chartVersion:0,settings:{...save.settings,volume:30},records:{...save.records,easy:{points:500,accuracy:80,combo:5,plays:10,grade:"B"}}};
  assert.equal(validateLegacyRhythmSave(old).settings.volume,30);
  assert.equal(validateLegacyRhythmSave(old).records.easy.plays,0);
  assert.equal(validateLegacyRhythmSave({...old,chartVersion:1,records:{...old.records,easy:{...old.records.easy,grade:"S"}}}).records.easy.plays,0);
  const accuracy=500/5200*100;
  const current={...save,records:{...save.records,easy:{points:500,accuracy,combo:5,plays:1,grade:"D"}}};
  assert.deepEqual(validateLegacyRhythmSave(current),current);
  assert.equal(validateLegacyRhythmSave({...current,records:{...current.records,easy:{...current.records.easy,plays:0}}}).records.easy.points,0);
});

test("five game catalogs have matching labels, map placeholders and the agreed difficulty terms", () => {
  for (const locale of ["ko","en","ja","zh-CN","zh-TW"]) {
    const copy=getGameMessages(locale);
    assert.deepEqual(Object.keys(copy.games),["minesweeper","game-2048","rhythm"]);
    assert.deepEqual(Object.keys(copy.levels),GAME_LEVELS);
    assert.deepEqual(copy.mines.cell.match(/\{\w+\}/g),["{row}","{column}"]);
    assert.match(copy.mines.revealed,/\{count\}/);
    for (const value of Object.values(copy.rhythm)) assert.ok(value.trim());
  }
});
