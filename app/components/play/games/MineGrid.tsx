"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { GameMessages } from "../../../i18n/gameMessages";
import type { Locale } from "../../../i18n/types";
import { isGameKey } from "./gameUI";
import { MINE_CONFIG, type MineBoard } from "./minesEngine";
import type { MineView } from "./mineViewport";
import type { useMineBoardView } from "./useMineBoardView";
import { MineSymbol } from "./MineSymbols";

export type MineAction = "reveal" | "flag";
type Point = { x: number; y: number };
type Gesture =
  | { type: "press"; start: Point; index: number | null; pointerType: string }
  | { type: "pan"; start: Point; view: MineView }
  | { type: "pinch"; start: Point; span: number; view: MineView }
  | { type: "held" };

type GridView = Pick<ReturnType<typeof useMineBoardView>, "board" | "viewport" | "getView" | "pan" | "pinch" | "showCell" | "remember">;

function targetCell(target: EventTarget | null) {
  const cell = target instanceof Element ? target.closest<HTMLButtonElement>(".mine-cell") : null;
  return cell ? Number(cell.dataset.cell) : null;
}

function pinchSpan(points: Map<number, Point>) {
  const [first, second] = points.values();
  return {
    center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    span: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
  };
}

type CellState = "hidden" | "revealed" | "flag" | "mine" | "wrongFlag";
const MineCell = memo(function MineCell({ index, state, label, count, number, exploded }: {
  index: number;
  state: CellState;
  label: string;
  count: number;
  number: string;
  exploded: boolean;
}) {
  return <button className="mine-cell" type="button" data-cell={index} data-state={state}
    data-count={state === "revealed" ? count : undefined} data-exploded={exploded || undefined}
    tabIndex={index === 0 ? 0 : -1} aria-label={label}>
    {state === "mine" ? <MineSymbol kind="mine"/> : state === "wrongFlag" ? <MineSymbol kind="wrong"/>
      : state === "flag" ? <MineSymbol kind="flag"/> : state === "revealed" && count > 0 ? <span>{number}</span> : null}
  </button>;
});

