"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { getGameMessages } from "../../../i18n/gameMessages";
import type { Locale } from "../../../i18n/types";
import { handleGameDialogKey, isGameKey } from "./gameUI";
import { GameStorageNotice } from "./GameStorageNotice";
import { GAME_LEVELS } from "./minesEngine";
import { rhythmTravel, type Lane } from "./rhythmEngine";
import { getRhythmRecord, RHYTHM_SPEEDS } from "./rhythmRecords";
import { getRhythmChart, RHYTHM_SONGS } from "./rhythmSongs";
import { useRhythmPop } from "./useRhythmPop";
import "./rhythm.css";

const LANES = [0, 1, 2, 3] as const;
const KEYS = ["D", "F", "J", "K"] as const;
const ICONS = {
  records: "M7 4h10v4a5 5 0 0 1-10 0V4ZM7 6H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 1v6m-4 0h8",
  help: "M9 9a3 3 0 1 1 4.5 2.6c-1.2.7-1.5 1.4-1.5 2.4M12 17h.01",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2",
  close: "m6 6 12 12M18 6 6 18",
  previous: "m15 5-7 7 7 7", next: "m9 5 7 7-7 7",
} as const;
type Panel = "records" | "help" | "settings";
function Icon({ name }: { name: keyof typeof ICONS }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={ICONS[name]}/></svg>;
}
function Dialog({ title, closeLabel, active, close, children }: { title: string; closeLabel: string; active: boolean; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    if (!active) return;
    const focus = () => {
      const panel = dialog.current;
      if (!panel?.contains(document.activeElement)) panel?.querySelector("button")?.focus({ preventScroll: true });
    };
    focus();
    const frame = requestAnimationFrame(focus);
    return () => cancelAnimationFrame(frame);
  }, [active]);
  return <div className="rhythm-overlay" onPointerDown={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="rhythm-dialog" ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId}
      onKeyDown={event => handleGameDialogKey(event, "button:not(:disabled), input:not(:disabled)", close)}>
      <header><h3 id={titleId}>{title}</h3><button className="rhythm-icon-button" type="button" aria-label={closeLabel} data-rhythm-action="close" onClick={close}><Icon name="close"/></button></header>{children}
    </div>
  </div>;
}

