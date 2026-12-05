import { DRUM_INSTRUMENTS, type DrumInstrument } from "../drumSamples.ts";

export const DRUM_STORAGE = "same-studio-drum-studio-v1";
export const RECORDING_MS = 120_000;
export const RECORDING_LIMIT = 2048;

export const DRUM_KEYS = [
  ["KeyA", "A", "crash"],
  ["KeyS", "S", "closed-hat"],
  ["KeyD", "D", "open-hat"],
  ["KeyF", "F", "snare"],
  ["KeyJ", "J", "high-tom"],
  ["KeyK", "K", "mid-tom"],
  ["KeyL", "L", "floor-tom"],
  ["Semicolon", ";", "ride"],
  ["Space", "Space", "kick"],
] as const satisfies ReadonlyArray<readonly [string, string, DrumInstrument]>;

export function drumKey(event: Pick<KeyboardEvent, "code" | "repeat" | "isComposing" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey">, held: ReadonlySet<string>) {
  if (event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || held.has(event.code)) return undefined;
  return DRUM_KEYS.find(([code]) => code === event.code)?.[2];
}

export type DrumSettings = {
  master: number;
  metronome: number;
  bpm: number;
  muted: boolean;
  guide: boolean;
};

export type DrumEvent = { instrument: DrumInstrument; at: number; velocity: number };
export type Recording = { duration: number; events: DrumEvent[] };
export type DrumSave = { version: 1; settings: DrumSettings; recording: Recording | null };
type DrumSavePatch = { settings?: Partial<DrumSettings>; recording?: Recording | null };
export type DrumRecordingState = { recording: Recording | null; revision: string | null };
export type DrumRecordingWrite = { recording: Recording | null; expected: DrumRecordingState; revision: string };

export const DEFAULT_DRUM_SETTINGS: DrumSettings = { master: .82, metronome: .48, bpm: 108, muted: false, guide: true };
const MAX_DRUM_SAVE_LENGTH = 220_000;
const RECORDING_REVISION = /^[\da-f]{32}$/;

function object(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function readNumber(value: unknown, low: number, high: number, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) && value >= low && value <= high ? value : fallback;
}

export function clampBpm(bpm: number) {
  return Number.isFinite(bpm) ? Math.round(Math.max(40, Math.min(240, bpm))) : DEFAULT_DRUM_SETTINGS.bpm;
}

function validRecording(value: unknown): Recording | null {
  const recording = object(value);
  if (!recording || !Array.isArray(recording.events) || recording.events.length === 0 || recording.events.length > RECORDING_LIMIT) return null;
  const duration = readNumber(recording.duration, 0, RECORDING_MS, -1);
  if (duration < 0) return null;
  const events: DrumEvent[] = [];
  let last = 0;
  for (const item of recording.events) {
    const event = object(item);
    if (!event || !DRUM_INSTRUMENTS.includes(event.instrument as DrumInstrument)) return null;
    const at = readNumber(event.at, last, duration, -1);
    const velocity = readNumber(event.velocity, .12, 1, -1);
    if (at < 0 || velocity < 0) return null;
    events.push({ instrument: event.instrument as DrumInstrument, at, velocity });
    last = at;
  }
  return { duration, events };
}

function readDrumObject(raw: string | null) {
  if (raw === null) return { version: 1, settings: DEFAULT_DRUM_SETTINGS, recording: null };
  if (raw.length > MAX_DRUM_SAVE_LENGTH) return undefined;
  try {
    const value = object(JSON.parse(raw));
    return value?.version === 1 ? value : undefined;
  } catch {
    return undefined;
  }
}

export function parseDrumSave(raw: string | null): DrumSave {
  const defaults: DrumSave = { version: 1, settings: { ...DEFAULT_DRUM_SETTINGS }, recording: null };
  const value = readDrumObject(raw);
  if (!value) return defaults;
  const settings = object(value.settings);
  return {
    version: 1,
    settings: {
      master: readNumber(settings?.master, 0, 1, defaults.settings.master),
      metronome: readNumber(settings?.metronome, 0, 1, defaults.settings.metronome),
      bpm: Math.round(readNumber(settings?.bpm, 40, 240, defaults.settings.bpm)),
      muted: typeof settings?.muted === "boolean" ? settings.muted : defaults.settings.muted,
      guide: typeof settings?.guide === "boolean" ? settings.guide : defaults.settings.guide,
    },
    recording: validRecording(value.recording),
  };
}

