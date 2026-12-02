"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { getGameMessages } from "../../../i18n/gameMessages";
import type { Locale } from "../../../i18n/types";
import { getPlayAudio, type PlayAudio } from "../audio";
import { readGame, saveGame } from "./gameStorage";
import { GameMetric, isGameKey, useGameActivity } from "./gameUI";
import { GAME_LEVELS, type GameLevel } from "./minesEngine";
import { addJudgment, emptyRhythmScore, newRhythmSave, RHYTHM_SAVE, RHYTHM_WINDOWS, rhythmChart, rhythmGrade, rhythmJudgment, rhythmMatch, validateRhythmSave, type Judgment, type Lane, type RhythmNote, type RhythmSave, type RhythmScore } from "./rhythmEngine";
import "./rhythm.css";

const MUSIC = "arcade-rhythm-music";
const HITS = "arcade-rhythm-hits";
const LANES = [0, 1, 2, 3] as const;
const KEYS = ["D", "F", "J", "K"] as const;
const PITCHES = [261.626, 329.628, 391.995, 523.251];
const BASS = [65.406, 55, 43.654, 48.999];
const TRAVEL = [2.65, 1.92, 1.43, 1.05];
const LINE = .83;
type Phase = "menu" | "loading" | "countdown" | "playing" | "paused" | "results";
type Chart = ReturnType<typeof rhythmChart>;
type Run = {
  audio: PlayAudio; chart: Chart; start: number; offset: number; grid: number; soundNote: number; expire: number;
  judged: Map<number, Judgment>; score: RhythmScore; settings: RhythmSave["settings"];
};
type Result = { level: GameLevel; score: RhythmScore; total: number; accuracy: number; grade: string; best: boolean };

function audibleClock(context: AudioContext, timeStamp = performance.now()) {
  const now = performance.now();
  const eventAt = timeStamp > 0 && timeStamp <= now + 1 && timeStamp >= now - 1000 ? timeStamp : now;
  const output = context.getOutputTimestamp?.();
  if (output && output.contextTime && output.performanceTime && Math.abs(now - output.performanceTime) < 1000) {
    return Math.min(context.currentTime, Math.max(0, output.contextTime + (eventAt - output.performanceTime) / 1000));
  }
  return Math.max(0, context.currentTime + (eventAt - now) / 1000);
}

function stopAudio(run: Run | null) {
  run?.audio.stop(MUSIC);
  run?.audio.stop(HITS);
}

function schedule(run: Run) {
  const now = run.audio.context.currentTime;
  const horizon = now + .12;
  const chart = run.chart;
  while (run.grid * chart.step < chart.duration && run.start + run.grid * chart.step < horizon) {
    const step = run.grid++;
    const at = run.start + step * chart.step;
    if (at < now - .035) continue;
    const beat = step % 16;
    if (beat === 0 || beat === 10) run.audio.hit(MUSIC, "kick", .6, at);
    if (beat === 4 || beat === 12) run.audio.hit(MUSIC, "snare", .33, at);
    if (beat % 2 === 0) run.audio.hit(MUSIC, "closed-hat", beat % 4 ? .16 : .24, at);
    if (beat === 0 || beat === 8) {
      const bass = BASS[Math.floor(step / 16) % BASS.length];
      run.audio.tone(MUSIC, beat === 8 ? bass * 1.5 : bass, chart.step * 6, .34, at, "bass");
    }
  }
  while (run.soundNote < chart.notes.length && run.start + chart.notes[run.soundNote].time < horizon) {
    const note = chart.notes[run.soundNote++];
    const at = run.start + note.time;
    if (at >= now - .035) run.audio.tone(MUSIC, PITCHES[note.lane], chart.step * 1.6, .24, at, "bell");
  }
}

