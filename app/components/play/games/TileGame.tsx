"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { getGameMessages } from "../../../i18n/gameMessages";
import type { Locale } from "../../../i18n/types";
import { ConfirmGameAction, GameMetric, isGameKey, useGameActivity } from "./gameUI";
import { readGame, saveGame } from "./gameStorage";
import { newTileGame, shiftTiles, TILE_SAVE, tileOutcome, validateTileSave, type TileDirection, type TileTransition } from "./tileEngine";
import "./tile-game.css";

const DIRECTIONS: Record<string, TileDirection> = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
};

function initialGame(): TileTransition {
  return { state: readGame(TILE_SAVE, validateTileSave) ?? newTileGame(), merged: [], retired: [], spawned: null };
}

export function TileGame({ active, locale }: { active: boolean; locale: Locale }) {
  const copy = getGameMessages(locale);
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const [data, setData] = useState(initialGame);
  const [confirm, setConfirm] = useState(false);
  const [gained, setGained] = useState(0);
  const live = useRef(data);
  const clear = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const board = useRef<HTMLDivElement>(null);
  const reset = useRef<HTMLButtonElement>(null);
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const playable = useGameActivity(active);
  const status = tileOutcome(data.state);
  useEffect(() => {
    saveGame(TILE_SAVE, live.current.state);
    return () => clearTimeout(clear.current);
  }, []);
  useEffect(() => () => { pointer.current = null; }, [playable]);

  function commit(next: TileTransition) {
    const difference = next.state.score - live.current.state.score;
    live.current = next;
    setData(next);
    setGained(Math.max(0, difference));
    saveGame(TILE_SAVE, next.state);
    clearTimeout(clear.current);
    clear.current = setTimeout(() => {
      if (live.current !== next) return;
      const settled = { state: next.state, merged: [], retired: [], spawned: null };
      live.current = settled;
      setData(settled);
      setGained(0);
    }, 230);
  }

  function move(direction: TileDirection, pointerInput = false) {
    if ((!playable && !pointerInput) || confirm || document.hidden || tileOutcome(live.current.state) !== "playing") return;
    const next = shiftTiles(live.current.state, direction);
    if (next.state !== live.current.state) commit(next);
  }

  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (!playable || !isGameKey(event)) return;
    const direction = DIRECTIONS[event.code] ?? DIRECTIONS[event.key];
    if (!direction) return;
    event.preventDefault();
    move(direction);
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (confirm || !event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    event.currentTarget.focus({ preventScroll: true });
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    const { x, y } = pointer.current;
    pointer.current = null;
    const horizontal = event.clientX - x;
    const vertical = event.clientY - y;
    if (Math.max(Math.abs(horizontal), Math.abs(vertical)) < 22) return;
    move(Math.abs(horizontal) > Math.abs(vertical) ? (horizontal > 0 ? "right" : "left") : (vertical > 0 ? "down" : "up"), true);
  }

  function beginOver() {
    const state = newTileGame(live.current.state.best);
    commit({ state, merged: [], retired: [], spawned: null });
    setConfirm(false);
    board.current?.focus({ preventScroll: true });
  }

  const biggest = Math.max(...data.state.tiles.map(tile => tile.value));
  return <article className="arcade-game tile-game" data-arcade="game-2048" data-state={status} data-moves={data.state.moves}>
    <header className="arcade-title tile-title"><div><h2>2048</h2><p>{copy.games["game-2048"].description}</p></div><button ref={reset} type="button" onClick={() => {
      if (live.current.state.moves > 0 && tileOutcome(live.current.state) !== "lost") setConfirm(true);
      else beginOver();
    }}>{copy.common.newGame}</button></header>
    {confirm && <ConfirmGameAction copy={copy.common} onConfirm={beginOver} onCancel={() => { setConfirm(false); reset.current?.focus(); }}>{copy.common.confirmReset}</ConfirmGameAction>}
    <dl className="arcade-metrics tile-metrics">
      <GameMetric label={copy.common.score}>{number.format(data.state.score)}{gained > 0 && <small className="tile-score-change" key={data.state.moves} aria-hidden="true">+{number.format(gained)}</small>}</GameMetric>
      <GameMetric label={copy.common.best}>{number.format(data.state.best)}</GameMetric>
      <GameMetric label={copy.common.moves}>{number.format(data.state.moves)}</GameMetric>
      <GameMetric label={copy.common.biggest}>{number.format(biggest)}</GameMetric>
    </dl>
    <div className="tile-play">
      <div className="tile-board" aria-label={`${copy.tiles.board}. ${copy.tiles.guidance}`} role="group" tabIndex={0} ref={board} onKeyDown={key}
        onPointerDown={start} onPointerUp={finish} onPointerCancel={() => { pointer.current = null; }} onLostPointerCapture={() => { pointer.current = null; }}>
        <div className="tile-cells" aria-hidden="true">{Array.from({ length: 16 }, (_, index) => <div key={index}/>)}</div>
        <div className="tile-pieces">
          {[...data.retired, ...data.state.tiles].map(tile => {
            const retired = data.retired.some(item => item.id === tile.id);
            return <div key={tile.id} className="tile-piece" data-retired={retired || undefined} data-tile-value={tile.value} data-coordinate={tile.cell} aria-hidden={retired || undefined}
              style={{ "--tile-column": tile.cell % 4, "--tile-row": Math.floor(tile.cell / 4) } as CSSProperties}>
              <span className="tile-face" data-rank={Math.min(11, Math.log2(tile.value))} data-long={tile.value >= 1024 || undefined}>
                <span key={tile.value} data-merged={data.merged.includes(tile.id) || undefined} data-spawned={data.spawned === tile.id || undefined}>{tile.value}</span>
              </span>
            </div>;
          })}
        </div>
      </div>
      {status !== "playing" && <div className="tile-result">
        <p role="status">{status === "won" ? copy.tiles.win : copy.tiles.lost}</p>
        <button type="button" className="arcade-primary" onClick={() => {
          if (status === "lost") { beginOver(); return; }
          commit({ state: { ...data.state, continued: true }, merged: [], retired: [], spawned: null });
          board.current?.focus({ preventScroll: true });
        }}>{status === "won" ? copy.common.continue : copy.common.reset}</button>
      </div>}
    </div>
    <details className="arcade-details"><summary>{copy.common.controls}</summary><p>{copy.tiles.guidance}</p></details>
  </article>;
}
