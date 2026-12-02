import { gameInt, gameObject } from "./gameStorage.ts";
import { GAME_LEVELS, type GameLevel } from "./minesEngine.ts";

export type Lane = 0 | 1 | 2 | 3;
export type RhythmNote = { id: number; lane: Lane; time: number };
export type Judgment = "perfect" | "great" | "good" | "miss";
export const RHYTHM_POINTS: Record<Judgment, number> = { perfect: 100, great: 75, good: 40, miss: 0 };
export const RHYTHM_WINDOWS = { perfect: .045, great: .09, good: .14 };
export const RHYTHM_VERSION = 1;

// Authored one-bar call and response patterns on a sixteenth-note grid.
// A token with multiple lane numbers is a chord. A dot is a rest.
const PHRASING: Record<GameLevel, { bpm: number; phrases: string[]; form: number[] }> = {
  easy: {
    bpm: 90,
    phrases: [
      "1 . . . 2 . . . 3 . . . 4 . . .",
      "4 . . . 3 . . . 2 . 3 . 1 . . .",
      "1 . . . 3 . . . 2 . . . 4 . 3 .",
      "2 . . . 1 . . . 4 . . . . . . .",
    ],
    form: [0, 1, 0, 2, 1, 2, 0, 3, 2, 1, 0, 3],
  },
  normal: {
    bpm: 120,
    phrases: [
      "1 . 2 . 3 . 4 . 14 . 3 . 2 . 4 .",
      "2 . 4 . 1 . 3 . 23 . 1 . 4 . . .",
      "3 . 1 . 4 . 2 . 13 . 2 . 24 . 3 .",
      "14 . . . 2 . 3 . 24 . 1 . . . . .",
    ],
    form: [0, 1, 0, 2, 1, 2, 0, 3, 2, 1, 0, 2, 0, 1, 2, 3],
  },
  hard: {
    bpm: 150,
    phrases: [
      "14 . 2 3 1 . 4 . 23 . 4 2 3 . 1 .",
      "24 1 3 . 2 . 14 . 3 1 4 . 2 . . .",
      "13 . 4 2 3 1 24 . 1 . 2 4 3 . 14 .",
      "23 . 4 . 12 3 4 . 14 . 2 . . . . .",
    ],
    form: [0, 1, 0, 2, 1, 2, 0, 3, 2, 1, 0, 2, 0, 1, 2, 3, 0, 2, 1, 3],
  },
  expert: {
    bpm: 180,
    phrases: [
      "14 2 3 1 24 3 1 . 13 4 2 3 14 2 4 .",
      "23 1 4 2 34 1 3 . 24 1 3 2 13 4 2 .",
      "124 3 1 4 23 1 4 2 134 2 3 1 24 3 1 .",
      "13 2 4 . 124 3 2 4 23 1 4 . 14 . . .",
    ],
    form: [0, 1, 0, 2, 1, 2, 0, 3, 2, 1, 0, 2, 0, 1, 2, 3, 0, 2, 1, 2, 1, 0, 2, 3],
  },
};

export function rhythmChart(level: GameLevel) {
  const { bpm, phrases, form } = PHRASING[level];
  const step = 60 / bpm / 4;
  const notes: RhythmNote[] = [];
  // One musical bar precedes the chart so the first pattern is visible before it arrives.
  for (const [bar, phrase] of form.entries()) {
    for (const [beat, token] of phrases[phrase].split(" ").entries()) {
      if (token === ".") continue;
      for (const lane of token) notes.push({ id: notes.length, lane: (Number(lane) - 1) as Lane, time: ((bar + 1) * 16 + beat) * step });
    }
  }
  return { level, bpm, notes, step, duration: (form.length + 1) * 16 * step };
}

export function rhythmJudgment(delta: number): Judgment {
  const absolute = Math.abs(delta);
  // Sub-microsecond precision avoids binary float noise around exact boundaries.
  if (absolute <= RHYTHM_WINDOWS.perfect + 1e-7) return "perfect";
  if (absolute <= RHYTHM_WINDOWS.great + 1e-7) return "great";
  return absolute <= RHYTHM_WINDOWS.good + 1e-7 ? "good" : "miss";
}