export const MineGrid = memo(function MineGrid({ board, copy, locale, flagMode, active, blocked, view, act, onPress }: {
  board: MineBoard;
  copy: GameMessages["mines"];
  locale: Locale;
  flagMode: boolean;
  active: boolean;
  blocked: boolean;
  view: GridView;
  act: (action: MineAction, index: number, pointer?: boolean) => void;
  onPress: (pressed: boolean) => void;
}) {
  const points = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tabCell = useRef(0);
  const [zoomHint, setZoomHint] = useState(false);
  const { columns, rows } = MINE_CONFIG[board.level];
  const mines = useMemo(() => new Set(board.mines), [board.mines]);
  const { coordinates, numbers } = useMemo(() => {
    const format = new Intl.NumberFormat(locale);
    return {
      coordinates: Array.from({ length: columns * rows }, (_, index) => copy.cell
        .replace("{row}", format.format(Math.floor(index / columns) + 1)).replace("{column}", format.format(index % columns + 1))),
      numbers: Array.from({ length: 9 }, (_, index) => format.format(index)),
    };
  }, [columns, rows, copy.cell, locale]);
  const { getView, pan, pinch, showCell, remember, board: grid, viewport } = view;

  const cancelHold = useCallback(() => {
    if (hold.current !== null) clearTimeout(hold.current);
    hold.current = null;
  }, []);
  const cancel = useCallback(() => {
    cancelHold();
    if (!points.current.size) return;
    const captured = [...points.current.keys()];
    points.current.clear();
    gesture.current = null;
    for (const id of captured) {
      if (viewport.current?.hasPointerCapture?.(id)) viewport.current.releasePointerCapture(id);
    }
    onPress(false);
    remember();
  }, [cancelHold, onPress, remember, viewport]);

  useEffect(() => {
    if (!active || blocked) cancel();
  }, [active, blocked, cancel]);
  useEffect(() => {
    const onHidden = () => { if (document.hidden) cancel(); };
    const trackedPoints = points.current;
    window.addEventListener("blur", cancel);
    window.addEventListener("resize", cancel);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      cancelHold();
      trackedPoints.clear();
      window.removeEventListener("blur", cancel);
      window.removeEventListener("resize", cancel);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [cancel, cancelHold]);

  function localPoint(event: PointerEvent<HTMLDivElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.x, y: event.clientY - rect.y };
  }

  function beginPinch() {
    const { center, span } = pinchSpan(points.current);
    gesture.current = { type: "pinch", start: center, span, view: getView() };
  }

  function touchAllowed(pointerType: string) {
    if (pointerType === "mouse" || viewport.current?.dataset.overview !== "true") return true;
    setZoomHint(true);
    return false;
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (blocked || document.hidden || event.button !== 0) return;
    // A second contact entering from outside the board cannot start a new tile press.
    if (!event.isPrimary && !points.current.size) return;
    // Focus after a confirmed tap, so focusing a clipped tile cannot move it under the pointer.
    event.preventDefault();
    const point = localPoint(event);
    points.current.set(event.pointerId, point);
    // Native capture keeps drag and pinch complete when contacts cross the board edge.
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* Synthetic or canceled pointer. */ }
    if (points.current.size > 1) {
      cancelHold();
      onPress(false);
      beginPinch();
      return;
    }
    const index = targetCell(event.target);
    gesture.current = { type: "press", start: point, index, pointerType: event.pointerType };
    if (index === null || (board.status !== "ready" && board.status !== "playing")) return;
    onPress(true);
    if (event.pointerType === "touch" || event.pointerType === "pen") {
      hold.current = setTimeout(() => {
        hold.current = null;
        if (gesture.current?.type !== "press" || points.current.size !== 1) return;
        gesture.current = { type: "held" };
        onPress(false);
        if (touchAllowed(event.pointerType)) act("flag", index, true);
      }, 430);
    }
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!points.current.has(event.pointerId) || !gesture.current) return;
    const point = localPoint(event);
    points.current.set(event.pointerId, point);
    let current = gesture.current;
    if (current.type === "pinch") {
      const { center, span } = pinchSpan(points.current);
      pinch(current.view, span / current.span, current.start, center);
      return;
    }
    if (current.type === "press") {
      const distance = Math.hypot(point.x - current.start.x, point.y - current.start.y);
      if (distance <= (current.pointerType === "mouse" ? 5 : 8)) return;
      cancelHold();
      onPress(false);
      current = { type: "pan", start: current.start, view: getView() };
      gesture.current = current;
    }
    if (current.type === "pan") pan(current.view, point.x - current.start.x, point.y - current.start.y);
  }

  function focusCell(index: number) {
    grid.current?.querySelector<HTMLButtonElement>(`[data-cell="${index}"]`)?.focus({ preventScroll: true });
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!points.current.delete(event.pointerId)) return;
    cancelHold();
    const current = gesture.current;
    if (points.current.size >= 2) beginPinch();
    else if (points.current.size === 1) {
      const start = points.current.values().next().value as Point;
      gesture.current = { type: "pan", start, view: getView() };
    } else {
      gesture.current = null;
      onPress(false);
      remember();
      if (blocked || current?.type !== "press" || current.index === null) return;
      const point = localPoint(event);
      const distance = Math.hypot(point.x - current.start.x, point.y - current.start.y);
      if (distance > (current.pointerType === "mouse" ? 5 : 8) || !touchAllowed(current.pointerType)) return;
      const hit = document.elementFromPoint(event.clientX, event.clientY);
      if (!grid.current?.contains(hit) || targetCell(hit) !== current.index) return;
      setZoomHint(false);
      focusCell(current.index);
      act(flagMode ? "flag" : "reveal", current.index, true);
    }
  }

  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (!active || blocked || !isGameKey(event)) return;
    const index = targetCell(event.target);
    if (index === null) return;
    const x = index % columns;
    const y = Math.floor(index / columns);
    const movement: Record<string, number> = {
      ArrowLeft: y * columns + Math.max(0, x - 1), ArrowRight: y * columns + Math.min(columns - 1, x + 1),
      ArrowUp: Math.max(0, y - 1) * columns + x, ArrowDown: Math.min(rows - 1, y + 1) * columns + x,
    };
    if (Object.hasOwn(movement, event.key)) {
      event.preventDefault();
      focusCell(movement[event.key]);
    } else if (event.code === "KeyF" || event.key === "Enter" || event.code === "Space" || event.key === " ") {
      event.preventDefault();
      if (!event.repeat) act(event.code === "KeyF" ? "flag" : "reveal", index);
    }
  }

  return <div className="mine-viewport" ref={viewport} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
    onPointerCancel={cancel} onLostPointerCapture={event => { if (points.current.has(event.pointerId)) cancel(); }}
    onPointerLeave={event => { if (points.current.has(event.pointerId) && !event.currentTarget.hasPointerCapture?.(event.pointerId)) cancel(); }}
    onContextMenu={event => {
      event.preventDefault();
      if (blocked || event.button !== 2 || points.current.size) return;
      if ("pointerType" in event.nativeEvent && event.nativeEvent.pointerType === "touch") return;
      const index = targetCell(event.target);
      if (index !== null) act("flag", index, true);
    }}>
    <div ref={grid} className="mine-board" role="group" aria-label={copy.board} data-zoom="1" onKeyDown={key}
      onFocus={event => {
        const index = targetCell(event.target);
        if (index === null || !(event.target instanceof HTMLButtonElement)) return;
        if (tabCell.current !== index) {
          const previous = grid.current?.querySelector<HTMLButtonElement>(`[data-cell="${tabCell.current}"]`);
          if (previous) previous.tabIndex = -1;
          event.target.tabIndex = 0;
          tabCell.current = index;
        }
        showCell(index);
      }}
      onClick={event => {
        // Keyboard, assistive technology and older browsers can activate a button without pointer events.
        if (blocked || (event.detail !== 0 && typeof window.PointerEvent !== "undefined")) return;
        const index = targetCell(event.target);
        if (index !== null) act(flagMode ? "flag" : "reveal", index, true);
      }}
      style={{ "--mine-columns": columns, "--mine-rows": rows } as CSSProperties}>
      {board.cells.map((cell, index) => {
        const count = cell === 2 ? board.counts[index] ?? 0 : 0;
        const mine = mines.has(index);
        const showMine = board.status === "lost" && mine && cell !== 1;
        const wrong = board.status === "lost" && cell === 1 && !mine;
        const state = showMine ? "mine" : wrong ? "wrongFlag" : cell === 1 ? "flag" : cell === 2 ? "revealed" : "hidden";
        return <MineCell key={index} index={index} state={state} count={count} number={numbers[count]}
          label={`${coordinates[index]}, ${copy[state].replace("{count}", numbers[count])}`} exploded={index === board.exploded}/>;
      })}
    </div>
    <span className="mine-zoom-hint" role="status">{zoomHint ? copy.zoomHint : ""}</span>
  </div>;
});
