import { gameInt, gameObject, readGame, updateGame } from "./gameStorage.ts";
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

function readSettings(value: unknown, defaults: RhythmSettings, legacy = false): RhythmSettings {
  const raw = gameObject(value) ? value : {};
  const { volume, music, hits, muted, speed, offset, guide } = raw;
  const limit = legacy ? 150 : 200;
  return {
    volume: gameInt(volume, 0, 100) ? volume : defaults.volume,
    music: gameInt(music, 0, 100) ? music : defaults.music,
    hits: gameInt(hits, 0, 100) ? hits : defaults.hits,
    muted: typeof muted === "boolean" ? muted : defaults.muted,
    speed: (legacy ? (gameInt(speed, 1, 4) ? speed : undefined) : RHYTHM_SPEEDS.find(multiplier => multiplier === speed)) ?? defaults.speed,
    offset: gameInt(offset, -limit, limit) ? offset : defaults.offset,
    guide: typeof guide === "boolean" ? guide : defaults.guide,
  };
}

export function newLegacyRhythmSave(): LegacyRhythmSave {
  const records = Object.fromEntries(GAME_LEVELS.map(level => [level, { ...EMPTY_RECORD }])) as LegacyRhythmSave["records"];
  return { version: 1, chartVersion: 1, level: "easy", settings: { ...DEFAULT_SETTINGS, speed: 2 }, records };
}

export function validateLegacyRhythmSave(value: unknown, fallback: LegacyRhythmSave | null = null): LegacyRhythmSave | null {
  if (!gameObject(value) || value.version !== 1) return null;
  const clean = fallback ? { ...fallback, records: { ...fallback.records } } : newLegacyRhythmSave();
  clean.level = GAME_LEVELS.find(level => level === value.level) ?? clean.level;
  clean.settings = readSettings(value.settings, clean.settings, true);
  if (value.chartVersion !== 1 || !gameObject(value.records)) return clean;
  for (const level of GAME_LEVELS) {
    const record = value.records[level];
    const count = LEGACY_COUNTS[level];
    if (!gameObject(record) || !gameInt(record.points, 0, count * 100) || !gameInt(record.combo, 0, count)
      || !gameInt(record.plays, 0, MAX_PLAYS) || typeof record.accuracy !== "number" || !Number.isFinite(record.accuracy)) continue;
    if (record.points % 5 || record.combo * 40 > record.points || (record.plays === 0 && record.points > 0)) continue;
    const accuracy = record.points / count;
    if (Math.abs(record.accuracy - accuracy) > 1e-7 || record.grade !== rhythmGrade(record.accuracy)) continue;
    const prior = clean.records[level];
    const points = Math.max(prior.points, record.points);
    const bestAccuracy = record.points >= prior.points ? record.accuracy : prior.accuracy;
    clean.records[level] = { points, accuracy: bestAccuracy, combo: Math.max(prior.combo, record.combo),
      plays: Math.max(prior.plays, record.plays), grade: rhythmGrade(bestAccuracy) };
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
  const legacy = validateLegacyRhythmSave(value.legacy, legacyFallback) ?? legacyFallback;
  const defaults = newRhythmPopSave(legacy);
  const settings = readSettings(value.settings, defaults.settings);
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

export function commitRhythmPopSave(current: RhythmPopSave, update: (latest: RhythmPopSave) => RhythmPopSave) {
  // Refresh just before writing so another tab's finished game is not lost
  // when this tab saves a selection or finishes a previously opened run.
  const result = updateGame(RHYTHM_POP_SAVE, value => validateRhythmPopSave(value, current.legacy), latest => update(latest ?? current),
    (save, source) => {
      if (!gameObject(source)) return save;
      const records = gameObject(source.records) ? source.records : {};
      return { ...source, ...save, legacy: source.legacy ?? save.legacy, records: { ...records, ...save.records } };
    });
  return { save: result.value ?? current, persisted: result.persisted };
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
