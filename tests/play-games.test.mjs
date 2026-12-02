import assert from "node:assert/strict";
import test from "node:test";
import { GAME_LEVELS, MINE_CONFIG, mineFlag, mineReveal, neighbors, newMineBoard, newMineSave, updateMineSave, validateMineSave } from "../app/components/play/games/minesEngine.ts";
import { newTileGame, shiftTiles, slideTiles, tileOutcome, validateTileSave } from "../app/components/play/games/tileEngine.ts";
import { addJudgment, emptyRhythmScore, newRhythmSave, rhythmChart, rhythmGrade, rhythmJudgment, rhythmMatch, validateRhythmSave } from "../app/components/play/games/rhythmEngine.ts";
import { getGameMessages } from "../app/i18n/gameMessages.ts";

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

test("minefield save reconstitutes counts and rejects corrupted layouts, sizes and states", () => {
  const board = mineReveal(newMineBoard("expert"),45,seeded(20));
  const data = updateMineSave(newMineSave(),board);
  assert.deepEqual(validateMineSave(JSON.parse(JSON.stringify(data))),data);
  const fix = patch => ({ ...data, boards:{...data.boards,expert:{...board,...patch}} });
  assert.equal(validateMineSave(fix({ mines:[...board.mines.slice(1),board.mines[1]] })),null);
  assert.equal(validateMineSave(fix({ mines:[...board.mines.slice(1),board.first] })),null);
  assert.equal(validateMineSave(fix({ cells:board.cells.slice(0,-1) })),null);
  assert.equal(validateMineSave(fix({ status:"won" })),null);
  assert.deepEqual(validateMineSave(fix({ counts:[1] })).boards.expert.counts,board.counts);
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
  assert.equal(validateTileSave({...moved.state,best:0}),null);
  assert.equal(validateTileSave({...moved.state,moves:100}),null);
  assert.equal(validateTileSave({...moved.state,score:3}),null);
});

test("authored rhythm charts are unique, musical, and increase density and chord complexity", () => {
  const counts=[];
  for (const [index,level] of GAME_LEVELS.entries()) {
    const chart=rhythmChart(level);
    counts.push(chart.notes.length);
    assert.equal(chart.bpm,[90,120,150,180][index]);
    assert.equal(new Set(chart.notes.map(note=>`${note.lane}:${note.time}`)).size,chart.notes.length);
    assert.ok(chart.notes.every((note,i)=>note.time>0&&note.time<chart.duration&&note.id===i&&Number.isInteger(Number((note.time/chart.step).toFixed(7)))));
    assert.ok(chart.notes.every((note,i)=>i===0||note.time>=chart.notes[i-1].time));
    const chord=Math.max(...chart.notes.map(note=>chart.notes.filter(other=>other.time===note.time).length));
    assert.equal(chord,[1,2,2,3][index]);
  }
  assert.ok(counts.every((count,i)=>i===0||count>counts[i-1]));
});

test("rhythm score honors exact window boundaries and separates wrong-lane taps from note counts", () => {
  assert.deepEqual([0,.045,.04501,-.09,.09001,.14,-.14001].map(rhythmJudgment),["perfect","perfect","great","great","good","good","miss"]);
  const chord=[{id:0,lane:0,time:2},{id:1,lane:1,time:2},{id:2,lane:0,time:2.12}];
  assert.equal(rhythmMatch(0,2.1,chord,new Map()).id,2);
  assert.equal(rhythmMatch(0,2.1,chord,new Map([[2,"perfect"]])).id,0);
  assert.equal(rhythmMatch(1,2,chord,new Map()).id,1);
  assert.equal(rhythmMatch(3,2,chord,new Map()),undefined);
  const initial = ["perfect","great","good"].reduce((score,hit)=>addJudgment(score,hit),emptyRhythmScore());
  const wrong = addJudgment(initial,"miss",false);
  assert.equal(wrong.combo,0);
  assert.equal(wrong.counts.miss,0);
  const result = addJudgment(wrong,"miss");
  assert.deepEqual(result,{points:215,combo:0,best:3,counts:{perfect:1,great:1,good:1,miss:1}});
  assert.deepEqual([100,95,94.99,90,80,70,69.99].map(rhythmGrade),["S","S","A","A","B","C","D"]);
});

test("Rhythm save validates record limits and preserves preferences when the chart version changes", () => {
  const save=newRhythmSave();
  assert.deepEqual(validateRhythmSave(save),save);
  assert.equal(validateRhythmSave({...save,settings:{...save.settings,offset:151}}),null);
  const old={...save,chartVersion:0,settings:{...save.settings,volume:30},records:{...save.records,easy:{points:500,accuracy:80,combo:5,plays:10,grade:"B"}}};
  assert.equal(validateRhythmSave(old).settings.volume,30);
  assert.equal(validateRhythmSave(old).records.easy.plays,0);
  assert.equal(validateRhythmSave({...old,chartVersion:1,records:{...old.records,easy:{...old.records.easy,grade:"S"}}}),null);
  const accuracy=500/5200*100;
  const current={...save,records:{...save.records,easy:{points:500,accuracy,combo:5,plays:1,grade:"D"}}};
  assert.deepEqual(validateRhythmSave(current),current);
  assert.equal(validateRhythmSave({...current,records:{...current.records,easy:{...current.records.easy,plays:0}}}),null);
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
