"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Locale } from "../../../i18n/types";
import { getDrumMessages } from "../../../i18n/drumMessages";
import { getPlayAudio, type PlayAudio } from "../audio";
import { preparePlaySamples, type DrumInstrument } from "../drumSamples";
import { editGameRaw } from "../games/gameStorage";
import { GameStorageNotice, useGameStorageStatus } from "../games/GameStorageNotice";
import { newGameOperationId, readGameStorage, transactGameStorage } from "../games/transactionalGameStorage";
import { DrumKit } from "./DrumKit";
import {
  appendDrumEvent, clampBpm, DRUM_KEYS, DRUM_STORAGE, drumKey, editDrumRecording, finishDrumRecording,
  parseDrumSave, persistDrumPatch, planMetronome, readDrumRecordingState, RECORDING_LIMIT, RECORDING_MS, tapTempo,
  type DrumEvent, type DrumRecordingState, type DrumSave, type DrumSettings, type MetronomeCursor, type Recording,
} from "./drumModel";
import "./drum-studio.css";

const KIT = "drum-kit";
const CLICK = "drum-metronome";
const TAKE = "drum-take";
const PLAY_HORIZON = .12;

type PlayRun = { take: Recording; started: number; scheduled: number; visual: number };
type ClickRun = { cursor: MetronomeCursor; scheduled: MetronomeCursor[] };
type RecordRun = { started: number; events: DrumEvent[]; expected: DrumRecordingState };
type TakeWrite = { recording: Recording | null; expected: DrumRecordingState; revision?: string };
type TakeStatus = "pending" | "conflict" | "failed" | null;
type TakeConfirmation = { kind: "replace" | "delete"; expected: DrumRecordingState; draft: TakeWrite | null };

function applyVolumes(audio: PlayAudio, settings: DrumSettings) {
  const master = settings.muted ? 0 : settings.master;
  audio.setVolume(KIT, master);
  audio.setVolume(TAKE, master);
  audio.setVolume(CLICK, master * settings.metronome);
}

