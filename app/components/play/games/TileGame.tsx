"use client";

import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { getGameMessages, type GameMessages } from "../../../i18n/gameMessages";
import type { Locale } from "../../../i18n/types";
import { GameStorageNotice, useGameStorageStatus } from "./GameStorageNotice";
import { editGameRaw } from "./gameStorage";
import { handleGameDialogKey, isGameKey, useGameActivity } from "./gameUI";
import { commitTileGame, initializeTileGame, loadTileGame, newTileGame, shiftTiles, TILE_SAVE, tileOutcome, type Tile, type TileDirection, type TileSave } from "./tileEngine";
import { TILE_MOTION, tileSwipe, tileTransform } from "./tileMotion";
import { newGameOperationId, transactGameStorage } from "./transactionalGameStorage";
import { useTileMotion } from "./useTileMotion";
import "./tile-game.css";

const DIRECTIONS: Record<string, TileDirection> = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
};
const ICONS = {
  reset: "M4 11a8 8 0 1 1 2 7M4 5v6h6",
  records: "M7 4h10v4a5 5 0 0 1-10 0V4ZM7 6H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 1v6m-4 0h8",
  help: "M9.1 9a3 3 0 1 1 4.7 2.3c-1.4 1-1.8 1.4-1.8 2.8M12 17.1h.01",
  close: "m6 6 12 12M18 6 6 18",
  star: "m12 2.5 2.8 6 6.2.7-4.7 4.4 1.3 6.4-5.6-3.2-5.6 3.2 1.3-6.4L3 9.2l6.2-.7L12 2.5Z",
} as const;

type Panel = "records" | "help" | "confirm";

function TileIcon({ name }: { name: keyof typeof ICONS }) {
  return <svg className="tile-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {name === "help" && <circle cx="12" cy="12" r="9"/>}
    <path d={ICONS[name]}/>
  </svg>;
}

const TileSlots = memo(function TileSlots() {
  return <div className="tile-cells" aria-hidden="true">{Array.from({ length: 16 }, (_, index) => <div key={index}/>)}</div>;
});

const TilePiece = memo(function TilePiece({ id, value, cell }: Tile) {
  return <div className="tile-piece" data-tile-id={id} data-tile-value={value} data-coordinate={cell} style={{ transform: tileTransform(cell) }} aria-hidden="true">
    <span className="tile-face" data-rank={Math.min(12, Math.log2(value))} style={{ "--tile-digits": String(value).length } as CSSProperties}>{value}</span>
  </div>;
});

function TileDialog({ name, title, active, close, children }: {
  name: Panel | "won" | "lost"; title: string; active: boolean;
  close?: { label: string; run: () => void };
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    if (active) dialog.current?.querySelector<HTMLElement>("[data-initial-focus]")?.focus({ preventScroll: true });
  }, [active, name]);
  return <div className="tile-overlay" onPointerDown={event => { if (event.target === event.currentTarget) close?.run(); }}>
    <div ref={dialog} className={name === "won" || name === "lost" ? "tile-dialog tile-result" : "tile-dialog"} data-tile-panel={name} role="dialog" aria-modal="true" aria-labelledby={titleId}
      onKeyDown={event => handleGameDialogKey(event, "button:not(:disabled)", close?.run)}>
      <header className="tile-dialog-heading">
        <h3 id={titleId}>{title}</h3>
        {close && name !== "confirm" && <button type="button" className="tile-icon-button" aria-label={close.label} onClick={close.run} data-initial-focus><TileIcon name="close"/></button>}
      </header>
      {children}
    </div>
  </div>;
}

