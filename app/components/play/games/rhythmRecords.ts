import { gameInt, gameObject, readGame, saveGame } from "./gameStorage.ts";
import { GAME_LEVELS, type GameLevel } from "./minesEngine.ts";
import { rhythmGrade, RHYTHM_SCORING_VERSION, type RhythmGrade, type RhythmScore } from "./rhythmEngine.ts";
import { getRhythmChart, RHYTHM_SONGS, type RhythmChart, type RhythmSongId } from "./rhythmSongs.ts";

export const RHYTHM_SPEEDS = [.75, 1, 1.25, 1.5, 1.75, 2] as const;
export const RHYTHM_POP_SAVE = "same-studio-rhythm-v2";
export const RHYTHM_LEGACY_SAVE = "same-studio-rhythm-v1";
const MAX_PLAYS = 1_000_000;
const LEGACY_COUNTS: Record<GameLevel, number> = { easy: 52, normal: 141, hard: 241, expert: 450 };

export type RhythmSettings = {
  volume: number;
  music: number;
  hits: number;
  muted: boolean;
  speed: number;
  offset: number;
  guide: boolean;
};
export type RhythmRecord = { points: number; accuracy: number; combo: number; plays: number; grade: RhythmGrade };
export type LegacyRhythmSave = {
  version: 1;
  chartVersion: 1;
  level: GameLevel;
  settings: RhythmSettings;
  records: Record<GameLevel, RhythmRecord>;
};
export type RhythmPopSave = {
  version: 2;
  songId: RhythmSongId;
  level: GameLevel;
  settings: RhythmSettings;
  records: Record<string, RhythmRecord>;
  legacy: LegacyRhythmSave | null;
};
export type RhythmResult = {
  songId: RhythmSongId;
  level: GameLevel;
  score: RhythmScore;
  total: number;
  accuracy: number;
  grade: RhythmGrade;
  best: boolean;
};

const DEFAULT_SETTINGS: RhythmSettings = { volume: 70, music: 64, hits: 50, muted: false, speed: 1, offset: 0, guide: true };
const EMPTY_RECORD: RhythmRecord = { points: 0, accuracy: 0, combo: 0, plays: 0, grade: "D" };

function validateSettings(value: unknown, legacy = false): RhythmSettings | null {
  if (!gameObject(value)) return null;
  const { volume, music, hits, muted, speed, offset, guide } = value;
  const limit = legacy ? 150 : 200;
  if (!gameInt(volume, 0, 100) || !gameInt(music, 0, 100) || !gameInt(hits, 0, 100)
    || typeof muted !== "boolean" || typeof guide !== "boolean" || !gameInt(offset, -limit, limit)
    || typeof speed !== "number" || !(legacy ? gameInt(speed, 1, 4) : RHYTHM_SPEEDS.some(multiplier => multiplier === speed))) return null;
  return { volume, music, hits, muted, speed, offset, guide };
}

export function newLegacyRhythmSave(): LegacyRhythmSave {
  const records = Object.fromEntries(GAME_LEVELS.map(level => [level, { ...EMPTY_RECORD }])) as LegacyRhythmSave["records"];
  return { version: 1, chartVersion: 1, level: "easy", settings: { ...DEFAULT_SETTINGS, speed: 2 }, records };
}

export function validateLegacyRhythmSave(value: unknown): LegacyRhythmSave | null {
  if (!gameObject(value) || value.version !== 1 || !GAME_LEVELS.some(level => level === value.level) || !gameObject(value.records)) return null;
  const settings = validateSettings(value.settings, true);
  if (!settings) return null;
  const clean = { ...newLegacyRhythmSave(), level: value.level as GameLevel, settings };
  if (value.chartVersion !== 1) return clean;
  for (const level of GAME_LEVELS) {
    const record = value.records[level];
    const count = LEGACY_COUNTS[level];
    if (!gameObject(record) || !gameInt(record.points, 0, count * 100) || !gameInt(record.combo, 0, count)
      || !gameInt(record.plays, 0, MAX_PLAYS) || typeof record.accuracy !== "number" || !Number.isFinite(record.accuracy)) return null;
    if (record.points % 5 || record.combo * 40 > record.points || (record.plays === 0 && record.points > 0)) return null;
    const accuracy = record.points / count;
    if (Math.abs(record.accuracy - accuracy) > 1e-7 || record.grade !== rhythmGrade(record.accuracy)) return null;
    clean.records[level] = { points: record.points, accuracy: record.accuracy, combo: record.combo, plays: record.plays, grade: rhythmGrade(record.accuracy) };
  }
  return clean;
}

export function newRhythmPopSave(legacy: LegacyRhythmSave | null = null): RhythmPopSave {
  const oldSpeed = [.75, 1, 1.25, 1.75];
  const settings = legacy ? { ...legacy.settings, speed: oldSpeed[legacy.settings.speed - 1] } : { ...DEFAULT_SETTINGS };
  return { version: 2, songId: RHYTHM_SONGS[0].id, level: legacy?.level ?? "easy", settings, records: {}, legacy };
}