function durationLabel(duration: number) {
  const seconds = Math.ceil(duration / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

const FLAP = [
  { transform: "rotate(0deg) translateY(0)" }, { transform: "rotate(-5deg) translateY(2px)", offset: .16 },
  { transform: "rotate(3.5deg) translateY(-1px)", offset: .33 }, { transform: "rotate(-2.2deg)", offset: .48 },
  { transform: "rotate(1.4deg)", offset: .62 }, { transform: "rotate(0deg)" },
];
const PRESS = [
  { transform: "translateY(0) scale(1)", filter: "brightness(1)" },
  { transform: "translateY(3px) scale(.98, .94)", filter: "brightness(1.18)", offset: .22 },
  { transform: "translateY(-.5px) scale(1, 1.025)", offset: .57 }, { transform: "translateY(0) scale(1)", filter: "brightness(1)" },
];
const PULSE = [
  { transform: "scale(1)" }, { transform: "scale(.948, .965)", offset: .19 },
  { transform: "scale(1.022, 1.014)", offset: .47 }, { transform: "scale(1)" },
];

export function DrumStudio({ active, locale }: { active: boolean; locale: Locale }) {
  const copy = getDrumMessages(locale);
  const [saved, setSaved] = useState(() => parseDrumSave(null));
  const latest = useRef(saved);
  const persistedTake = useRef<DrumRecordingState>({ recording: null, revision: null });
  const queuedTake = useRef<TakeWrite | null>(null);
  const writingTake = useRef(false);
  const queuedSettings = useRef<Partial<DrumSettings>>({});
  const writingSettings = useRef(false);
  const settingsRetryRequired = useRef(false);
  const openingStorage = useRef(false);
  const storageReady = useRef(false);
  const restoredOnce = useRef(false);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [storageReadFailed, setStorageReadFailed] = useState(false);
  const [settingsSaveFailed, setSettingsSaveFailed] = useState(false);
  const [settingsPending, setSettingsPending] = useState(false);
  const [takeStatus, setTakeStatus] = useState<TakeStatus>(null);
  const [draftTake, setDraftTake] = useState(false);
  const { status: legacyStatus } = useGameStorageStatus(DRUM_STORAGE);
  const [showSettings, setShowSettings] = useState(false);
  const [confirm, setConfirm] = useState<TakeConfirmation | null>(null);
  const [recording, setRecording] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [clicking, setClicking] = useState(false);
  const [beat, setBeat] = useState(-1);
  const [replay, setReplay] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [tempoDraft, setTempoDraft] = useState<string | null>(null);
  const kit = useRef<HTMLDivElement>(null);
  const audio = useRef<PlayAudio | null>(null);
  const animations = useRef(new Map<Element, Animation>());
  const held = useRef(new Set<string>());
  const taps = useRef<number[]>([]);
  const take = useRef<RecordRun | null>(null);
  const playback = useRef<PlayRun | null>(null);
  const metronome = useRef<ClickRun | null>(null);
  const recordTimer = useRef<number | undefined>(undefined);
  const playbackTimer = useRef<number | undefined>(undefined);
  const clickTimer = useRef<number | undefined>(undefined);
  const playbackVersion = useRef(0);
  const clickVersion = useRef(0);
  const lifecycleVersion = useRef(0);

  const showSave = useCallback((next: DrumSave) => {
    latest.current = next;
    setSaved(next);
  }, []);

  const flushSettings = useCallback(async () => {
    if (!storageReady.current || writingSettings.current || settingsRetryRequired.current || !Object.keys(queuedSettings.current).length) return;
    writingSettings.current = true;
    setSettingsPending(true);
    try {
      while (Object.keys(queuedSettings.current).length) {
        const patch = queuedSettings.current;
        queuedSettings.current = {};
        const result = await transactGameStorage(DRUM_STORAGE, raw => editGameRaw(DRUM_STORAGE, raw, storage => {
          if (!persistDrumPatch(storage, { settings: patch }, null)) throw new Error("Unreadable Drum save");
          return true;
        }));
        if (result.status !== "committed") {
          queuedSettings.current = { ...patch, ...queuedSettings.current };
          settingsRetryRequired.current = true;
          setSettingsSaveFailed(true);
          return;
        }
      }
      setSettingsSaveFailed(false);
    } finally {
      writingSettings.current = false;
      setSettingsPending(false);
    }
  }, []);

  const flushTake = useCallback(async () => {
    const job = queuedTake.current;
    if (!job || writingTake.current) return;
    writingTake.current = true;
    setTakeStatus("pending");
    try {
      const revision = job.revision ??= newGameOperationId();
      const outcome = await transactGameStorage(DRUM_STORAGE, raw => editDrumRecording(raw, { ...job, revision }));
      if (outcome.status !== "committed" || outcome.value === "failed") {
        setTakeStatus("failed");
      } else if (outcome.value === "conflict") {
        setTakeStatus("conflict");
      } else {
        persistedTake.current = { recording: job.recording, revision };
        queuedTake.current = null;
        setDraftTake(false);
        showSave({ ...latest.current, recording: job.recording });
        setTakeStatus(null);
      }
    } catch {
      setTakeStatus("failed");
    } finally {
      writingTake.current = false;
    }
  }, [showSave]);

  const restoreStorage = useCallback(async () => {
    if (openingStorage.current) return;
    openingStorage.current = true;
    try {
      const result = await readGameStorage(DRUM_STORAGE);
      const identity = result.status === "committed" ? readDrumRecordingState(result.value) : null;
      if (result.status !== "committed" || !identity) {
        setStorageReadFailed(true);
        return;
      }
      persistedTake.current = identity;
      const restored = parseDrumSave(result.value);
      const settings = restoredOnce.current ? latest.current.settings : { ...restored.settings, ...queuedSettings.current };
      restoredOnce.current = true;
      showSave({ ...restored, settings, recording: queuedTake.current ? latest.current.recording : restored.recording });
      if (audio.current) applyVolumes(audio.current, settings);
      setStorageReadFailed(false);
    } finally {
      openingStorage.current = false;
      storageReady.current = true;
      setStorageLoaded(true);
      void flushSettings();
    }
  }, [flushSettings, showSave]);

  useEffect(() => { void restoreStorage(); }, [restoreStorage]);

  const saveRecording = useCallback((recording: Recording | null, expected: DrumRecordingState) => {
    queuedTake.current = { recording, expected };
    setDraftTake(recording !== null);
    // A newly recorded take is available for replay while its transaction commits.
    // A destructive action removes the previous take from view only after success.
    if (recording) showSave({ ...latest.current, recording });
    void flushTake();
  }, [flushTake, showSave]);

  const acquireAudio = useCallback(() => {
    const engine = getPlayAudio();
    if (!engine) {
      setAudioError(true);
      return null;
    }
    if (engine !== audio.current) {
      audio.current = engine;
      setAudioContext(engine.context);
      applyVolumes(engine, latest.current.settings);
      engine.prepare();
    }
    return engine;
  }, []);

  const animate = useCallback((instrument: DrumInstrument) => {
    const button = kit.current?.querySelector(`[data-drum-instrument="${instrument}"]`);
    const motion = button?.querySelector("[data-drum-motion]");
    if (!button || !motion || typeof motion.animate !== "function") return;
    const hat = instrument === "open-hat" || instrument === "closed-hat";
    if (hat) kit.current?.setAttribute("data-hat-open", String(instrument === "open-hat"));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const metal = instrument === "crash" || instrument === "ride" || hat;
    const frame = reduced ? [{ opacity: .79 }, { opacity: 1 }] : metal ? FLAP : instrument === "kick" ? PULSE : PRESS;
    const duration = reduced ? 115 : instrument === "crash" || instrument === "ride" ? 480 : hat ? 240 : instrument === "kick" ? 210 : 190;
    animations.current.get(motion)?.cancel();
    const animation = motion.animate(frame, { duration, easing: "ease-out" });
    animations.current.set(motion, animation);
    button.setAttribute("data-playing", "true");
    animation.onfinish = () => {
      if (animations.current.get(motion) !== animation) return;
      button.removeAttribute("data-playing");
      animations.current.delete(motion);
    };
    if (instrument === "kick" && !reduced) {
      const pedal = motion.querySelector(".drum-kit__beater");
      if (!pedal || typeof pedal.animate !== "function") return;
      animations.current.get(pedal)?.cancel();
      const press = pedal.animate([
        { transform: "rotate(0deg)" }, { transform: "rotate(-13deg)", offset: .24 }, { transform: "rotate(0deg)" },
      ], { duration: 165, easing: "ease-out" });
      animations.current.set(pedal, press);
      press.onfinish = () => { if (animations.current.get(pedal) === press) animations.current.delete(pedal); };
    }
  }, []);

  const stopRecording = useCallback(() => {
    window.clearTimeout(recordTimer.current);
    const run = take.current;
    if (!run) return;
    take.current = null;
    setRecording(false);
    const result = finishDrumRecording(run.events, performance.now() - run.started);
    if (result) {
      saveRecording(result, run.expected);
      setReplay(false);
    }
  }, [saveRecording]);

  const stopPlayback = useCallback(() => {
    playbackVersion.current += 1;
    window.clearTimeout(playbackTimer.current);
    playback.current = null;
    audio.current?.stop(TAKE);
    setPlaying(false);
  }, []);

  const stopMetronome = useCallback(() => {
    clickVersion.current += 1;
    window.clearTimeout(clickTimer.current);
    metronome.current = null;
    audio.current?.stop(CLICK);
    setClicking(false);
    setBeat(-1);
  }, []);

  const resetKeys = useCallback(() => held.current.clear(), []);

  const stopStudio = useCallback(() => {
    lifecycleVersion.current += 1;
    resetKeys();
    stopMetronome();
    stopPlayback();
    stopRecording();
    audio.current?.stop(KIT);
    for (const animation of animations.current.values()) animation.cancel();
    animations.current.clear();
    kit.current?.querySelectorAll("[data-playing]").forEach(button => button.removeAttribute("data-playing"));
    kit.current?.removeAttribute("data-hat-open");
  }, [resetKeys, stopMetronome, stopPlayback, stopRecording]);

  useEffect(() => { preparePlaySamples(); }, []);

  useEffect(() => {
    if (!active) return;
    const visibility = () => { if (document.hidden) stopStudio(); };
    window.addEventListener("blur", stopStudio);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("blur", stopStudio);
      document.removeEventListener("visibilitychange", visibility);
      stopStudio();
    };
  }, [active, stopStudio]);

  useEffect(() => {
    if (!active || !audioContext) return;
    const lostAudio = () => { if (audioContext.state !== "running") stopStudio(); };
    audioContext.addEventListener("statechange", lostAudio);
    return () => audioContext.removeEventListener("statechange", lostAudio);
  }, [active, audioContext, stopStudio]);

  const strike = useCallback((instrument: DrumInstrument, velocity: number) => {
    if (document.hidden || kit.current?.closest('[inert], [aria-hidden="true"]')) return;
    animate(instrument);
    const run = take.current;
    if (run) {
      const appended = appendDrumEvent(run.events, run.started, performance.now(), instrument, velocity);
      if (!appended || run.events.length >= RECORDING_LIMIT) stopRecording();
    }
    const engine = acquireAudio();
    if (!engine) return;
    const version = lifecycleVersion.current;
    // Schedule while the gesture is live. The suspended context clock does not advance.
    const activation = engine.resume();
    engine.hit(KIT, instrument, velocity);
    void activation.then(ready => {
      if (version !== lifecycleVersion.current) return;
      setAudioError(!ready);
      if (!ready) engine.stop(KIT);
    });
  }, [acquireAudio, animate, stopRecording]);

  const handleKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    if (!active || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    if (target.closest("input,textarea,select,[contenteditable]")) return;
    const instrument = drumKey(event.nativeEvent, held.current);
    if (!instrument) {
      if (held.current.has(event.code) && !event.altKey && !event.ctrlKey && !event.metaKey) event.preventDefault();
      return;
    }
    event.preventDefault();
    held.current.add(event.code);
    strike(instrument, .84);
  }, [active, strike]);

  const handleKeyUp = useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    if (held.current.delete(event.code)) event.preventDefault();
  }, []);

  async function startPlayback() {
    const recorded = latest.current.recording;
    if (!recorded || !active || playing || recording) return;
    const engine = acquireAudio();
    if (!engine) return;
    const version = ++playbackVersion.current;
    const ready = await engine.resume();
    if (version !== playbackVersion.current) return;
    setAudioError(!ready);
    if (!ready) return;
    const run: PlayRun = { take: recorded, started: engine.context.currentTime + .025, scheduled: 0, visual: 0 };
    playback.current = run;
    setPlaying(true);
    setReplay(true);
    const tick = () => {
      if (playback.current !== run) return;
      if (document.hidden || engine.context.state !== "running") { stopPlayback(); return; }
      const elapsed = (engine.context.currentTime - run.started) * 1000;
      while (run.scheduled < run.take.events.length && run.take.events[run.scheduled].at <= elapsed + PLAY_HORIZON * 1000) {
        const event = run.take.events[run.scheduled++];
        if (event.at >= elapsed - 100) engine.hit(TAKE, event.instrument, event.velocity, run.started + event.at / 1000);
      }
      while (run.visual < run.scheduled && run.take.events[run.visual].at <= elapsed) {
        const event = run.take.events[run.visual++];
        if (event.at >= elapsed - 140) animate(event.instrument);
      }
      if (elapsed >= run.take.duration && run.visual === run.take.events.length) {
        playback.current = null;
        setPlaying(false);
        return;
      }
      playbackTimer.current = window.setTimeout(tick, 24);
    };
    tick();
  }

  async function startMetronome() {
    if (!active || clicking) return;
    const engine = acquireAudio();
    if (!engine) return;
    const version = ++clickVersion.current;
    const ready = await engine.resume();
    if (version !== clickVersion.current) return;
    setAudioError(!ready);
    if (!ready) return;
    const run: ClickRun = { cursor: { at: engine.context.currentTime + .035, index: 0 }, scheduled: [] };
    metronome.current = run;
    setClicking(true);
    const tick = () => {
      if (metronome.current !== run) return;
      if (document.hidden || engine.context.state !== "running") { stopMetronome(); return; }
      const now = engine.context.currentTime;
      const plan = planMetronome(run.cursor, now, latest.current.settings.bpm, PLAY_HORIZON);
      run.cursor = plan.cursor;
      for (const upcoming of plan.beats) {
        engine.hit(CLICK, upcoming.index === 0 ? "accent" : "click", .86, upcoming.at);
        run.scheduled.push(upcoming);
      }
      while (run.scheduled.length && run.scheduled[0].at <= now) setBeat(run.scheduled.shift()!.index);
      clickTimer.current = window.setTimeout(tick, 22);
    };
    tick();
  }

  function updateSettings(patch: Partial<DrumSettings>) {
    const settings = { ...latest.current.settings, ...patch };
    showSave({ ...latest.current, settings });
    queuedSettings.current = { ...queuedSettings.current, ...patch };
    void flushSettings();
    if (audio.current) applyVolumes(audio.current, settings);
    if (patch.bpm !== undefined && metronome.current && audio.current) {
      audio.current.stop(CLICK);
      metronome.current.scheduled.length = 0;
      metronome.current.cursor = { at: audio.current.context.currentTime + .04, index: 0 };
    }
  }

  function tap() {
    const now = performance.now();
    if (now - (taps.current.at(-1) ?? 0) > 1500) taps.current = [];
    taps.current.push(now);
    if (taps.current.length > 5) taps.current.shift();
    const bpm = tapTempo(taps.current);
    if (bpm !== null) updateSettings({ bpm });
  }

  function planTakeAction(kind: TakeConfirmation["kind"]) {
    const draft = queuedTake.current?.recording ? queuedTake.current : null;
    setConfirm({ kind, expected: persistedTake.current, draft });
  }

  function startRecording(expected = persistedTake.current) {
    if (!active || take.current || !storageReady.current || writingTake.current) return;
    stopPlayback();
    setConfirm(null);
    take.current = { started: performance.now(), events: [], expected };
    recordTimer.current = window.setTimeout(stopRecording, RECORDING_MS);
    setRecording(true);
  }

  function deleteRecording(action: TakeConfirmation) {
    if (writingTake.current || take.current) return;
    if (action.draft) {
      if (queuedTake.current !== action.draft) { setConfirm(null); return; }
      // The displayed take never committed. Discard just that take and reload the slot.
      queuedTake.current = null;
      setDraftTake(false);
      setTakeStatus(null);
      showSave({ ...latest.current, recording: persistedTake.current.recording });
      void restoreStorage();
    } else {
      saveRecording(null, action.expected);
    }
    setReplay(false);
    setConfirm(null);
  }

  function retryStorage() {
    settingsRetryRequired.current = false;
    if (storageReadFailed) void restoreStorage();
    else void flushSettings();
    if (takeStatus === "failed" && !take.current) void flushTake();
  }

  const { settings, recording: savedTake } = saved;
  const storageStatus = settingsSaveFailed || storageReadFailed || takeStatus === "failed" ? "failed"
    : takeStatus ?? (!storageLoaded || settingsPending ? "pending" : legacyStatus);
  const percent = (volume: number) => new Intl.NumberFormat(locale, { style: "percent" }).format(volume);
  const decimal = new Intl.NumberFormat(locale);

  return (
    <section className="drum-studio" data-drum-studio data-save-status={storageStatus ?? "ready"} lang={locale} aria-label={copy.title}>
      <header className="drum-studio__header">
        <div>
          <h2>{copy.title}</h2>
          <p>{copy.instruction}</p>
        </div>
        <div className="drum-studio__master">
          <label>
            {copy.master} <output>{percent(settings.master)}</output>
            <input type="range" min="0" max="100" value={Math.round(settings.master * 100)} onChange={event => updateSettings({ master: Number(event.target.value) / 100 })} />
          </label>
          <button className="drum-studio__button" type="button" data-drum-action="mute" aria-pressed={settings.muted} onClick={() => updateSettings({ muted: !settings.muted })}>{copy.mute}</button>
        </div>
      </header>

      <div className="drum-studio__toolbar">
        <div className="drum-studio__metro">
          <button className="drum-studio__button" type="button" data-drum-action="metronome" aria-pressed={clicking} onClick={() => clicking ? stopMetronome() : void startMetronome()}>{copy.metronome}</button>
          <span aria-hidden="true" className="drum-studio__beats">{[0, 1, 2, 3].map(index => <i key={index} data-active={beat === index || undefined} />)}</span>
        </div>
        <label className="drum-studio__tempo">
          <span className="drum-studio__sr">{copy.tempo}</span>
          <input type="number" min="40" max="240" step="1" value={tempoDraft ?? settings.bpm} onChange={event => {
            setTempoDraft(event.currentTarget.value);
            const value = event.currentTarget.valueAsNumber;
            if (value >= 40 && value <= 240) updateSettings({ bpm: clampBpm(value) });
          }} onBlur={event => {
            if (tempoDraft !== null && event.currentTarget.value !== "") {
              const bpm = clampBpm(event.currentTarget.valueAsNumber);
              if (bpm !== latest.current.settings.bpm) updateSettings({ bpm });
            }
            setTempoDraft(null);
          }} onKeyDown={event => {
            if (event.key === "Enter") event.currentTarget.blur();
          }} />
          <span aria-hidden="true">BPM</span>
        </label>
        <button className="drum-studio__button drum-studio__tap" type="button" data-drum-action="tap" onClick={tap}>{copy.tap}</button>
        <button className="drum-studio__button drum-studio__record" type="button" data-drum-action="record" aria-pressed={recording} disabled={!storageLoaded || takeStatus === "pending"} onClick={() => {
          if (recording) stopRecording();
          else if (savedTake) planTakeAction("replace");
          else startRecording();
        }}><span aria-hidden="true" />{recording ? copy.stop : copy.record}</button>
        <button className="drum-studio__button" type="button" aria-expanded={showSettings} onClick={() => setShowSettings(value => !value)}>{copy.settings}</button>
      </div>

      {showSettings && <div className="drum-studio__settings">
        <label>{copy.metronomeVolume} <output>{percent(settings.metronome)}</output>
          <input type="range" min="0" max="100" value={Math.round(settings.metronome * 100)} onChange={event => updateSettings({ metronome: Number(event.target.value) / 100 })} />
        </label>
        <label className="drum-studio__check"><input type="checkbox" checked={settings.guide} onChange={event => updateSettings({ guide: event.target.checked })} />{copy.guide}</label>
      </div>}

      <DrumKit kitRef={kit} label={copy.kit} space={copy.space} instrumentNames={copy.instruments} guide={settings.guide}
        onStrike={strike} onKeyDown={handleKeyDown} onKeyUp={handleKeyUp} onLeave={resetKeys} />

      {settings.guide && <ul className="drum-studio__guide" aria-label={copy.guide}>
        {DRUM_KEYS.map(([code, key, instrument]) => <li key={code}><kbd>{key === "Space" ? copy.space : key}</kbd>{copy.instruments[instrument]}</li>)}
      </ul>}

      <section className="drum-studio__performance" aria-label={copy.eventRecord}>
        <div className="drum-studio__take">
          <p role="status">{recording ? copy.recording : playing ? copy.playing : savedTake ? (draftTake ? copy.currentPerformance : copy.stored) : copy.empty}
            {savedTake && !recording && <> <strong>{durationLabel(savedTake.duration)}</strong> <small>· {decimal.format(savedTake.events.length)}</small></>}
          </p>
          <small>{copy.eventRecord} {copy.limit}</small>
        </div>
        <div className="drum-studio__transport">
          <button className="drum-studio__button" type="button" data-drum-action="play" disabled={!savedTake || recording} onClick={() => playing ? stopPlayback() : void startPlayback()}>
            {playing ? copy.stop : replay ? copy.replay : copy.play}
          </button>
          <button className="drum-studio__button" type="button" data-drum-action="delete" disabled={!savedTake || recording || playing || takeStatus === "pending"} onClick={() => planTakeAction("delete")}>{copy.delete}</button>
        </div>
      </section>
      {confirm && <div className="drum-studio__confirm" role="group" aria-label={confirm.kind === "replace" ? copy.replaceQuestion : copy.deleteQuestion}>
        <p>{confirm.kind === "replace" ? copy.replaceQuestion : copy.deleteQuestion}</p>
        <button className="drum-studio__button" type="button" onClick={() => setConfirm(null)}>{copy.cancel}</button>
        <button className="drum-studio__button" type="button" disabled={takeStatus === "pending"} onClick={() => {
          if (confirm.kind === "replace") startRecording(confirm.expected);
          else deleteRecording(confirm);
        }}>{confirm.kind === "replace" ? copy.replace : copy.delete}</button>
      </div>}
      {audioError && <p className="drum-studio__error" role="status">{copy.unavailable}</p>}
      <GameStorageNotice status={storageStatus} locale={locale} failureMessage={copy.storageUnavailable}
        onRetry={recording && !settingsSaveFailed && !storageReadFailed ? undefined : retryStorage} />
    </section>
  );
}
