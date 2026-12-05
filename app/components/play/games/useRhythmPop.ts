"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { editGameRaw, readGame } from "./gameStorage";
import { useGameStorageStatus } from "./GameStorageNotice";
import type { GameLevel } from "./minesEngine";
import { createRhythmAudio, type RhythmAudio } from "./rhythmAudio";
import { emptyRhythmScore, RhythmRun, rhythmTravel, type Lane, type RhythmJudgmentEvent, type RhythmScore, type VisibleRhythmNote } from "./rhythmEngine";
import { RhythmInputState } from "./rhythmInput";
import { commitRhythmPopSave, newRhythmPopSave, recordRhythmResult, RHYTHM_LEGACY_SAVE, RHYTHM_POP_SAVE, validateLegacyRhythmSave, validateRhythmPopSave, type LegacyRhythmSave, type RhythmPopSave, type RhythmResult, type RhythmSettings } from "./rhythmRecords";
import { getRhythmChart, getRhythmSong, type RhythmChart, type RhythmSongId } from "./rhythmSongs";
import { calibratedRhythmTime, rhythmAudioClock, rhythmAudioPosition, type RhythmAudioAnchor } from "./rhythmTimeline";
import { newGameOperationId, readGameStorage, transactGameStorage } from "./transactionalGameStorage";

type Phase = "menu" | "loading" | "countdown" | "playing" | "paused" | "results";
type Preview = "off" | "loading" | "playing";
type RhythmFeedback = RhythmJudgmentEvent & { serial: number };
type ActiveRun = {
  chart: RhythmChart;
  game: RhythmRun;
  resultIdentity: { id?: string };
  anchor: RhythmAudioAnchor | null;
  position: number;
  started: boolean;
  resuming: boolean;
  countdown: number;
  noteSignature: string;
  lastStats: number;
};
type RhythmPatch = Partial<Pick<RhythmPopSave, "songId" | "level">> & { settings?: Partial<RhythmSettings> };
type QueuedRhythmEdit = { patch: RhythmPatch } | {
  chart: RhythmChart; score: RhythmScore; accuracy: number; resultIdentity: ActiveRun["resultIdentity"];
};

const ZERO_PRESSED = [false, false, false, false] as const;
const ZERO_FEEDBACK = [null, null, null, null] as const;
// Let native input tasks queued around a paint reach the engine before the
// autonomous frame closes their windows. Event judgments still use their stamp.
const FRAME_INPUT_GRACE = .032;

function rawPosition(run: ActiveRun, audio: RhythmAudio, eventStamp?: number) {
  return run.anchor ? rhythmAudioPosition(run.anchor, rhythmAudioClock(audio.context, performance.now(), eventStamp)) : run.position;
}

function applyRhythmEdit(latest: RhythmPopSave, edit: QueuedRhythmEdit): { save: RhythmPopSave; result?: RhythmResult } {
  if ("chart" in edit) return recordRhythmResult(latest, edit.chart, edit.score, edit.accuracy);
  const { settings, ...selection } = edit.patch;
  return { save: { ...latest, ...selection, settings: { ...latest.settings, ...settings } } };
}