export function rhythmRecordKey(chart: RhythmChart) {
  return `${chart.songId}:${chart.level}:chart${chart.version}:score${RHYTHM_SCORING_VERSION}`;
}

export function getRhythmRecord(save: RhythmPopSave, chart: RhythmChart): RhythmRecord | null {
  return save.records[rhythmRecordKey(chart)] ?? null;
}

function validateRecord(value: unknown): RhythmRecord | null {
  if (!gameObject(value) || !gameInt(value.points, 0, 100_000) || !gameInt(value.combo, 0, 10_000)
    || !gameInt(value.plays, 1, MAX_PLAYS) || typeof value.accuracy !== "number" || !Number.isFinite(value.accuracy)
    || value.accuracy < 0 || value.accuracy > 100 || value.points !== Math.round(1000 * value.accuracy)
    || value.grade !== rhythmGrade(value.accuracy)) return null;
  return { points: value.points, accuracy: value.accuracy, combo: value.combo, plays: value.plays, grade: rhythmGrade(value.accuracy) };
}

export function validateRhythmPopSave(value: unknown, legacyFallback: LegacyRhythmSave | null = null): RhythmPopSave | null {
  if (!gameObject(value) || value.version !== 2) return null;
  const legacy = validateLegacyRhythmSave(value.legacy) ?? legacyFallback;
  const defaults = newRhythmPopSave(legacy);
  const raw = gameObject(value.settings) ? value.settings : {};
  const settings: RhythmSettings = {
    volume: gameInt(raw.volume, 0, 100) ? raw.volume : defaults.settings.volume,
    music: gameInt(raw.music, 0, 100) ? raw.music : defaults.settings.music,
    hits: gameInt(raw.hits, 0, 100) ? raw.hits : defaults.settings.hits,
    muted: typeof raw.muted === "boolean" ? raw.muted : defaults.settings.muted,
    speed: RHYTHM_SPEEDS.find(speed => speed === raw.speed) ?? defaults.settings.speed,
    offset: gameInt(raw.offset, -200, 200) ? raw.offset : defaults.settings.offset,
    guide: typeof raw.guide === "boolean" ? raw.guide : defaults.settings.guide,
  };
  const records: RhythmPopSave["records"] = {};
  const validKey = /^(candy-rush|neon-drive|pixel-party|hypernova):(easy|normal|hard|expert):chart[1-9]\d{0,5}:score[1-9]\d{0,5}$/;
  for (const [key, record] of Object.entries(gameObject(value.records) ? value.records : {})) {
    const parts = validKey.exec(key);
    if (!parts) continue;
    const validated = validateRecord(record);
    if (!validated) continue;
    const current = getRhythmChart(parts[1] as RhythmSongId, parts[2] as GameLevel);
    if (rhythmRecordKey(current) === key && validated.combo > current.notes.length) continue;
    records[key] = validated;
  }
  const songId = RHYTHM_SONGS.find(song => song.id === value.songId)?.id ?? defaults.songId;
  const level = GAME_LEVELS.find(level => level === value.level) ?? defaults.level;
  return { version: 2, songId, level, settings, records, legacy };
}

export function loadRhythmPopSave() {
  const legacy = readGame(RHYTHM_LEGACY_SAVE, validateLegacyRhythmSave);
  return readGame(RHYTHM_POP_SAVE, value => validateRhythmPopSave(value, legacy)) ?? newRhythmPopSave(legacy);
}

function saveRhythmPopSave(save: RhythmPopSave) {
  // If an older client sees data written by a newer schema, leave it intact.
  const unsupported = readGame(RHYTHM_POP_SAVE, value => gameObject(value) && typeof value.version === "number" && value.version !== 2);
  if (!unsupported) saveGame(RHYTHM_POP_SAVE, save);
}

export function commitRhythmPopSave(current: RhythmPopSave, update: (latest: RhythmPopSave) => RhythmPopSave) {
  // Refresh just before writing so another tab's finished game is not lost
  // when this tab saves a selection or finishes a previously opened run.
  const latest = readGame(RHYTHM_POP_SAVE, value => validateRhythmPopSave(value, current.legacy)) ?? current;
  const next = update(latest);
  saveRhythmPopSave(next);
  return next;
}

export function recordRhythmResult(save: RhythmPopSave, chart: RhythmChart, score: RhythmScore, accuracy: number): { save: RhythmPopSave; result: RhythmResult } {
  const old = getRhythmRecord(save, chart) ?? EMPTY_RECORD;
  const best = score.points > old.points || accuracy > old.accuracy || score.best > old.combo;
  const topAccuracy = Math.max(old.accuracy, accuracy);
  const record = {
    points: Math.max(old.points, score.points),
    accuracy: topAccuracy,
    combo: Math.max(old.combo, score.best),
    plays: Math.min(MAX_PLAYS, old.plays + 1),
    grade: rhythmGrade(topAccuracy),
  };
  return {
    save: { ...save, records: { ...save.records, [rhythmRecordKey(chart)]: record } },
    result: { songId: chart.songId, level: chart.level, score, accuracy, total: chart.notes.length, grade: rhythmGrade(accuracy), best },
  };
}