function recordingState(value: Record<string, unknown>): DrumRecordingState | null {
  const revision = value.recordingRevision;
  if (revision !== undefined && (typeof revision !== "string" || !RECORDING_REVISION.test(revision))) return null;
  return { recording: validRecording(value.recording), revision: revision ?? null };
}

export function readDrumRecordingState(raw: string | null) {
  const value = readDrumObject(raw);
  return value ? recordingState(value) : null;
}

export function editDrumRecording(raw: string | null, write: DrumRecordingWrite): { raw?: string; value: "saved" | "conflict" | "failed" } {
  const value = readDrumObject(raw);
  const latest = value && recordingState(value);
  if (!value || !latest || !RECORDING_REVISION.test(write.revision)) return { value: "failed" };
  // An acknowledged replacement or deletion has its own generation, including empty takes.
  if (latest.revision === write.revision) {
    return { value: JSON.stringify(latest.recording) === JSON.stringify(write.recording) ? "saved" : "failed" };
  }
  if (latest.revision !== write.expected.revision || (latest.revision === null
    && JSON.stringify(latest.recording) !== JSON.stringify(write.expected.recording))) return { value: "conflict" };
  if (write.recording !== null && !validRecording(write.recording)) return { value: "failed" };
  const replacement = JSON.stringify({ ...value, recording: write.recording, recordingRevision: write.revision });
  return replacement.length <= MAX_DRUM_SAVE_LENGTH ? { raw: replacement, value: "saved" } : { value: "failed" };
}

export function persistDrumPatch(storage: Pick<Storage, "getItem" | "setItem">, patch: DrumSavePatch, expectedRecording: Recording | null) {
  try {
    const raw = storage.getItem(DRUM_STORAGE);
    const value = readDrumObject(raw);
    if (!value) return false;
    if (patch.recording !== undefined && JSON.stringify(validRecording(value.recording)) !== JSON.stringify(expectedRecording)) return false;
    const next = {
      ...value,
      ...(patch.settings && { settings: { ...object(value.settings), ...patch.settings } }),
      ...(patch.recording !== undefined && { recording: patch.recording }),
    };
    const serialized = JSON.stringify(next);
    if (serialized.length > MAX_DRUM_SAVE_LENGTH) return false;
    if (serialized !== raw) storage.setItem(DRUM_STORAGE, serialized);
    return true;
  } catch {
    return false;
  }
}

export function appendDrumEvent(events: DrumEvent[], started: number, now: number, instrument: DrumInstrument, velocity: number) {
  const at = Math.max(0, Math.round(now - started));
  if (at > RECORDING_MS || events.length >= RECORDING_LIMIT) return false;
  events.push({ instrument, at: Math.max(events.at(-1)?.at ?? 0, at), velocity });
  return true;
}

export function finishDrumRecording(events: DrumEvent[], elapsed: number): Recording | null {
  if (!events.length) return null;
  const duration = Math.min(RECORDING_MS, Math.max(Math.round(elapsed), events.at(-1)!.at));
  return { duration, events: [...events] };
}

export function tapTempo(taps: readonly number[]) {
  if (taps.length < 2) return null;
  const last = taps.slice(-5);
  const interval = (last.at(-1)! - last[0]) / (last.length - 1);
  return interval > 0 && interval <= 1500 ? clampBpm(60_000 / interval) : null;
}

export type MetronomeCursor = { at: number; index: number };

/** Schedule only the short audio-clock horizon. A delayed callback skips elapsed beats. */
export function planMetronome(cursor: MetronomeCursor, now: number, bpm: number, lookahead = .12) {
  const spacing = 60 / clampBpm(bpm);
  const missed = Math.max(0, Math.ceil((now - cursor.at) / spacing));
  let at = cursor.at + missed * spacing;
  let index = (cursor.index + missed) % 4;
  const beats: MetronomeCursor[] = [];
  while (at < now + lookahead) {
    beats.push({ at, index });
    at += spacing;
    index = (index + 1) % 4;
  }
  return { beats, cursor: { at, index } };
}