export function useRhythmPop(active: boolean) {
  const [save, setSave] = useState(newRhythmPopSave);
  const stored = useRef(save);
  const { status: storageStatus, setStatus: setStorageStatus } = useGameStorageStatus(RHYTHM_POP_SAVE);
  const { status: legacyStorageStatus } = useGameStorageStatus(RHYTHM_LEGACY_SAVE);
  const opening = useRef(false);
  const opened = useRef(false);
  const legacy = useRef<LegacyRhythmSave | null>(null);
  const edits = useRef<QueuedRhythmEdit[]>([]);
  const retryRequired = useRef(false);
  const flushing = useRef(false);
  const displayedResult = useRef<ActiveRun["resultIdentity"] | null>(null);
  const [phase, setPhase] = useState<Phase>("menu");
  const mode = useRef<Phase>("menu");
  const [preview, setPreview] = useState<Preview>("off");
  const previewState = useRef<Preview>("off");
  const [error, setError] = useState(false);
  const [countdown, setCountdown] = useState(-1);
  const [progress, setProgress] = useState(0);
  const [score, setScore] = useState<RhythmScore>(emptyRhythmScore);
  const [accuracy, setAccuracy] = useState(100);
  const [result, setResult] = useState<RhythmResult | null>(null);
  const [visibleNotes, setVisibleNotes] = useState<readonly VisibleRhythmNote[]>([]);
  const [pressed, setPressed] = useState<readonly boolean[]>(ZERO_PRESSED);
  const [feedback, setFeedback] = useState<RhythmFeedback | null>(null);
  const [laneFeedback, setLaneFeedback] = useState<readonly (RhythmFeedback | null)[]>(ZERO_FEEDBACK);
  const serial = useRef(0);
  const sequence = useRef(0);
  const allowed = useRef(active);
  const audio = useRef<RhythmAudio | null>(null);
  const run = useRef<ActiveRun | null>(null);
  const input = useRef(new RhythmInputState());

  const transition = useCallback((next: Phase) => {
    mode.current = next;
    setPhase(next);
  }, []);

  const setPreviewStatus = useCallback((next: Preview) => {
    previewState.current = next;
    setPreview(next);
  }, []);

  const persist = useCallback((next: RhythmPopSave) => {
    stored.current = next;
    setSave(next);
  }, []);

  const flushEdits = useCallback(async () => {
    if (!opened.current || flushing.current || retryRequired.current || !edits.current.length) return;
    flushing.current = true;
    setStorageStatus("pending");
    try {
      while (edits.current.length) {
        const job = edits.current[0];
        const identity = "resultIdentity" in job ? job.resultIdentity : undefined;
        if (identity) identity.id ??= newGameOperationId();
        const fallback = newRhythmPopSave(legacy.current);
        const response = await transactGameStorage(RHYTHM_POP_SAVE, raw => editGameRaw(RHYTHM_POP_SAVE, raw, storage => {
          let result: RhythmResult | undefined;
          const committed = commitRhythmPopSave(fallback, latest => {
            const update = applyRhythmEdit(latest, job);
            result = update.result;
            return update.save;
          }, storage);
          if (!committed.persisted) throw new Error("Unreadable Rhythm save");
          return { save: committed.save, result };
        }), identity?.id);
        if (response.status === "failed") throw new Error("Rhythm save failed");
        edits.current.shift();
        let saved: RhythmPopSave | null;
        if (response.status === "committed") {
          saved = response.value.save;
          if (identity && displayedResult.current === identity && response.value.result) setResult(response.value.result);
        } else {
          const current = await readGameStorage(RHYTHM_POP_SAVE);
          saved = current.status === "committed"
            ? editGameRaw(RHYTHM_POP_SAVE, current.value, storage => readGame(RHYTHM_POP_SAVE, value => validateRhythmPopSave(value, legacy.current), storage)).value
            : null;
        }
        if (saved) {
          const displayed = edits.current.reduce((current, remaining) => applyRhythmEdit(current, remaining).save, saved);
          persist({ ...stored.current, records: displayed.records, legacy: displayed.legacy });
        }
      }
      setStorageStatus(null);
    } catch {
      retryRequired.current = true;
      setStorageStatus("failed");
    } finally {
      flushing.current = false;
    }
  }, [persist, setStorageStatus]);

  const openStorage = useCallback(async () => {
    if (opened.current || opening.current) return;
    opening.current = true;
    setStorageStatus("pending");
    try {
      const [prior, current] = await Promise.all([readGameStorage(RHYTHM_LEGACY_SAVE), readGameStorage(RHYTHM_POP_SAVE)]);
      if (current.status !== "committed" || (current.value === null && prior.status !== "committed")) throw new Error("Rhythm storage unavailable");
      legacy.current = prior.status === "committed"
        ? editGameRaw(RHYTHM_LEGACY_SAVE, prior.value, storage => readGame(RHYTHM_LEGACY_SAVE, validateLegacyRhythmSave, storage)).value
        : null;
      const restored = editGameRaw(RHYTHM_POP_SAVE, current.value, storage => readGame(RHYTHM_POP_SAVE, value => validateRhythmPopSave(value, legacy.current), storage)).value;
      if (!restored && current.value !== null) throw new Error("Unreadable Rhythm save");
      const authoritative = restored ?? newRhythmPopSave(legacy.current);
      const displayed = edits.current.reduce((state, job) => applyRhythmEdit(state, job).save, authoritative);
      if (mode.current !== "menu" || previewState.current !== "off") {
        persist({ ...stored.current, records: displayed.records, legacy: displayed.legacy });
      } else {
        persist(displayed);
      }
      opened.current = true;
      if (edits.current.length) void flushEdits();
      else setStorageStatus(null);
    } catch {
      retryRequired.current = true;
      setStorageStatus("failed");
    } finally {
      opening.current = false;
    }
  }, [flushEdits, persist, setStorageStatus]);

  useEffect(() => { void openStorage(); }, [openStorage]);

  const retryStorage = useCallback(() => {
    retryRequired.current = false;
    if (opened.current) void flushEdits();
    else void openStorage();
  }, [flushEdits, openStorage]);

  const updateSave = useCallback((edit: QueuedRhythmEdit) => {
    const next = applyRhythmEdit(stored.current, edit);
    persist(next.save);
    const last = edits.current.at(-1);
    if ("patch" in edit && last && "patch" in last && (!flushing.current || edits.current.length > 1)) {
      last.patch = { ...last.patch, ...edit.patch, settings: { ...last.patch.settings, ...edit.patch.settings } };
    } else {
      edits.current.push(edit);
    }
    void flushEdits();
    return next;
  }, [flushEdits, persist]);

  const resetInput = useCallback(() => {
    input.current.clear();
    setPressed(ZERO_PRESSED);
    setFeedback(null);
    setLaneFeedback(ZERO_FEEDBACK);
  }, []);

  const clock = useCallback(() => {
    const current = run.current;
    const playback = audio.current;
    if (!current || !playback) return 0;
    const raw = rawPosition(current, playback);
    const time = current.resuming ? Math.max(current.position, raw) : raw;
    return calibratedRhythmTime(time, stored.current.settings.offset);
  }, []);

  const publish = useCallback((current: ActiveRun, time: number) => {
    const notes = current.game.visible(time, rhythmTravel(stored.current.settings.speed));
    const signature = notes.map(note => `${note.id}:${Number(note.holding)}`).join(",");
    if (signature !== current.noteSignature) {
      current.noteSignature = signature;
      setVisibleNotes(notes);
    }
  }, []);

  const apply = useCallback((current: ActiveRun, events: RhythmJudgmentEvent[], sound = false) => {
    if (!events.length) return;
    setScore(current.game.score);
    setAccuracy(current.game.accuracy);
    const latest: (RhythmFeedback | null)[] = [null, null, null, null];
    let last: RhythmFeedback | null = null;
    for (const event of events) {
      last = { ...event, serial: ++serial.current };
      latest[event.lane] = last;
      if (sound && event.stage !== "hold-end") audio.current?.strike(event.lane, event.kind);
    }
    setFeedback(last);
    setLaneFeedback(old => old.map((value, lane) => latest[lane] ?? value));
  }, []);

  const pause = useCallback(() => {
    const state = mode.current;
    if (state !== "loading" && state !== "countdown" && state !== "playing") return;
    ++sequence.current;
    const current = run.current;
    const playback = audio.current;
    if (current && playback) {
      current.position = Math.max(current.position, Math.min(current.chart.duration, rawPosition(current, playback)));
      current.anchor = null;
      current.game.suspend();
      publish(current, clock());
      setProgress(current.position / current.chart.duration);
      setCountdown(-1);
    }
    playback?.stop();
    resetInput();
    transition(current ? "paused" : "menu");
  }, [clock, publish, resetInput, transition]);

  const stopPreview = useCallback(() => {
    if (previewState.current === "off") return;
    ++sequence.current;
    audio.current?.stop();
    setPreviewStatus("off");
  }, [setPreviewStatus]);

  const invalidatePending = useCallback(() => { sequence.current++; }, []);

  const interrupt = useCallback(() => {
    stopPreview();
    pause();
  }, [pause, stopPreview]);

  const onAudioState = useCallback(() => {
    if (audio.current?.context.state !== "running") interrupt();
  }, [interrupt]);

  const getAudio = useCallback(() => {
    if (audio.current?.context.state === "closed") {
      audio.current.context.removeEventListener("statechange", onAudioState);
      audio.current.dispose();
      audio.current = null;
    }
    if (!audio.current) {
      audio.current = createRhythmAudio();
      audio.current?.context.addEventListener("statechange", onAudioState);
    }
    return audio.current;
  }, [onAudioState]);

  useLayoutEffect(() => {
    allowed.current = active;
    if (!active) interrupt();
  }, [active, interrupt]);

  useEffect(() => {
    const hidden = () => { if (document.hidden) interrupt(); };
    window.addEventListener("blur", interrupt);
    window.addEventListener("pagehide", interrupt);
    window.addEventListener("orientationchange", interrupt);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      invalidatePending();
      audio.current?.context.removeEventListener("statechange", onAudioState);
      audio.current?.dispose();
      audio.current = null;
      window.removeEventListener("blur", interrupt);
      window.removeEventListener("pagehide", interrupt);
      window.removeEventListener("orientationchange", interrupt);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [interrupt, invalidatePending, onAudioState]);

  const selectSong = useCallback((songId: RhythmSongId) => {
    if (mode.current !== "menu" || songId === stored.current.songId) return;
    stopPreview();
    setError(false);
    updateSave({ patch: { songId } });
  }, [stopPreview, updateSave]);

  const selectLevel = useCallback((level: GameLevel) => {
    if (mode.current !== "menu") return;
    updateSave({ patch: { level } });
  }, [updateSave]);

  const updateSettings = useCallback((patch: Partial<RhythmSettings>) => {
    const next = updateSave({ patch: { settings: patch } });
    audio.current?.setVolumes(next.save.settings);
  }, [updateSave]);

  const togglePreview = useCallback(async () => {
    if (mode.current !== "menu" || !allowed.current || document.hidden) return;
    if (previewState.current !== "off") { stopPreview(); return; }
    const playback = getAudio();
    if (!playback) { setError(true); return; }
    const token = ++sequence.current;
    const song = getRhythmSong(stored.current.songId);
    setError(false);
    setPreviewStatus("loading");
    try {
      if (!await playback.resume()) throw new Error("Audio unavailable");
      if (token !== sequence.current) return;
      const buffer = await playback.prepare(song, () => token === sequence.current);
      if (token !== sequence.current) return;
      playback.setVolumes(stored.current.settings);
      playback.play(buffer, song.previewStart, 0, song.previewDuration, () => {
        if (sequence.current === token) setPreviewStatus("off");
      });
      setPreviewStatus("playing");
    } catch {
      if (token !== sequence.current) return;
      setError(true);
      setPreviewStatus("off");
    }
  }, [getAudio, setPreviewStatus, stopPreview]);

  const menu = useCallback(() => {
    ++sequence.current;
    audio.current?.stop();
    run.current = null;
    resetInput();
    setPreviewStatus("off");
    setError(false);
    displayedResult.current = null;
    setResult(null);
    setVisibleNotes([]);
    transition("menu");
  }, [resetInput, setPreviewStatus, transition]);

  const launch = useCallback(async (resume: boolean) => {
    if (!allowed.current || document.hidden || mode.current === "loading"
        || (resume && mode.current !== "paused")) return;
    stopPreview();
    const playback = getAudio();
    if (!playback) { setError(true); return; }
    const token = ++sequence.current;
    const chosen = stored.current;
    const current = resume ? run.current : null;
    if (!resume) {
      run.current = null;
      playback.stop();
      setVisibleNotes([]);
    }
    const chart = current?.chart ?? getRhythmChart(chosen.songId, chosen.level);
    const song = getRhythmSong(chart.songId);
    setError(false);
    resetInput();
    transition("loading");
    try {
      if (!await playback.resume()) throw new Error("Audio unavailable");
      if (token !== sequence.current) return;
      const buffer = await playback.prepare(song, () => token === sequence.current);
      if (token !== sequence.current) return;
      const position = current?.position ?? 0;
      const wait = resume ? 1 : 3;
      const next: ActiveRun = {
        chart, game: current?.game ?? new RhythmRun(chart.notes), position,
        resultIdentity: current?.resultIdentity ?? {},
        started: false, resuming: resume, countdown: wait,
        noteSignature: current?.noteSignature ?? "", lastStats: -Infinity,
        anchor: playback.play(buffer, position, wait, Math.max(0, chart.duration - position)),
      };
      playback.setVolumes(stored.current.settings);
      run.current = next;
      setProgress(next.position / chart.duration);
      setScore(next.game.score);
      setAccuracy(next.game.accuracy);
      setCountdown(next.countdown);
      displayedResult.current = null;
      setResult(null);
      transition("countdown");
    } catch {
      if (token !== sequence.current) return;
      setError(true);
      transition(current ? "paused" : "menu");
    }
  }, [getAudio, resetInput, stopPreview, transition]);

  const start = useCallback(() => launch(false), [launch]);
  const resume = useCallback(() => launch(true), [launch]);

  const finish = useCallback((current: ActiveRun) => {
    if (run.current !== current) return;
    run.current = null;
    audio.current?.stop();
    resetInput();
    displayedResult.current = current.resultIdentity;
    const score = current.game.score;
    const accuracy = current.game.accuracy;
    const completed = updateSave({ chart: current.chart, score, accuracy, resultIdentity: current.resultIdentity });
    setResult(completed.result ? { ...completed.result, best: false } : null);
    setProgress(1);
    setVisibleNotes([]);
    transition("results");
  }, [resetInput, transition, updateSave]);

  const begin = useCallback((current: ActiveRun) => {
    if (current.started) return;
    current.started = true;
    if (current.resuming) {
      current.game.resume(calibratedRhythmTime(current.position, stored.current.settings.offset));
      current.resuming = false;
    }
    current.countdown = 0;
    setCountdown(0);
    transition("playing");
  }, [transition]);

  const inFlight = phase === "countdown" || phase === "playing";
  useEffect(() => {
    if (!inFlight) return;
    let frame = 0;
    const current = run.current;
    const playback = audio.current;
    if (!current || !playback) return;
    const tick = () => {
      if (mode.current !== "countdown" && mode.current !== "playing") return;
      if (!allowed.current || document.hidden || playback.context.state !== "running") { interrupt(); return; }
      const raw = rawPosition(current, playback);
      const tested = calibratedRhythmTime(raw, stored.current.settings.offset);
      if (raw >= current.position) {
        begin(current);
        apply(current, current.game.advance(tested - FRAME_INPUT_GRACE));
        if (raw >= current.chart.duration && current.game.complete) { finish(current); return; }
        if (current.countdown === 0 && raw >= current.position + .25) {
          current.countdown = -1;
          setCountdown(-1);
        }
      } else {
        const remaining = Math.min(current.resuming ? 1 : 3, Math.max(1, Math.ceil(current.position - raw)));
        if (remaining !== current.countdown) {
          current.countdown = remaining;
          setCountdown(remaining);
        }
      }
      publish(current, current.resuming ? clock() : tested);
      if (raw >= current.lastStats + .08) {
        current.lastStats = raw;
        setProgress(Math.max(current.position, Math.min(current.chart.duration, raw)) / current.chart.duration);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [apply, begin, clock, finish, inFlight, interrupt, publish]);

  const press = useCallback((source: string, lane: Lane, eventStamp: number) => {
    const current = run.current;
    const playback = audio.current;
    if ((mode.current !== "playing" && mode.current !== "countdown") || !current || !playback
        || !allowed.current || document.hidden || playback.context.state !== "running") return;
    const raw = rawPosition(current, playback, eventStamp);
    if (raw < current.position || raw >= current.chart.duration) return;
    begin(current);
    if (!input.current.press(source, lane)) return;
    setPressed(input.current.pressed);
    const time = calibratedRhythmTime(raw, stored.current.settings.offset);
    apply(current, current.game.press(lane, time), true);
    publish(current, clock());
  }, [apply, begin, clock, publish]);

  const release = useCallback((source: string, eventStamp: number, cancelled = false) => {
    const lane = input.current.release(source);
    if (lane === undefined) return;
    setPressed(input.current.pressed);
    const current = run.current;
    const playback = audio.current;
    if (mode.current !== "playing" || !current || !playback) return;
    const time = calibratedRhythmTime(rawPosition(current, playback, eventStamp), stored.current.settings.offset);
    apply(current, current.game.release(lane, time, cancelled));
    publish(current, clock());
  }, [apply, clock, publish]);

  const clearInputs = useCallback(() => {
    const lanes = input.current.clear();
    setPressed(ZERO_PRESSED);
    const current = run.current;
    if (mode.current !== "playing" || !current || !lanes.length) return;
    const time = clock();
    for (const lane of lanes) apply(current, current.game.release(lane, time, true));
    publish(current, time);
  }, [apply, clock, publish]);

  const chart = getRhythmChart(save.songId, save.level);
  const song = getRhythmSong(save.songId);
  return {
    save, updateSettings, selectSong, selectLevel, phase, error, song, chart, start, pause, resume, menu,
    storageStatus: storageStatus ?? legacyStorageStatus, retryStorage,
    togglePreview, previewing: preview === "playing", previewLoading: preview === "loading", countdown,
    progress, score, accuracy, result, pressed, visibleNotes, feedback, laneFeedback, clock, press, release, clearInputs,
  };
}