const TileCounter = memo(function TileCounter({ label, value, actual, number, active, children }: {
  label: string; value: number; actual: number; number: Intl.NumberFormat; active: boolean; children?: ReactNode;
}) {
  const numeral = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const [initial] = useState(value);
  useLayoutEffect(() => {
    const node = numeral.current;
    if (!node) return;
    const paint = (next: number) => { shown.current = next; node.textContent = number.format(next); };
    const previous = shown.current;
    if (!active || previous >= value || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      paint(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / TILE_MOTION.score);
      paint(previous + Math.floor((value - previous) * (1 - (1 - progress) ** 2)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, number, value]);
  return <div className="tile-counter"><dt>{label}</dt><dd aria-label={number.format(actual)}><span ref={numeral} aria-hidden="true">{number.format(initial)}</span>{children}</dd></div>;
});

function TileRecords({ state, number, copy, summary = false }: { state: TileSave; number: Intl.NumberFormat; copy: GameMessages["common"]; summary?: boolean }) {
  const values: [string, number][] = [[copy.score, state.score], [copy.best, state.best]];
  if (!summary) values.push([copy.moves, state.moves], [copy.biggest, Math.max(...state.tiles.map(tile => tile.value))]);
  return <dl className="tile-records">{values.map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{number.format(amount)}</dd></div>)}</dl>;
}

export function TileGame({ active, locale }: { active: boolean; locale: Locale }) {
  const { common, tiles: copy } = getGameMessages(locale);
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const [state, setState] = useState(() => loadTileGame());
  const latest = useRef(state);
  const ready = useRef(false);
  const mounted = useRef(false);
  const writing = useRef(false);
  const queued = useRef<{ before: TileSave; next: TileSave } | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const { status: storageStatus, setStatus: setStorageStatus } = useGameStorageStatus(TILE_SAVE);
  const [panel, setPanel] = useState<Panel | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const focusReturn = useRef<HTMLElement | null>(null);
  const pointer = useRef<{ id: number; x: number; y: number; size: number } | null>(null);
  const summaryId = useId();
  const playable = useGameActivity(active);
  const { scene, pending, full, play, settle } = useTileMotion(state, latest, layer, playable);
  const status = tileOutcome(state);
  const result = scene.phase === "sliding" ? "playing" : tileOutcome(scene.state);
  const modal = panel ?? (result === "playing" ? null : result);

  useEffect(() => {
    let active = true;
    mounted.current = true;
    setStorageStatus("pending");
    const initial = { ...latest.current, session: latest.current.session ?? newGameOperationId() };
    void transactGameStorage(TILE_SAVE, raw => editGameRaw(TILE_SAVE, raw, storage => initializeTileGame(initial, storage))).then(result => {
      if (!active) return;
      if (result.status === "committed") {
        latest.current = result.value.state;
        setState(result.value.state);
        settle(result.value.state);
      }
      ready.current = true;
      setStorageStatus(result.status === "committed" && result.value.persisted ? null : "failed");
    });
    return () => { active = false; mounted.current = false; };
  }, [setStorageStatus, settle]);
  const clearPointer = useCallback(() => {
    const id = pointer.current?.id;
    pointer.current = null;
    if (id !== undefined && board.current?.hasPointerCapture?.(id)) board.current.releasePointerCapture(id);
  }, []);
  useEffect(() => {
    window.addEventListener("resize", clearPointer);
    window.addEventListener("orientationchange", clearPointer);
    window.visualViewport?.addEventListener("resize", clearPointer);
    return () => {
      window.removeEventListener("resize", clearPointer);
      window.removeEventListener("orientationchange", clearPointer);
      window.visualViewport?.removeEventListener("resize", clearPointer);
      clearPointer();
    };
  }, [clearPointer]);
  useLayoutEffect(() => {
    if (!playable || modal) clearPointer();
    if (!modal && playable && focusReturn.current) {
      focusReturn.current.focus({ preventScroll: true });
      focusReturn.current = null;
    }
  }, [clearPointer, modal, playable]);

  async function flush() {
    if (writing.current || !queued.current) return;
    writing.current = true;
    if (mounted.current) { setCanRetry(false); setStorageStatus("pending"); }
    let conflicted = false;
    while (queued.current) {
      const edit = queued.current;
      queued.current = null;
      const result = await transactGameStorage(TILE_SAVE, raw => editGameRaw(TILE_SAVE, raw, storage => commitTileGame(edit.before, edit.next, storage)));
      if (result.status !== "committed" || !result.value.persisted) {
        queued.current = { before: edit.before, next: latest.current };
        if (mounted.current) { setCanRetry(true); setStorageStatus("failed"); }
        writing.current = false;
        return;
      }
      const confirmed = result.value.state;
      conflicted ||= result.value.conflicted;
      if (mounted.current && !queued.current && (conflicted || confirmed.best !== latest.current.best)) {
        latest.current = confirmed;
        setState(confirmed);
        settle(confirmed);
      }
    }
    writing.current = false;
    if (mounted.current) setStorageStatus(conflicted ? "conflict" : null);
  }

  function commit(next: TileSave) {
    queued.current = { before: queued.current?.before ?? latest.current, next };
    latest.current = next;
    setState(next);
    void flush();
  }

  function move(direction: TileDirection) {
    if (!ready.current || !playable || modal || document.hidden || tileOutcome(latest.current) !== "playing" || full()) return;
    const previous = latest.current;
    const next = shiftTiles(previous, direction);
    if (next.state === previous) return;
    commit(next.state);
    play(previous, next);
  }

  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (!playable || modal || !isGameKey(event)) return;
    const direction = DIRECTIONS[event.code] ?? DIRECTIONS[event.key];
    if (!direction) return;
    event.preventDefault();
    move(direction);
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (modal || document.hidden) return;
    if (!event.isPrimary) { clearPointer(); return; }
    if (event.button !== 0 || pointer.current) return;
    event.currentTarget.focus({ preventScroll: true });
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, size: event.currentTarget.clientWidth };
    if (event.currentTarget.setPointerCapture) {
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Canceled or synthetic pointers cannot be captured. */ }
    }
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    pointer.current = null;
    if (start.size !== event.currentTarget.clientWidth) return;
    const direction = tileSwipe(event.clientX - start.x, event.clientY - start.y, start.size);
    if (direction) move(direction);
  }

  function cancelPointer(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current?.id === event.pointerId) pointer.current = null;
  }

  function openPanel(name: Panel, trigger: HTMLElement) {
    settle(latest.current);
    focusReturn.current = trigger;
    setPanel(name);
  }

  function reset(trigger: HTMLElement) {
    if (latest.current.moves > 0 && tileOutcome(latest.current) !== "lost") openPanel("confirm", trigger);
    else beginOver();
  }

  function replace(next: TileSave) {
    if (!ready.current) return;
    commit(next);
    settle(next);
    focusReturn.current = board.current;
    setPanel(null);
    // The board is already interactive when there was no dialog to close.
    board.current?.focus({ preventScroll: true });
  }

  function beginOver() { replace({ ...newTileGame(latest.current.best), session: newGameOperationId() }); }

  const tileValues = new Map(scene.state.tiles.map(tile => [tile.cell, tile.value]));
  const boardText = Array.from({ length: 4 }, (_, row) => Array.from({ length: 4 }, (_, column) => {
    const value = tileValues.get(row * 4 + column);
    return value === undefined ? copy.emptyCell : number.format(value);
  }).join(", ")).join(". ");
  const feedback = scene.phase === "contact" ? scene.plan : undefined;
  const record = Boolean(feedback && feedback.after.best === feedback.after.score && feedback.after.best > feedback.before.best);
  const close = { label: copy.close, run: () => setPanel(null) };
  const dialogTitle = modal === "records" ? copy.records : modal === "help" ? copy.help : modal === "confirm" ? common.newGame : modal === "won" ? copy.win : copy.lost;
  const savingNotice = <GameStorageNotice status={storageStatus} locale={locale} onRetry={canRetry ? () => { void flush(); } : undefined}/>;

  return <article className="arcade-game tile-game" data-arcade="game-2048" data-state={status} data-moves={state.moves} data-score={state.score} data-motion={scene.phase} data-pending={pending} data-save-state={storageStatus ?? "ready"}>
    <div className="tile-layout" inert={Boolean(modal)}>
      <header className="tile-header">
        <div className="tile-heading"><h2>2048</h2><p>{copy.tagline}</p></div>
        <button type="button" className="tile-primary tile-reset" data-tile-action="reset" onClick={event => reset(event.currentTarget)}><TileIcon name="reset"/>{common.newGame}</button>
      </header>
      <dl className="tile-scores">
        <TileCounter label={common.score} value={scene.state.score} actual={state.score} number={number} active={playable}/>
        <TileCounter label={common.best} value={scene.state.best} actual={state.best} number={number} active={playable}>
          {record && <span className="tile-best-rise" role="status" key={scene.state.moves}><TileIcon name="star"/><span className="tile-sr-only">{copy.newBest}</span></span>}
        </TileCounter>
      </dl>
      <div className="tile-play">
        <div className="tile-board" aria-label={copy.board} aria-describedby={summaryId} role="group" tabIndex={0} ref={board} onKeyDown={key}
          onPointerDown={start} onPointerUp={end} onPointerCancel={cancelPointer} onLostPointerCapture={cancelPointer}>
          <span className="tile-sr-only" id={summaryId}>{copy.boardSummary.replace("{cells}", boardText)}</span>
          <TileSlots/>
          <div className="tile-pieces" ref={layer}>
            {scene.state.tiles.map(tile => <TilePiece key={tile.id} {...tile}/>)}
            {feedback?.mergeEffects.map(tile => <div key={`score:${scene.state.moves}:${tile.id}`} className="tile-piece tile-burst" data-gain={tile.value} aria-hidden="true" style={{ transform: tileTransform(tile.cell) }}>
              <span>+{number.format(tile.value)}</span>
            </div>)}
          </div>
        </div>
      </div>
      <div className="tile-footer">
        <button type="button" data-tile-action="records" aria-haspopup="dialog" onClick={event => openPanel("records", event.currentTarget)}><TileIcon name="records"/>{copy.records}</button>
        <button type="button" data-tile-action="help" className="tile-icon-button" aria-label={copy.help} aria-haspopup="dialog" onClick={event => openPanel("help", event.currentTarget)}><TileIcon name="help"/></button>
      </div>
    </div>
    {!modal && savingNotice}
    {modal && <TileDialog name={modal} title={dialogTitle} active={active} close={panel ? close : undefined}>
      {savingNotice}
      {modal === "records" && <TileRecords state={state} number={number} copy={common}/>}
      {modal === "help" && <div className="tile-help"><p>{copy.guidance}</p><p>{copy.goal}</p></div>}
      {modal === "confirm" && <>
        <p>{common.confirmReset}</p>
        <div className="tile-dialog-actions">
          <button type="button" data-initial-focus onClick={close.run}>{common.cancel}</button>
          <button type="button" className="tile-primary" data-tile-action="confirm" onClick={beginOver}>{common.newGame}</button>
        </div>
      </>}
      {modal === "won" && <>
        <div className="tile-win-mark" aria-hidden="true"><TileIcon name="star"/><strong>2048</strong><TileIcon name="star"/></div>
        <TileRecords state={state} number={number} copy={common} summary/>
        <div className="tile-dialog-actions">
          <button type="button" data-tile-action="new-game" onClick={event => reset(event.currentTarget)}>{common.newGame}</button>
          <button type="button" className="tile-primary" data-tile-action="continue" data-initial-focus onClick={() => replace({ ...latest.current, continued: true })}>{common.continue}</button>
        </div>
      </>}
      {modal === "lost" && <>
        <TileRecords state={state} number={number} copy={common}/>
        <div className="tile-dialog-actions"><button type="button" className="tile-primary" data-tile-action="retry" data-initial-focus onClick={beginOver}>{copy.retry}</button></div>
      </>}
    </TileDialog>}
  </article>;
}