export function Rhythm({ locale, active }: { locale: Locale; active: boolean }) {
  const copy = getGameMessages(locale);
  const text = copy.rhythm;
  const [saved, setSaved] = useState(() => readGame(RHYTHM_SAVE, validateRhythmSave) ?? newRhythmSave());
  const storage = useRef(saved);
  const run = useRef<Run | null>(null);
  const [phase, setPhase] = useState<Phase>("menu");
  const mode = useRef<Phase>("menu");
  const [error, setError] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [score, setScore] = useState<RhythmScore>(emptyRhythmScore);
  const [progress, setProgress] = useState(0);
  const [notes, setNotes] = useState<RhythmNote[]>([]);
  const [feedback, setFeedback] = useState<{ kind: Judgment; serial: number } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const arena = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const noteElements = useRef(new Map<number, HTMLElement>());
  const laneElements = useRef<(HTMLButtonElement | null)[]>([]);
  const laneAnimations = useRef<(Animation | undefined)[]>([]);
  const keys = useRef(new Set<string>());
  const pointers = useRef(new Map<number, Lane>());
  const token = useRef(0);
  const focused = useGameActivity(active);
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const percent = useMemo(() => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }), [locale]);
  const menuChart = useMemo(() => rhythmChart(saved.level), [saved.level]);
  const best = saved.records[saved.level];

  const transition = useCallback((next: Phase) => { mode.current = next; setPhase(next); }, []);
  const persist = useCallback((value: RhythmSave) => { storage.current = value; setSaved(value); saveGame(RHYTHM_SAVE, value); }, []);
  const clearInputs = useCallback(() => {
    keys.current.clear(); pointers.current.clear();
    for (const animation of laneAnimations.current) animation?.cancel();
    laneAnimations.current = [];
  }, []);

  const pause = useCallback(() => {
    const current = run.current;
    if (mode.current !== "playing" && mode.current !== "countdown" && mode.current !== "loading") return;
    token.current += 1;
    if (current) {
      current.offset = Math.max(0, audibleClock(current.audio.context) - current.start);
      stopAudio(current);
    }
    clearInputs();
    transition(current ? "paused" : "menu");
  }, [clearInputs, transition]);

  useEffect(() => {
    if (!focused) pause();
  }, [focused, pause]);
  useEffect(() => {
    const onHidden = () => { if (document.hidden) pause(); };
    window.addEventListener("blur", pause);
    window.addEventListener("orientationchange", pause);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      token.current += 1;
      stopAudio(run.current);
      clearInputs();
      window.removeEventListener("blur", pause);
      window.removeEventListener("orientationchange", pause);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [clearInputs, pause]);

  function menu() {
    token.current += 1;
    stopAudio(run.current);
    run.current = null;
    clearInputs();
    setNotes([]);
    setFeedback(null);
    setError(false);
    transition("menu");
  }

  async function launch(resuming = false) {
    if (mode.current === "loading" || document.hidden) return;
    const audio = getPlayAudio();
    if (!audio) { setError(true); return; }
    const sequence = ++token.current;
    const current = resuming ? run.current : null;
    if (!resuming) { stopAudio(run.current); run.current = null; }
    setError(false);
    transition("loading");
    let unlocked = false;
    try { unlocked = await audio.resume(); } catch { /* Report an unavailable output device. */ }
    if (sequence !== token.current) return;
    if (!unlocked || document.hidden) { setError(true); transition(current ? "paused" : "menu"); return; }
    const { settings, level } = storage.current;
    const chart = current?.chart ?? rhythmChart(level);
    const offset = current?.offset ?? 0;
    const wait = resuming ? 1 : 3;
    const start = audio.context.currentTime + wait + .04 - offset;
    const soundIndex = chart.notes.findIndex(note => note.time >= offset);
    const next: Run = {
      audio, chart, offset, start, grid: Math.ceil(offset / chart.step), soundNote: soundIndex < 0 ? chart.notes.length : soundIndex,
      expire: current?.expire ?? 0, judged: current?.judged ?? new Map(), score: current?.score ?? emptyRhythmScore(), settings,
    };
    audio.setVolume(MUSIC, settings.muted ? 0 : settings.volume * settings.music / 10_000);
    audio.setVolume(HITS, settings.muted ? 0 : settings.volume * settings.hits / 10_000);
    run.current = next;
    setProgress(offset / chart.duration);
    setCountdown(wait);
    setScore(next.score);
    setFeedback(null);
    setResult(null);
    transition("countdown");
    requestAnimationFrame(() => board.current?.focus({ preventScroll: true }));
  }

  const finish = useCallback((current: Run) => {
    stopAudio(current);
    clearInputs();
    const level = current.chart.level;
    const total = current.chart.notes.length;
    const accuracy = current.score.points / (total * 100) * 100;
    const grade = rhythmGrade(accuracy);
    const old = storage.current.records[level];
    const best = current.score.points > old.points || accuracy > old.accuracy || current.score.best > old.combo;
    persist({ ...storage.current, records: { ...storage.current.records, [level]: {
      points: Math.max(old.points, current.score.points), accuracy: Math.max(old.accuracy, accuracy), combo: Math.max(old.combo, current.score.best), plays: old.plays + 1, grade: rhythmGrade(Math.max(old.accuracy, accuracy)),
    } } });
    setResult({ level, score: current.score, total, accuracy, grade, best });
    setProgress(1);
    setNotes([]);
    transition("results");
  }, [clearInputs, persist, transition]);

  const inFlight = phase === "countdown" || phase === "playing";
  useEffect(() => {
    if (!inFlight) return;
    let frame = 0;
    let lastStats = -Infinity;
    let noteSignature = "";
    const current = run.current;
    if (!current) return;
    const checkContext = () => { if (current.audio.context.state !== "running") pause(); };
    const refresh = () => {
      if (mode.current !== "countdown" && mode.current !== "playing") return;
      if (current.audio.context.state !== "running" || document.hidden) { pause(); return; }
      schedule(current);
      const clock = audibleClock(current.audio.context);
      const time = clock - current.start;
      const readyForInput = time >= current.offset;
      const travel = TRAVEL[current.settings.speed - 1];
      if (!readyForInput) setCountdown(value => {
        const next = Math.max(1, Math.min(current.offset ? 1 : 3, Math.ceil(current.offset - time)));
        return next === value ? value : next;
      });
      else {
        if (mode.current === "countdown") transition("playing");
        const testedTime = time + current.settings.offset / 1000;
        const prev = current.score;
        while (current.expire < current.chart.notes.length && current.chart.notes[current.expire].time + RHYTHM_WINDOWS.good + 1e-7 < testedTime) {
          const note = current.chart.notes[current.expire++];
          if (current.judged.has(note.id)) continue;
          current.judged.set(note.id, "miss");
          current.score = addJudgment(current.score, "miss");
        }
        if (prev !== current.score) {
          setScore(current.score);
          setFeedback(last => ({ kind: "miss", serial: (last?.serial ?? 0) + 1 }));
        }
        if (time >= current.chart.duration && current.judged.size === current.chart.notes.length) { finish(current); return; }
      }
      // Notes use the output clock even between React commits. Only visible notes are mounted.
      const displayTime = readyForInput ? time + current.settings.offset / 1000 : current.offset;
      const display = current.chart.notes.slice(current.expire).filter(note => !current.judged.has(note.id) && note.time <= displayTime + travel + .06);
      const ids = display.map(note => note.id).join(",");
      if (ids !== noteSignature) { noteSignature = ids; setNotes(display); }
      const height = arena.current?.clientHeight ?? 0;
      for (const note of display) {
        const element = noteElements.current.get(note.id);
        if (element) element.style.transform = `translateY(${height * LINE * (1 - (note.time - displayTime) / travel)}px)`;
      }
      if (clock - lastStats >= .12) {
        lastStats = clock;
        setProgress(Math.min(1, Math.max(0, time / current.chart.duration)));
      }
      frame = requestAnimationFrame(refresh);
    };
    const audioTimer = setInterval(() => {
      if (!document.hidden && current.audio.context.state === "running" && (mode.current === "countdown" || mode.current === "playing")) schedule(current);
    }, 25);
    current.audio.context.addEventListener("statechange", checkContext);
    frame = requestAnimationFrame(refresh);
    return () => {
      clearInterval(audioTimer);
      cancelAnimationFrame(frame);
      current.audio.context.removeEventListener("statechange", checkContext);
    };
  }, [finish, inFlight, pause, transition]);

  function hit(lane: Lane, timeStamp: number) {
    const current = run.current;
    if (mode.current !== "playing" || !current || document.hidden || current.audio.context.state !== "running") return;
    const time = audibleClock(current.audio.context, timeStamp) - current.start + current.settings.offset / 1000;
    const note = rhythmMatch(lane, time, current.chart.notes, current.judged);
    const judgment = note ? rhythmJudgment(note.time - time) : "miss";
    if (note) current.judged.set(note.id, judgment);
    current.score = addJudgment(current.score, judgment, Boolean(note));
    setScore(current.score);
    setFeedback(last => ({ kind: judgment, serial: (last?.serial ?? 0) + 1 }));
    if (note) current.audio.tone(HITS, PITCHES[lane] * 2, .105, .35, current.audio.context.currentTime, "bell");
    laneAnimations.current[lane]?.cancel();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      laneAnimations.current[lane] = laneElements.current[lane]?.animate([{ filter: "brightness(1.35)", transform: "scale(.94)" }, { filter: "brightness(1)", transform: "scale(1)" }], { duration: 150, easing: "ease-out" });
    }
  }

  function press(event: KeyboardEvent<HTMLDivElement>) {
    if (!focused || !isGameKey(event)) return;
    if (event.key === "Escape" && inFlight) {
      event.preventDefault(); event.stopPropagation(); pause(); return;
    }
    const lane = KEYS.indexOf(event.code.replace("Key", "") as typeof KEYS[number]);
    if (lane < 0 || !inFlight) return;
    event.preventDefault();
    if (event.repeat || keys.current.has(event.code)) return;
    keys.current.add(event.code);
    hit(lane as Lane, event.timeStamp);
  }

  function touch(event: PointerEvent<HTMLButtonElement>, lane: Lane) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (pointers.current.has(event.pointerId) || mode.current !== "playing") return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    pointers.current.set(event.pointerId, lane);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    hit(lane, event.timeStamp);
  }

  function setting<K extends keyof RhythmSave["settings"]>(name: K, value: RhythmSave["settings"][K]) {
    const current = storage.current;
    persist({ ...current, settings: { ...current.settings, [name]: value } });
  }

  const count = score.counts.perfect + score.counts.great + score.counts.good + score.counts.miss;
  const accuracy = count ? score.points / (count * 100) : 0;
  const displayPlay = inFlight || phase === "paused" || (phase === "loading" && progress > 0);
  const controlText = text.instructions;
  return <article className="arcade-game rhythm-game" data-arcade="rhythm" data-phase={phase} data-level={saved.level} data-score={score.points} data-combo={score.combo}>
    <header className="arcade-title rhythm-title"><div><h2>{copy.games.rhythm.name}</h2><p>{copy.games.rhythm.description}</p></div>
      {inFlight && <button type="button" onClick={pause}>{text.pause}</button>}
    </header>
    {(phase === "menu" || (phase === "loading" && !displayPlay)) && <>
      <div className="rhythm-menu">
        <fieldset className="rhythm-levels"><legend>{copy.common.level}</legend>
          {GAME_LEVELS.map(level => <button key={level} type="button" aria-pressed={saved.level === level} disabled={phase === "loading"} onClick={() => persist({ ...storage.current, level })}>
            <strong>{copy.levels[level]}</strong><span>{number.format(rhythmChart(level).bpm)} BPM</span>
          </button>)}
        </fieldset>
        <button className="arcade-primary rhythm-play" type="button" disabled={phase === "loading"} onClick={() => void launch()}>{phase === "loading" ? copy.common.loading : text.play}</button>
      </div>
      <dl className="arcade-metrics rhythm-records"><GameMetric label={copy.common.best}>{number.format(best.points)}</GameMetric><GameMetric label={text.accuracy}>{percent.format(best.accuracy / 100)}</GameMetric><GameMetric label={text.bestCombo}>{number.format(best.combo)}</GameMetric><GameMetric label={text.rank}>{best.plays ? best.grade : "—"}</GameMetric><GameMetric label={copy.common.played}>{number.format(best.plays)}</GameMetric></dl>
      <details className="arcade-details"><summary>{text.tutorial}</summary><p>{controlText}</p></details>
    </>}
    {(phase === "menu" || phase === "paused" || phase === "results") && <details className="arcade-details rhythm-settings"><summary>{copy.common.settings}</summary>
      <div className="rhythm-settings-grid">
        {(["volume", "music", "hits", "speed", "offset"] as const).map(name => <label key={name} className="rhythm-slider">
          <span>{text[name]} <output>{number.format(saved.settings[name])}{name === "offset" ? ` ${text.timeUnit}` : name === "speed" ? "" : "%"}</output></span>
          <input type="range" min={name === "speed" ? 1 : name === "offset" ? -150 : 0} max={name === "speed" ? 4 : name === "offset" ? 150 : 100} step={name === "offset" ? 5 : 1} value={saved.settings[name]} onChange={event => setting(name, Number(event.target.value))}/>
        </label>)}
        <label><input type="checkbox" checked={saved.settings.muted} onChange={event => setting("muted",event.target.checked)}/> {text.mute}</label>
        <label><input type="checkbox" checked={saved.settings.guide} onChange={event => setting("guide",event.target.checked)}/> {text.guide}</label>
      </div>
    </details>}
    {error && <p className="rhythm-error" role="alert">{text.audioError}</p>}
    {displayPlay && <>
      <dl className="arcade-metrics rhythm-hud"><GameMetric label={copy.common.score}>{number.format(score.points)}</GameMetric><GameMetric label={text.combo}>{number.format(score.combo)}</GameMetric><GameMetric label={text.accuracy}>{percent.format(accuracy)}</GameMetric></dl>
      <progress className="rhythm-progress" aria-label={text.progress} max={1} value={progress}/>
      <div className="rhythm-board" ref={board} role="group" aria-label={controlText} tabIndex={0} onKeyDown={press} onKeyUp={event => keys.current.delete(event.code)} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) keys.current.clear();
      }}>
        <div className="rhythm-arena" ref={arena} aria-hidden="true">
          <div className="rhythm-columns">{LANES.map(lane => <div key={lane} data-lane={lane}/>)}</div>
          <div className="rhythm-line"/>
          {notes.filter(note => phase !== "paused" || !score.counts.miss || note.time >= progress * menuChart.duration - .15).map(note => <span className="rhythm-note" key={note.id} data-lane={note.lane} data-note={note.id} data-note-time={note.time} ref={node => {
            if (node) noteElements.current.set(note.id,node); else noteElements.current.delete(note.id);
          }}/>) }
          {feedback && <span className="rhythm-feedback" key={feedback.serial} data-kind={feedback.kind}>{text[feedback.kind]}</span>}
          {phase === "countdown" && <strong className="rhythm-countdown">{number.format(countdown)}</strong>}
        </div>
        <div className="rhythm-pads">{LANES.map(lane => <button key={lane} type="button" data-lane={lane} ref={node => {laneElements.current[lane]=node;}} aria-label={KEYS[lane]} disabled={phase === "paused"}
          onPointerDown={event => touch(event,lane)} onPointerUp={event => pointers.current.delete(event.pointerId)} onPointerCancel={event => pointers.current.delete(event.pointerId)} onLostPointerCapture={event => pointers.current.delete(event.pointerId)}
          onClick={event => { if (event.detail === 0) hit(lane,event.timeStamp); }}>{saved.settings.guide ? <kbd>{KEYS[lane]}</kbd> : <span>{number.format(lane+1)}</span>}</button>)}</div>
        {phase === "paused" && <div className="rhythm-pause"><h3>{copy.common.paused}</h3><div className="arcade-actions"><button className="arcade-primary" type="button" onClick={() => void launch(true)}>{text.resume}</button><button type="button" onClick={menu}>{text.back}</button></div></div>}
      </div>
    </>}
    {result && phase === "results" && <div className="rhythm-results" data-result-total={result.total}>
      <div className="rhythm-grade"><span>{text.grade}</span><strong>{result.grade}</strong></div>
      <div className="rhythm-result-body"><h3>{text.results} · {copy.levels[result.level]}</h3>{result.best && <p role="status">{text.newBest}</p>}
        <dl className="arcade-metrics"><GameMetric label={copy.common.score}>{number.format(result.score.points)}</GameMetric><GameMetric label={text.accuracy}>{percent.format(result.accuracy / 100)}</GameMetric><GameMetric label={text.bestCombo}>{number.format(result.score.best)}</GameMetric><GameMetric label={text.total}>{number.format(result.total)}</GameMetric></dl>
        <dl className="arcade-metrics rhythm-breakdown">{(["perfect", "great", "good", "miss"] as const).map(kind => <GameMetric key={kind} label={text[kind]}>{number.format(result.score.counts[kind])}</GameMetric>)}</dl>
        <div className="arcade-actions"><button className="arcade-primary" type="button" onClick={() => void launch()}>{text.retry}</button><button type="button" onClick={() => { menu(); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(".rhythm-levels button[aria-pressed='true']")?.focus()); }}>{text.choose}</button><button type="button" onClick={menu}>{text.back}</button></div>
      </div>
    </div>}
  </article>;
}