export function Rhythm({ locale, active }: { locale: Locale; active: boolean }) {
  const copy = getGameMessages(locale);
  const text = copy.rhythm;
  const game = useRhythmPop(active);
  const { save, song, chart, phase, score, result, pressed, visibleNotes, feedback, clock } = game;
  const [panel, setPanel] = useState<Panel | null>(null);
  const [direction, setDirection] = useState(1);
  const returnFocus = useRef<HTMLElement | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const resumeButton = useRef<HTMLButtonElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const returnToPlay = useRef(false);
  const arena = useRef<HTMLDivElement>(null);
  const noteElements = useRef(new Map<number, HTMLElement>());
  const keySources = useRef(new Set<string>());
  const pointerSources = useRef(new Set<number>());
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const percent = useMemo(() => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }), [locale]);
  const record = getRhythmRecord(save, chart);
  const songIndex = RHYTHM_SONGS.findIndex(item => item.id === song.id);
  const genre = { "electro-pop": text.electroPop, "future-bass": text.futureBass, "chiptune-edm": text.chiptuneEdm, "drum-and-bass": text.drumAndBass }[song.genre];
  const inFlight = phase === "countdown" || phase === "playing";
  const playingView = inFlight || phase === "paused";

  function showPanel(value: Panel, trigger: HTMLButtonElement) { returnFocus.current = trigger; setPanel(value); }
  function closePanel() { setPanel(null); requestAnimationFrame(() => { returnFocus.current?.focus({ preventScroll: true }); returnFocus.current = null; }); }
  function showSongSelection() { returnToPlay.current = true; game.menu(); }
  function selectRelative(delta: number) {
    if (phase !== "menu") return;
    setDirection(delta);
    game.selectSong(RHYTHM_SONGS[(songIndex + delta + RHYTHM_SONGS.length) % RHYTHM_SONGS.length].id);
  }
  useEffect(() => {
    if (!inFlight || !active) { keySources.current.clear(); pointerSources.current.clear(); }
  }, [inFlight, active]);
  useEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(() => {
      const options = { preventScroll: true };
      if (phase === "countdown") board.current?.focus(options);
      else if (phase === "paused" && !resumeButton.current?.closest('[role="dialog"]')?.contains(document.activeElement)) resumeButton.current?.focus(options);
      else if (phase === "results") resultHeading.current?.focus();
      else if (phase === "menu" && returnToPlay.current) {
        returnToPlay.current = false;
        playButton.current?.focus(options);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [active, phase]);
  useEffect(() => {
    if (!playingView) return;
    let frame = 0;
    const draw = () => {
      const height = arena.current?.clientHeight ?? 0;
      const time = clock();
      const travel = rhythmTravel(save.settings.speed);
      for (const note of visibleNotes) {
        const node = noteElements.current.get(note.id);
        if (!node) continue;
        const y = height * .83 * (1 - (note.time - time) / travel);
        const head = note.holding ? Math.min(height * .83, y) : y;
        node.style.transform = `translateY(calc(${head}px - 50%))`;
        if (note.endTime !== undefined) {
          const endY = height * .83 * (1 - (note.endTime - time) / travel);
          node.style.setProperty("--hold-length", `${Math.max(0, Math.min(height * .83, y) - endY)}px`);
        }
      }
      if (phase !== "paused") frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [playingView, visibleNotes, clock, save.settings.speed, phase]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!active || !isGameKey(event)) return;
    if (event.key === "Escape" && inFlight) { event.preventDefault(); event.stopPropagation(); game.pause(); return; }
    const lane = KEYS.indexOf(event.code.replace("Key", "") as typeof KEYS[number]);
    if (lane < 0 || !inFlight) return;
    event.preventDefault(); event.stopPropagation();
    if (event.repeat || keySources.current.has(event.code)) return;
    keySources.current.add(event.code);
    game.press(`key:${event.code}`, lane as Lane, event.timeStamp);
  }
  function onKeyUp(event: KeyboardEvent<HTMLDivElement>) {
    if (!keySources.current.has(event.code)) return;
    event.preventDefault(); event.stopPropagation(); keySources.current.delete(event.code);
    game.release(`key:${event.code}`, event.timeStamp);
  }
  function pointerDown(event: PointerEvent<HTMLButtonElement>, lane: Lane) {
    if ((event.pointerType === "mouse" && event.button !== 0) || phase !== "playing" || pointerSources.current.has(event.pointerId)) return;
    event.preventDefault(); event.currentTarget.focus({ preventScroll: true });
    pointerSources.current.add(event.pointerId); event.currentTarget.setPointerCapture?.(event.pointerId);
    game.press(`pointer:${event.pointerId}`, lane, event.timeStamp);
  }
  function pointerEnd(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    if (!pointerSources.current.delete(event.pointerId)) return;
    game.release(`pointer:${event.pointerId}`, event.timeStamp, cancelled);
  }
  const duration = `${Math.floor(song.duration / 60)}:${String(Math.floor(song.duration % 60)).padStart(2, "0")}`;
  const countText = (count: number) => text.noteCount.replace("{count}", number.format(count));
  return <article className="arcade-game rhythm-game" data-arcade="rhythm" data-phase={phase} data-level={save.level} data-song={song.id} data-score={score.points} data-combo={score.combo} data-save-status={game.storageStatus ?? "ready"}>
    <div className="rhythm-shell" inert={panel ? true : undefined}>
      {!playingView && <header className="rhythm-header"><div className="rhythm-brand"><small>SAME STUDIO ARCADE</small><h2>RHYTHM <span>POP</span></h2></div><div className="rhythm-tools">
        {(["records", "help", "settings"] as const).map(name => <button key={name} type="button" className="rhythm-icon-button" data-rhythm-action={name} aria-label={name === "settings" ? copy.common.settings : text[name]} aria-haspopup="dialog" disabled={phase === "loading"} onClick={event => showPanel(name,event.currentTarget)}><Icon name={name}/></button>)}
      </div></header>}
      {(phase === "menu" || phase === "loading") && <div className="rhythm-menu">
        <div className="rhythm-selection" onPointerDown={event => { if (event.pointerType === "touch") swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY }; }} onPointerUp={event => {
          const start = swipe.current; swipe.current = null; if (!start || start.id !== event.pointerId) return;
          const x = event.clientX - start.x, y = event.clientY - start.y; if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.3) selectRelative(x < 0 ? 1 : -1);
        }} onPointerCancel={() => { swipe.current = null; }}>
          <button className="rhythm-icon-button" type="button" aria-label={text.previousSong} data-rhythm-action="previous" disabled={phase === "loading"} onClick={() => selectRelative(-1)}><Icon name="previous"/></button>
          <div className="rhythm-song" data-direction={direction} key={song.id}><div className="rhythm-cover" data-song={song.id} aria-hidden="true"><span/></div><div className="rhythm-song-info"><h3>{song.title}</h3><p>{genre}</p><p>{number.format(song.bpm)} BPM · {duration}</p><button type="button" className="rhythm-preview" data-rhythm-action="preview" disabled={game.previewLoading || phase === "loading"} aria-pressed={game.previewing} aria-label={game.previewLoading ? copy.common.loading : game.previewing ? text.stopPreview : text.preview} onClick={() => void game.togglePreview()}><span aria-hidden="true">{game.previewing ? "■" : "▶"}</span><span className="rhythm-preview-label">{game.previewLoading ? copy.common.loading : game.previewing ? text.stopPreview : text.preview}</span></button></div></div>
          <button className="rhythm-icon-button" type="button" aria-label={text.nextSong} data-rhythm-action="next" disabled={phase === "loading"} onClick={() => selectRelative(1)}><Icon name="next"/></button>
        </div>
        <div className="rhythm-dots" aria-hidden="true">{RHYTHM_SONGS.map(item => <span key={item.id} aria-current={item.id === song.id}/>)}</div>
        <fieldset className="rhythm-levels"><legend>{copy.common.level}</legend>{GAME_LEVELS.map(level => <button key={level} data-level={level} type="button" aria-pressed={save.level === level} disabled={phase === "loading"} onClick={() => game.selectLevel(level)}><strong>{copy.levels[level]}</strong><span>{countText(getRhythmChart(song.id, level).notes.length)}</span></button>)}</fieldset>
        <button ref={playButton} className="arcade-primary rhythm-play" type="button" disabled={phase === "loading"} onClick={() => void game.start()}>{phase === "loading" ? copy.common.loading : `▶ ${text.play}`}</button>
        <p className="rhythm-best">{record ? `${copy.common.best} ${number.format(record.points)} · ${text.rank} ${record.grade}` : text.noRecord}</p>
      </div>}
      {game.error && <p className="rhythm-error" role="alert">{text.audioError}</p>}
      {playingView && <div className="rhythm-gameplay">
        <div className="rhythm-hud"><p><b>{song.title}</b><br/>{copy.levels[chart.level]}</p><p>{copy.common.score}<br/><strong>{number.format(score.points)}</strong></p></div>
        <progress className="rhythm-progress" aria-label={text.progress} max={1} value={game.progress}/>
        <div className="rhythm-board" ref={board} role="group" aria-label={text.instructions} tabIndex={inFlight ? 0 : -1} onKeyDown={onKeyDown} onKeyUp={onKeyUp} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) game.pause(); }}>
          <div className="rhythm-arena" ref={arena} aria-hidden="true"><div className="rhythm-columns">{LANES.map(lane => <div key={lane} data-lane={lane} data-pressed={Boolean(pressed[lane])}/>)}</div><div className="rhythm-line"/>
            {visibleNotes.map(note => <span className="rhythm-note" key={note.id} data-note={note.id} data-lane={note.lane} data-note-time={note.time} data-end-time={note.endTime} data-hold={note.endTime !== undefined} data-holding={note.holding} ref={node => { if (node) noteElements.current.set(note.id,node); else noteElements.current.delete(note.id); }}/>) }
            {score.combo > 0 && <div className="rhythm-combo" key={score.combo}>{number.format(score.combo)}<small>{text.combo}</small></div>}
            {game.laneFeedback.map((hit, lane) => hit && <span className="rhythm-ripple" key={`${lane}:${hit.serial}`} data-lane={lane}/>)}
            {feedback && <span className="rhythm-feedback" key={feedback.serial} data-kind={feedback.kind}>{text[feedback.kind]}</span>}
            {game.countdown >= 0 && <strong className="rhythm-countdown" key={game.countdown}><span>{game.countdown ? number.format(game.countdown) : "GO"}</span></strong>}
          </div>
          <div className="rhythm-pads" inert={phase === "paused"}>{LANES.map(lane => <button key={lane} type="button" data-lane={lane} data-pressed={Boolean(pressed[lane])} aria-keyshortcuts={KEYS[lane]} disabled={phase === "paused"} onPointerDown={event => pointerDown(event,lane)} onPointerMove={event => { if (!pointerSources.current.has(event.pointerId)) return; const r = event.currentTarget.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) pointerEnd(event,true); }} onPointerUp={event => pointerEnd(event)} onPointerCancel={event => pointerEnd(event,true)} onLostPointerCapture={event => pointerEnd(event,true)} onClick={event => { if (event.detail === 0 && phase === "playing") { const source = `click:${lane}`; game.press(source,lane,event.timeStamp); game.release(source,event.timeStamp); } }}>{save.settings.guide ? <kbd>{KEYS[lane]}</kbd> : <span>{number.format(lane + 1)}</span>}</button>)}</div>
          {phase === "paused" && <div className="rhythm-overlay rhythm-pause"><div className="rhythm-dialog" role="dialog" aria-modal="true" aria-label={copy.common.paused}
            onKeyDown={event => handleGameDialogKey(event, "button:not(:disabled)")}>
            <h3>{copy.common.paused}</h3><p>{song.title} · {copy.levels[chart.level]}</p><div className="rhythm-actions"><button ref={resumeButton} type="button" className="arcade-primary" data-rhythm-action="resume" onClick={() => void game.resume()}>{text.resume}</button><button type="button" data-rhythm-action="retry" onClick={() => void game.start()}>{text.restart}</button><button type="button" data-rhythm-action="menu" onClick={showSongSelection}>{text.songSelect}</button></div>
          </div></div>}
        </div>
        <div className="rhythm-bottom"><span>{text.accuracy} {percent.format(game.accuracy / 100)}</span><button type="button" disabled={!inFlight} onClick={game.pause}>{text.pause}</button></div>
      </div>}
      {result && phase === "results" && <div className="rhythm-result rhythm-results" data-result-total={result.total}><h3 ref={resultHeading} tabIndex={-1}>{text.complete}</h3><p>{song.title} · {copy.levels[result.level]}</p><strong className="rhythm-grade" data-grade={result.grade}>{result.grade}</strong><strong className="rhythm-result-score">{number.format(result.score.points)}</strong>{result.best && <p className="rhythm-new-record" role="status">{text.newRecord}</p>}
        <dl className="rhythm-record-list rhythm-breakdown">{([[text.accuracy,percent.format(result.accuracy / 100)],[text.bestCombo,number.format(result.score.best)],[text.total,number.format(result.total)], ...(["perfect","great","good","miss"] as const).map(kind => [text[kind],number.format(result.score.counts[kind])])] as [string,string][]).map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <div className="rhythm-actions"><button className="arcade-primary" type="button" data-rhythm-action="retry" onClick={() => void game.start()}>{text.retry}</button><button type="button" data-rhythm-action="menu" onClick={showSongSelection}>{text.songSelect}</button></div>
      </div>}
      {!playingView && !panel && <GameStorageNotice status={game.storageStatus} locale={locale} onRetry={game.retryStorage} />}
    </div>
    {panel && <Dialog title={panel === "settings" ? copy.common.settings : text[panel]} closeLabel={text.close} active={active} close={closePanel}>
      {panel === "help" && <><p>{text.instructions}</p><p>{text.holdHelp}</p><p>{text.holdPolicy}</p><p>{text.emptyInputHelp}</p><p>{text.offsetHelp}</p></>}
      {panel === "records" && <><p>{song.title} · {copy.levels[chart.level]}</p>{record ? <dl className="rhythm-record-list">{([[copy.common.best,number.format(record.points)],[text.accuracy,percent.format(record.accuracy / 100)],[text.bestCombo,number.format(record.combo)],[text.rank,record.grade],[copy.common.played,number.format(record.plays)]] as [string,string][]).map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : <p>{text.noRecord}</p>}{save.legacy && <><h4>{text.legacyRecords}</h4><p>{copy.levels[save.level]} · {copy.common.best} {number.format(save.legacy.records[save.level].points)} · {copy.common.played} {number.format(save.legacy.records[save.level].plays)}</p></>}</>}
      {panel === "settings" && <div className="rhythm-settings-grid">{(["volume","music","hits","speed","offset"] as const).map(name => <label className="rhythm-slider" key={name}><span>{text[name]} <output>{number.format(save.settings[name])}{name === "offset" ? ` ${text.timeUnit}` : name === "speed" ? "×" : "%"}</output></span><input type="range" min={name === "speed" ? RHYTHM_SPEEDS[0] : name === "offset" ? -200 : 0} max={name === "speed" ? RHYTHM_SPEEDS[RHYTHM_SPEEDS.length - 1] : name === "offset" ? 200 : 100} step={name === "speed" ? .25 : name === "offset" ? 5 : 1} value={save.settings[name]} onChange={event => game.updateSettings({ [name]: Number(event.target.value) })}/></label>)}<label><input type="checkbox" checked={save.settings.muted} onChange={event => game.updateSettings({ muted:event.target.checked })}/> {text.mute}</label><label><input type="checkbox" checked={save.settings.guide} onChange={event => game.updateSettings({ guide:event.target.checked })}/> {text.guide}</label><p>{text.offsetHelp}</p></div>}
      <GameStorageNotice status={game.storageStatus} locale={locale} onRetry={game.retryStorage} />
    </Dialog>}
  </article>;
}
