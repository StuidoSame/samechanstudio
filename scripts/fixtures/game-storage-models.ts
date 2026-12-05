import { editDrumRecording, DRUM_STORAGE, parseDrumSave, persistDrumPatch, readDrumRecordingState } from "../../app/components/play/drum/drumModel.ts";
import { editGameRaw } from "../../app/components/play/games/gameStorage.ts";
import { commitMineBoard, mineReveal, MINE_SAVE, newMineBoard, newMineSave, type MineBoard, type MineSave } from "../../app/components/play/games/minesEngine.ts";
import { commitRhythmPopSave, newRhythmPopSave, recordRhythmResult, RHYTHM_POP_SAVE } from "../../app/components/play/games/rhythmRecords.ts";
import { getRhythmChart } from "../../app/components/play/games/rhythmSongs.ts";
import { commitTileGame, shiftTiles, TILE_SAVE, type TileSave } from "../../app/components/play/games/tileEngine.ts";

export type Model = "tile" | "mines" | "rhythm" | "drum";

const tile: TileSave = { version: 1, tiles: [{ id: 1, cell: 0, value: 2 }, { id: 2, cell: 3, value: 2 }], nextId: 3, score: 0, best: 0, moves: 0, continued: false };
const mines = newMineSave();
const rhythm = newRhythmPopSave();
const drum = parseDrumSave(null);

export const modelKeys = { tile: TILE_SAVE, mines: MINE_SAVE, rhythm: RHYTHM_POP_SAVE, drum: DRUM_STORAGE };
export const modelSeeds = { tile, mines, rhythm, drum };

export function modelOperation(model: Model, index: number, side: number, variant: string, raw: string | null) {
  if (model === "tile") {
    return editGameRaw(TILE_SAVE, raw, storage => commitTileGame(tile, shiftTiles(tile, side ? "down" : "left", () => .5).state, storage));
  }
  if (model === "mines") {
    const level = variant === "progress" && side ? "normal" : "easy";
    const playing = { ...mineReveal(newMineBoard(level), 0, () => side ? .51 : .13), round: (index * 2 + side + 1).toString(16).padStart(32, "0") };
    if (variant === "progress") return editGameRaw(MINE_SAVE, raw, storage => commitMineBoard(mines, playing, "play", storage));
    const base: MineSave = { ...mines, boards: { ...mines.boards, [level]: playing } };
    const outcome = variant === "win" ? playing.cells.reduce<MineBoard>((board, _, cell) => board.mines.includes(cell) ? board : mineReveal(board, cell), playing)
      : mineReveal(playing, playing.mines[0]);
    return editGameRaw(MINE_SAVE, raw, storage => commitMineBoard(base, { ...outcome, elapsed: side ? 123 : 321 }, "play", storage));
  }
  if (model === "rhythm") {
    const chart = getRhythmChart(variant === "separate" && side ? "neon-drive" : "candy-rush", "easy");
    return editGameRaw(RHYTHM_POP_SAVE, raw, storage => commitRhythmPopSave(rhythm, latest => recordRhythmResult(latest, chart,
      { points: side ? 0 : 100000, combo: 0, best: side ? 0 : chart.notes.length, counts: { perfect: 0, great: 0, good: 0, miss: 0 } }, side ? 0 : 100).save, storage));
  }
  if (variant === "take") {
    return editDrumRecording(raw, { recording: { duration: 700, events: [{ instrument: side ? "snare" : "kick", at: 300, velocity: .7 }] },
      expected: readDrumRecordingState(null)!, revision: (index * 2 + side + 1).toString(16).padStart(32, "0") });
  }
  return editGameRaw(DRUM_STORAGE, raw, storage => persistDrumPatch(storage, side ? { settings: { bpm: 146 } } : { settings: { master: .31 } }, null));
}