export function rhythmMatch(lane: Lane, time: number, notes: RhythmNote[], judged: ReadonlyMap<number, Judgment>) {
  let nearest: RhythmNote | undefined;
  let distance = RHYTHM_WINDOWS.good + 1e-7;
  for (const note of notes) {
    if (note.time > time + RHYTHM_WINDOWS.good + 1e-7) break;
    const delta = Math.abs(note.time - time);
    if (note.lane === lane && !judged.has(note.id) && delta <= distance && (!nearest || delta < distance)) {
      nearest = note;
      distance = delta;
    }
  }
  return nearest;
}

export type RhythmScore = { points: number; combo: number; best: number; counts: Record<Judgment, number> };
export function emptyRhythmScore(): RhythmScore {
  return { points: 0, combo: 0, best: 0, counts: { perfect: 0, great: 0, good: 0, miss: 0 } };
}

export function addJudgment(score: RhythmScore, judgment: Judgment, note = true): RhythmScore {
  const combo = judgment === "miss" ? 0 : score.combo + 1;
  return { points: score.points + RHYTHM_POINTS[judgment], combo, best: Math.max(score.best, combo), counts: note ? { ...score.counts, [judgment]: score.counts[judgment] + 1 } : score.counts };
}

export function rhythmGrade(percentage: number) {
  if (percentage >= 95) return "S";
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "B";
  return percentage >= 70 ? "C" : "D";
}

type RhythmRecord = { points: number; accuracy: number; combo: number; plays: number; grade: string };
export type RhythmSave = {
  version: 1; chartVersion: 1; level: GameLevel;
  settings: { volume: number; music: number; hits: number; muted: boolean; speed: number; offset: number; guide: boolean };
  records: Record<GameLevel, RhythmRecord>;
};
export const RHYTHM_SAVE = "same-studio-rhythm-v1";

export function newRhythmSave(): RhythmSave {
  const records = Object.fromEntries(GAME_LEVELS.map(level => [level, { points: 0, accuracy: 0, combo: 0, plays: 0, grade: "D" }])) as RhythmSave["records"];
  return { version: 1, chartVersion: RHYTHM_VERSION, level: "easy", settings: { volume: 70, music: 64, hits: 50, muted: false, speed: 2, offset: 0, guide: true }, records };
}

export function validateRhythmSave(value: unknown): RhythmSave | null {
  if (!gameObject(value) || value.version !== 1 || !GAME_LEVELS.includes(value.level as GameLevel) || !gameObject(value.settings) || !gameObject(value.records)) return null;
  const { volume, music, hits, muted, speed, offset, guide } = value.settings;
  if (!gameInt(volume, 0, 100) || !gameInt(music, 0, 100) || !gameInt(hits, 0, 100) || typeof muted !== "boolean" || !gameInt(speed, 1, 4) || !gameInt(offset, -150, 150) || typeof guide !== "boolean") return null;
  const clean = { ...newRhythmSave(), level: value.level as GameLevel, settings: { volume, music, hits, muted, speed, offset, guide } };
  if (value.chartVersion !== RHYTHM_VERSION) return clean;
  for (const level of GAME_LEVELS) {
    const record = value.records[level];
    const count = rhythmChart(level).notes.length;
    if (!gameObject(record) || !gameInt(record.points, 0, count * 100) || !gameInt(record.combo, 0, count) || !gameInt(record.plays, 0, 1_000_000) || typeof record.accuracy !== "number" || !Number.isFinite(record.accuracy)) return null;
    if (record.points % 5 || record.combo * 40 > record.points || (record.plays === 0 && record.points > 0)) return null;
    const accuracy = record.points / (count * 100) * 100;
    if (Math.abs(record.accuracy - accuracy) > 1e-7 || record.grade !== rhythmGrade(accuracy)) return null;
    clean.records[level] = { points: record.points, combo: record.combo, plays: record.plays, accuracy: record.accuracy, grade: rhythmGrade(record.accuracy) };
  }
  return clean;
}
