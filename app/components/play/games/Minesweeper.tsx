"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { getGameMessages, type GameMessages } from "../../../i18n/gameMessages";
import type { Locale } from "../../../i18n/types";
import { ConfirmGameAction, elapsedLabel, GameMetric, isGameKey, useGameActivity } from "./gameUI";
import { readGame, saveGame } from "./gameStorage";
import { GAME_LEVELS, MAX_MINE_TIME, MINE_CONFIG, MINE_SAVE, mineFlag, mineReveal, newMineBoard, newMineSave, updateMineSave, validateMineSave, type GameLevel, type MineBoard, type MineSave } from "./minesEngine";
import "./minesweeper.css";

function MineSymbol({ kind }: { kind: "flag" | "mine" | "wrong" }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" width="20" height="20">
    {kind === "mine" ? <><circle cx="12" cy="12" r="6" fill="currentColor"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2.2 2.2m9.6 9.6L19 19M19 5l-2.2 2.2m-9.6 9.6L5 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/><circle cx="10" cy="10" r="1.2" fill="var(--arcade-surface)"/></>
      : <><path d="M6 20h8M9 19V5m0 1h9l-3 3 3 3H9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>{kind === "wrong" && <path d="m4 4 16 16" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/>}</>}
  </svg>;
}

type MineAction = "reveal" | "flag";
const MineGrid = memo(function MineGrid({ board, copy, locale, flagMode, enabled, act }: { board: MineBoard; copy: GameMessages["mines"]; locale: Locale; flagMode: boolean; enabled: boolean; act: (action: MineAction, index: number, pointer?: boolean) => void }) {
  const grid = useRef<HTMLDivElement>(null);
  const [tabCell, setTabCell] = useState(0);
  const hold = useRef<{ pointer: number; index: number; x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const suppress = useRef<number | null>(null);
  const { columns, rows } = MINE_CONFIG[board.level];
  const mines = useMemo(() => new Set(board.mines), [board.mines]);
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const cancelHold = useCallback(() => {
    if (hold.current) clearTimeout(hold.current.timer);
    hold.current = null;
  }, []);
  useEffect(() => cancelHold, [enabled, cancelHold]);
  function press(event: PointerEvent<HTMLButtonElement>, index: number) {
    suppress.current = null;
    if (!enabled || event.pointerType !== "touch") return;
    cancelHold();
    const { pointerId, clientX, clientY } = event;
    hold.current = { pointer: pointerId, index, x: clientX, y: clientY, timer: setTimeout(() => {
      suppress.current = index;
      hold.current = null;
      act("flag", index);
    }, 430) };
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (hold.current?.pointer === event.pointerId && Math.hypot(event.clientX - hold.current.x, event.clientY - hold.current.y) > 8) cancelHold();
  }
  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (!enabled || !isGameKey(event) || !(event.target instanceof HTMLElement)) return;
    const index = Number(event.target.dataset.cell);
    if (!Number.isInteger(index)) return;
    const x = index % columns;
    const y = Math.floor(index / columns);
    const movement: Record<string, number> = {
      ArrowLeft: y * columns + Math.max(0, x - 1), ArrowRight: y * columns + Math.min(columns - 1, x + 1),
      ArrowUp: Math.max(0, y - 1) * columns + x, ArrowDown: Math.min(rows - 1, y + 1) * columns + x,
    };
    if (Object.hasOwn(movement, event.key)) {
      event.preventDefault();
      grid.current?.querySelector<HTMLButtonElement>(`[data-cell="${movement[event.key]}"]`)?.focus();
    } else if (event.code === "KeyF" && !event.repeat) {
      event.preventDefault();
      act("flag", index);
    } else if ((event.key === "Enter" || event.code === "Space") && !event.repeat) {
      event.preventDefault();
      act("reveal", index);
    } else if (event.repeat && (event.key === "Enter" || event.code === "Space")) {
      event.preventDefault();
    }
  }
  return <div className="mine-scroll" onScroll={cancelHold}>
    <div ref={grid} className="mine-board" role="group" aria-label={copy.board} aria-disabled={!enabled} onKeyDown={key} style={{ "--mine-columns": columns } as CSSProperties} onContextMenu={event => event.preventDefault()}>
      {board.cells.map((cell, index) => {
        const count = board.counts[index] ?? 0;
        const mine = mines.has(index);
        const showMine = board.status === "lost" && mine && cell !== 1;
        const wrong = board.status === "lost" && cell === 1 && !mine;
        const state = showMine ? "mine" : wrong ? "wrongFlag" : cell === 1 ? "flag" : cell === 2 ? "revealed" : "hidden";
        const coordinate = copy.cell.replace("{row}", number.format(Math.floor(index / columns) + 1)).replace("{column}", number.format(index % columns + 1));
        return <button className="mine-cell" type="button" key={index} data-cell={index} data-state={state} data-count={cell === 2 ? count : undefined} data-exploded={index === board.exploded || undefined}
          tabIndex={index === tabCell ? 0 : -1} aria-label={`${coordinate}, ${copy[state].replace("{count}", number.format(count))}`}
          onFocus={() => setTabCell(index)} onPointerDown={event => press(event, index)} onPointerMove={move} onPointerUp={cancelHold} onPointerCancel={cancelHold} onLostPointerCapture={cancelHold}
          onContextMenu={event => {
            if (event.button !== 2 || hold.current || suppress.current === index) return;
            act("flag", index, true);
          }}
          onClick={event => {
            const prior = suppress.current;
            suppress.current = null;
            if (prior === index && event.detail > 0) return;
            act(flagMode && cell !== 2 ? "flag" : "reveal", index, event.detail > 0);
          }}>
          {showMine ? <MineSymbol kind="mine"/> : wrong ? <MineSymbol kind="wrong"/> : cell === 1 ? <MineSymbol kind="flag"/> : cell === 2 && count > 0 ? number.format(count) : null}
        </button>;
      })}
    </div>
  </div>;
});

export function Minesweeper({ active, locale }: { active: boolean; locale: Locale }) {
  const copy = getGameMessages(locale);
  const [data, setData] = useState(() => readGame(MINE_SAVE, validateMineSave) ?? newMineSave());
  const live = useRef(data);
  const [flagMode, setFlagMode] = useState(false);
  const [confirm, setConfirm] = useState<GameLevel | "reset" | null>(null);
  const [clock, setClock] = useState<{ level: GameLevel; time: number } | null>(null);
  const focusReturn = useRef<HTMLElement | null>(null);
  const running = useRef<{ level: GameLevel; start: number } | null>(null);
  const playable = useGameActivity(active);
  const board = data.boards[data.level];
  const record = data.records[data.level];
  const { columns, rows, mines } = MINE_CONFIG[data.level];
  const started = board.status === "playing";
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const percent = useMemo(() => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }), [locale]);
  const numberOfFlags = useMemo(() => board.cells.filter(cell => cell === 1).length, [board.cells]);
  const commit = useCallback((next: MineSave) => {
    live.current = next;
    saveGame(MINE_SAVE, next);
    setData(next);
  }, []);
  const snapshot = useCallback((current: MineBoard) => {
    const run = running.current;
    return run?.level === current.level && current.status === "playing"
      ? { ...current, elapsed: Math.min(MAX_MINE_TIME, Math.max(current.elapsed, Math.round(performance.now() - run.start))) }
      : current;
  }, []);
  useEffect(() => {
    if (!playable || !started || confirm) return;
    const level = data.level;
    const base = live.current.boards[level].elapsed;
    running.current = { level, start: performance.now() - base };
    let lastSave = base;
    const checkpoint = () => {
      const current = live.current;
      const board = current.boards[level];
      const next = snapshot(board);
      if (next === board) return;
      const updated = { ...current, boards: { ...current.boards, [level]: next } };
      live.current = updated;
      saveGame(MINE_SAVE, updated);
    };
    const timer = setInterval(() => {
      const time = snapshot(live.current.boards[level]).elapsed;
      setClock({ level, time });
      if (time - lastSave >= 5000) { lastSave = time; checkpoint(); }
    }, 1000);
    window.addEventListener("pagehide", checkpoint);
    return () => {
      checkpoint();
      running.current = null;
      clearInterval(timer);
      window.removeEventListener("pagehide", checkpoint);
    };
  }, [confirm, data.level, playable, snapshot, started]);
  const act = useCallback((action: MineAction, index: number, pointer = false) => {
    if ((!playable && !pointer) || confirm || document.hidden) return;
    const current = live.current;
    const board = snapshot(current.boards[current.level]);
    const next = action === "flag" ? mineFlag(board, index) : mineReveal(board, index);
    if (next !== board) commit(updateMineSave(current, next));
  }, [commit, confirm, playable, snapshot]);
  function changeLevel(level: GameLevel) {
    if (level === data.level) return;
    if (started) {
      focusReturn.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setConfirm(level);
    } else commit({ ...live.current, level });
  }
  function confirmAction() {
    const current = live.current;
    if (confirm === "reset") {
      setClock(null);
      commit(updateMineSave(current, newMineBoard(current.level)));
    } else if (confirm) commit({ ...current, level: confirm });
    closeConfirm();
  }
  function closeConfirm() {
    setConfirm(null);
    requestAnimationFrame(() => focusReturn.current?.focus());
  }
  const elapsed = started && clock?.level === data.level ? Math.max(board.elapsed, clock.time) : board.elapsed;
  const rounds = record.wins + record.losses;
  const status = board.status === "ready" ? copy.mines.ready : board.status === "won" ? copy.common.win : board.status === "lost" ? copy.common.lose : !playable ? copy.common.paused : "";
  return <article className="arcade-game mine-game" data-arcade="minesweeper" data-level={data.level} data-state={board.status}>
    <header className="arcade-title mine-title"><span className="mine-emblem"><MineSymbol kind="flag"/></span><div><h2>{copy.games.minesweeper.name}</h2><p>{copy.games.minesweeper.description}</p></div></header>
    <div className="mine-bar">
      <label className="arcade-field">{copy.common.level}<select value={data.level} disabled={Boolean(confirm)} onChange={event => changeLevel(event.target.value as GameLevel)}>{GAME_LEVELS.map(level => <option key={level} value={level}>{copy.levels[level]}</option>)}</select></label>
      <span className="mine-spec">{number.format(columns)} × {number.format(rows)} <span>·</span> <MineSymbol kind="mine"/> {number.format(mines)}</span>
      <div className="arcade-actions"><button type="button" className="mine-flag-mode" aria-pressed={flagMode} onClick={() => setFlagMode(value => !value)}><MineSymbol kind="flag"/>{copy.mines.flagMode}</button>
        <button type="button" onClick={event => {
          if (started || board.cells.some(cell => cell === 1)) { focusReturn.current = event.currentTarget; setConfirm("reset"); }
          else { setClock(null); commit(updateMineSave(live.current, newMineBoard(data.level))); }
        }}>{copy.common.newGame}</button></div>
    </div>
    {confirm && <ConfirmGameAction copy={copy.common} onConfirm={confirmAction} onCancel={closeConfirm}>{confirm === "reset" ? copy.common.confirmReset : copy.mines.switchConfirm}</ConfirmGameAction>}
    <dl className="arcade-metrics mine-metrics"><GameMetric label={copy.mines.flags}>{number.format(Math.max(0, mines - numberOfFlags))}</GameMetric><GameMetric label={copy.common.time}>{elapsedLabel(elapsed, locale)}</GameMetric><GameMetric label={copy.common.best}>{record.best === null ? "—" : elapsedLabel(record.best, locale)}</GameMetric></dl>
    <p className="mine-status" role="status">{status}</p>
    <MineGrid key={data.level} board={board} locale={locale} copy={copy.mines} flagMode={flagMode} enabled={playable && !confirm} act={act}/>
    <dl className="arcade-metrics mine-records"><GameMetric label={copy.common.played}>{number.format(rounds)}</GameMetric><GameMetric label={copy.common.wins}>{number.format(record.wins)}</GameMetric><GameMetric label={copy.common.losses}>{number.format(record.losses)}</GameMetric><GameMetric label={copy.common.winRate}>{percent.format(rounds ? record.wins / rounds : 0)}</GameMetric></dl>
    <details className="arcade-details"><summary>{copy.common.controls}</summary><p>{copy.mines.guidance}</p></details>
  </article>;
}
