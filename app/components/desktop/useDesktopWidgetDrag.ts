"use client";

import { useLayoutEffect, useState, type KeyboardEvent as ReactKeyEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import {
  DESKTOP_WIDGETS, WIDGET_HOLD_MS, desktopWidgetLayout, emptyWidgetPositions, fitWidgetPosition, normalizeWidgetPosition, readWidgetPositions, recoverWidgetPositions, updateStoredWidgetPositions, withoutWidgetPosition, withWidgetPosition,
  type DesktopWidgetId, type WidgetLayout, type WidgetPoint, type WidgetPositions, type WidgetRect, type WidgetSize,
} from "./desktopWidgetPositions";

const PRESS_SLOP = 8;
const SETTLE_MS = 230;
const SUPPRESS_CLICK_MS = 450;
const WIDGET_ACTIONS = "[data-widget-actions]";
const DEFAULT_POSITIONS = { clock: { x: 0, y: 0 }, calendar: { x: 0, y: 0 } };
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const;

export type WidgetOutcome = "saved" | "cancelled" | "reset" | "resetAll" | "notSaved";
type WidgetPhase = { id: DesktopWidgetId; kind: "pressing" | "dragging" | "settling"; keyboard?: boolean };
type WidgetMenu = { id: DesktopWidgetId; x: number; y: number };
type Geometry = {
  layout: WidgetLayout;
  workspace: WidgetSize;
  anchors: Record<DesktopWidgetId, WidgetRect>;
};
type Move = {
  id: DesktopWidgetId;
  geometry: Geometry;
  initial: WidgetPoint;
  current: WidgetPoint;
};
type PointerMove = Move & {
  input: "pointer";
  stage: "pressing" | "dragging";
  pointerId: number;
  pointerType: string;
  start: WidgetPoint;
  latest: WidgetPoint;
  intentional: boolean;
};
type Gesture = PointerMove | (Move & { input: "keyboard" });

function otherWidget(id: DesktopWidgetId): DesktopWidgetId {
  return id === "clock" ? "calendar" : "clock";
}

function samePoint(a: WidgetPoint, b: WidgetPoint) {
  return Math.abs(a.x - b.x) < .1 && Math.abs(a.y - b.y) < .1;
}

function createWidgetDrag(setPhase: (phase: WidgetPhase | null) => void, setMenu: (menu: WidgetMenu | null) => void) {
  let homeElement: HTMLElement | null = null;
  const anchors: Record<DesktopWidgetId, HTMLDivElement | null> = { clock: null, calendar: null };
  const widgets: Record<DesktopWidgetId, HTMLDivElement | null> = { clock: null, calendar: null };
  let positions = emptyWidgetPositions();
  let placed = DEFAULT_POSITIONS;
  let gesture: Gesture | undefined;
  let openMenu: WidgetMenu | undefined;
  let pressTimer: number | undefined;
  let settleTimer: number | undefined;
  let frame: number | undefined;
  let geometryFrame: number | undefined;
  let covered = false;
  let activeWindow: string | null | undefined;
  let onOutcome: ((kind: WidgetOutcome) => void) | undefined;
  let suppressClickUntil = -Infinity;
  let latestTouch = -Infinity;

  function measure(): Geometry | undefined {
    const home = homeElement;
    const clock = anchors.clock;
    const calendar = anchors.calendar;
    if (!home || !clock || !calendar || !home.clientWidth || !home.clientHeight) return;
    const workspace = { width: home.clientWidth, height: home.clientHeight };
    const area = home.getBoundingClientRect();
    const locate = (anchor: HTMLDivElement): WidgetRect => {
      const box = anchor.getBoundingClientRect();
      return { x: box.left - area.left, y: box.top - area.top, width: box.width, height: box.height };
    };
    return {
      workspace,
      layout: desktopWidgetLayout({ width: window.innerWidth, height: window.innerHeight }, workspace),
      anchors: { clock: locate(clock), calendar: locate(calendar) },
    };
  }

  function paint(id: DesktopWidgetId, point: WidgetPoint, geometry: Geometry) {
    const widget = widgets[id];
    if (!widget) return;
    const anchor = geometry.anchors[id];
    widget.style.setProperty("--widget-x", `${point.x - anchor.x}px`);
    widget.style.setProperty("--widget-y", `${point.y - anchor.y}px`);
  }

  function paintSaved(geometry = measure()) {
    if (!geometry) return;
    placed = recoverWidgetPositions(geometry.workspace, geometry.anchors, positions.layouts[geometry.layout] ?? {});
    for (const id of DESKTOP_WIDGETS) paint(id, placed[id], geometry);
  }

  function changePhase(next: WidgetPhase | null, ids: readonly DesktopWidgetId[] = next ? [next.id] : []) {
    for (const id of DESKTOP_WIDGETS) {
      const widget = widgets[id];
      if (!widget) continue;
      if (widget.dataset.widgetPhase === "settling" && next?.kind !== "settling"
        && !(next?.kind === "dragging" && ids.includes(id))) continue;
      if (next && ids.includes(id)) widget.dataset.widgetPhase = next.kind;
      else delete widget.dataset.widgetPhase;
    }
    setPhase(next);
  }

  function clearSettling() {
    window.clearTimeout(settleTimer);
    for (const id of DESKTOP_WIDGETS) {
      const widget = widgets[id];
      if (widget?.dataset.widgetPhase !== "settling") continue;
      if (gesture?.input === "pointer" && gesture.stage === "pressing" && gesture.id === id) widget.dataset.widgetPhase = "pressing";
      else delete widget.dataset.widgetPhase;
    }
    if (!gesture) setPhase(null);
  }

  function settle(ids: readonly DesktopWidgetId[]) {
    window.clearTimeout(settleTimer);
    changePhase({ id: ids[0], kind: "settling" }, ids);
    settleTimer = window.setTimeout(clearSettling, SETTLE_MS);
  }

  function closeMenu() {
    if (!openMenu) return;
    openMenu = undefined;
    setMenu(null);
  }

  function showMenu(id: DesktopWidgetId, point?: WidgetPoint) {
    const widget = widgets[id];
    if (!widget || covered) return;
    const box = widget.getBoundingClientRect();
    openMenu = { id, x: point?.x ?? box.left + box.width / 2, y: point?.y ?? box.bottom };
    setMenu(openMenu);
  }

  function clearGesture() {
    const previous = gesture;
    gesture = undefined;
    window.clearTimeout(pressTimer);
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    frame = undefined;
    if (previous?.input === "pointer") {
      const widget = widgets[previous.id];
      try {
        if (widget?.hasPointerCapture?.(previous.pointerId)) widget.releasePointerCapture(previous.pointerId);
      } catch {
        // The pointer may already have been cancelled by the user agent.
      }
    }
    return previous;
  }

  function cancel(animate: boolean, announce: boolean) {
    const previous = clearGesture();
    if (!previous) return;
    const started = previous.input === "keyboard" || previous.stage === "dragging";
    if (started && previous.input === "pointer") suppressClickUntil = performance.now() + SUPPRESS_CLICK_MS;
    if (started && animate) settle([previous.id]);
    else changePhase(null);
    paint(previous.id, previous.initial, previous.geometry);
    if (started && announce) onOutcome?.("cancelled");
  }

  function interrupt() {
    closeMenu();
    cancel(false, true);
    clearSettling();
    if (geometryFrame !== undefined) return;
    geometryFrame = window.requestAnimationFrame(() => {
      geometryFrame = undefined;
      paintSaved();
    });
  }

  function placeDuringMove(move: Move, target: WidgetPoint) {
    const { id, geometry } = move;
    move.current = fitWidgetPosition(target, geometry.workspace, geometry.anchors[id]) ?? move.initial;
    paint(id, move.current, geometry);
  }

  function movePointer(current: PointerMove) {
    placeDuringMove(current, {
      x: current.initial.x + current.latest.x - current.start.x,
      y: current.initial.y + current.latest.y - current.start.y,
    });
  }

  function updatePositions(update: (current: WidgetPositions) => WidgetPositions) {
    positions = update(positions);
    return updateStoredWidgetPositions(update);
  }

  function finishMove(move: Move) {
    const { id, geometry } = move;
    const other = otherWidget(id);
    const destination = fitWidgetPosition(move.current, geometry.workspace, geometry.anchors[id], { ...geometry.anchors[other], ...placed[other] }) ?? move.initial;
    const saved = normalizeWidgetPosition(destination, geometry.workspace, geometry.anchors[id]);
    settle([id]);
    paint(id, destination, geometry);
    if (!saved || samePoint(move.initial, destination)) return;
    placed = { ...placed, [id]: destination };
    const persisted = updatePositions(current => withWidgetPosition(current, geometry.layout, id, saved));
    onOutcome?.(persisted ? "saved" : "notSaved");
  }

  function isInteractive() {
    return !covered && !document.hidden && !document.documentElement.hasAttribute("data-cinematic-intro");
  }

  function pointerDown(id: DesktopWidgetId, event: ReactPointerEvent<HTMLDivElement>) {
    if (!isInteractive() || !event.isPrimary || event.button !== 0 || gesture || openMenu) return;
    const geometry = measure();
    if (!geometry) return;
    if (event.pointerType === "touch") latestTouch = performance.now();
    const start = { x: event.clientX, y: event.clientY };
    const move: PointerMove = {
      id, geometry, input: "pointer", stage: "pressing", intentional: false,
      pointerId: event.pointerId, pointerType: event.pointerType,
      start, latest: start, initial: placed[id], current: placed[id],
    };
    gesture = move;
    changePhase({ id, kind: "pressing" });
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--widget-grab-x", `${start.x - box.left}px`);
    event.currentTarget.style.setProperty("--widget-grab-y", `${start.y - box.top}px`);
    try { event.currentTarget.setPointerCapture?.(move.pointerId); }
    catch { /* Window listeners still own pointer cleanup. */ }
    pressTimer = window.setTimeout(() => {
      if (gesture !== move || !isInteractive()) {
        if (gesture === move) cancel(false, false);
        return;
      }
      move.stage = "dragging";
      changePhase({ id, kind: "dragging" });
    }, WIDGET_HOLD_MS);
  }

  function pointerMove(event: PointerEvent) {
    const move = gesture;
    if (move?.input !== "pointer" || event.pointerId !== move.pointerId) return;
    if (move.pointerType === "mouse" && (event.buttons & 1) === 0) {
      cancel(true, true);
      return;
    }
    move.latest = { x: event.clientX, y: event.clientY };
    const distance = Math.hypot(move.latest.x - move.start.x, move.latest.y - move.start.y);
    if (move.stage === "pressing") {
      if (distance > PRESS_SLOP) cancel(false, false);
      return;
    }
    move.intentional ||= distance > PRESS_SLOP;
    if (event.cancelable && move.pointerType !== "touch") event.preventDefault();
    if (frame === undefined) {
      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        if (gesture === move) movePointer(move);
      });
    }
  }

  function pointerUp(event: PointerEvent) {
    const move = gesture;
    if (move?.input !== "pointer" || event.pointerId !== move.pointerId) return;
    const wasDragging = move.stage === "dragging";
    if (move.pointerType === "touch") latestTouch = performance.now();
    clearGesture();
    if (!wasDragging) {
      changePhase(null);
      return;
    }
    suppressClickUntil = performance.now() + SUPPRESS_CLICK_MS;
    move.latest = { x: event.clientX, y: event.clientY };
    if (!move.intentional && Math.hypot(move.latest.x - move.start.x, move.latest.y - move.start.y) <= PRESS_SLOP) {
      settle([move.id]);
      paint(move.id, move.initial, move.geometry);
      if (move.pointerType !== "mouse") showMenu(move.id, move.latest);
      return;
    }
    // Include the very last position even when pointerup precedes the next frame.
    move.current = fitWidgetPosition({
      x: move.initial.x + move.latest.x - move.start.x,
      y: move.initial.y + move.latest.y - move.start.y,
    }, move.geometry.workspace, move.geometry.anchors[move.id]) ?? move.initial;
    finishMove(move);
  }

  function pointerCancelled(event: PointerEvent) {
    if (gesture?.input === "pointer" && event.pointerId === gesture.pointerId) cancel(true, true);
  }

  function watchPointerDown(event: PointerEvent) {
    if (gesture?.input === "pointer" && event.pointerId !== gesture.pointerId) cancel(true, true);
    if (gesture?.input === "keyboard" && !(event.target instanceof Node && widgets[gesture.id]?.contains(event.target))) cancel(true, true);
    if (openMenu && !(event.target instanceof Element && event.target.closest(WIDGET_ACTIONS))) closeMenu();
  }

  function watchTouchMove(event: TouchEvent) {
    // Before the hold activates, let native panning and pinch zoom proceed.
    if (gesture?.input !== "pointer" || gesture.pointerType !== "touch") return;
    if (event.touches.length > 1) {
      cancel(true, true);
      return;
    }
    if (gesture.stage === "dragging" && event.cancelable) event.preventDefault();
  }

  function startKeyboardMove(id: DesktopWidgetId) {
    closeMenu();
    if (!isInteractive() || gesture) return;
    const geometry = measure();
    if (!geometry || !fitWidgetPosition(placed[id], geometry.workspace, geometry.anchors[id])) return;
    gesture = { input: "keyboard", id, geometry, initial: placed[id], current: placed[id] };
    changePhase({ id, kind: "dragging", keyboard: true });
    const widget = widgets[id];
    widget?.style.setProperty("--widget-grab-x", "50%");
    widget?.style.setProperty("--widget-grab-y", "50%");
    widget?.focus({ preventScroll: true });
  }

  function watchKey(event: KeyboardEvent) {
    if (!gesture || event.isComposing || event.defaultPrevented) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancel(true, true);
      return;
    }
    if (gesture.input !== "keyboard" || event.ctrlKey || event.metaKey || event.altKey) return;
    const move = gesture;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      clearGesture();
      finishMove(move);
      return;
    }
    const vector = ARROWS[event.key as keyof typeof ARROWS];
    if (!vector) return;
    event.preventDefault();
    event.stopPropagation();
    const step = event.shiftKey ? 40 : 16;
    placeDuringMove(move, { x: move.current.x + vector[0] * step, y: move.current.y + vector[1] * step });
  }

  function widgetKey(id: DesktopWidgetId, event: ReactKeyEvent<HTMLDivElement>) {
    if (!isInteractive() || gesture || event.target !== event.currentTarget || event.nativeEvent.isComposing
      || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if (event.key === "Enter" || event.key === " " || event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
      event.preventDefault();
      event.stopPropagation();
      showMenu(id);
    }
  }

  function widgetContextMenu(id: DesktopWidgetId, event: ReactMouseEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (gesture || performance.now() - latestTouch < 800 || !isInteractive()) return;
    showMenu(id, event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : undefined);
  }

  function resetWidget(id: DesktopWidgetId) {
    cancel(false, false);
    closeMenu();
    const persisted = updatePositions(current => withoutWidgetPosition(current, id));
    settle([id]);
    paintSaved();
    onOutcome?.(persisted ? "reset" : "notSaved");
  }

  function resetAll() {
    cancel(false, false);
    closeMenu();
    const persisted = updatePositions(emptyWidgetPositions);
    settle(DESKTOP_WIDGETS);
    paintSaved();
    onOutcome?.(persisted ? "resetAll" : "notSaved");
  }

  function connect() {
    positions = readWidgetPositions();
    paintSaved();
    const home = homeElement;
    const touchTargets = DESKTOP_WIDGETS.map(id => widgets[id]);
    const visual = window.visualViewport;
    const visibility = () => { if (document.hidden) interrupt(); };
    const focus = (event: FocusEvent) => {
      if (gesture?.input === "keyboard" && event.target !== widgets[gesture.id]) cancel(true, true);
    };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(interrupt);
    for (const element of [home, anchors.clock, anchors.calendar,
      home?.querySelector(".desktop-home__layout"), home?.querySelector(".desktop-home__brand")]) {
      if (element) observer?.observe(element);
    }
    const settings = typeof MutationObserver === "undefined" ? null : new MutationObserver(interrupt);
    settings?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font-size", "lang", "data-font-locale"] });
    window.addEventListener("pointerdown", watchPointerDown, true);
    window.addEventListener("pointermove", pointerMove, { passive: false });
    window.addEventListener("pointerup", pointerUp);
    window.addEventListener("pointercancel", pointerCancelled);
    window.addEventListener("lostpointercapture", pointerCancelled);
    window.addEventListener("keydown", watchKey, true);
    window.addEventListener("focusin", focus);
    window.addEventListener("blur", interrupt);
    window.addEventListener("resize", interrupt);
    window.addEventListener("orientationchange", interrupt);
    window.addEventListener("pagehide", interrupt);
    document.addEventListener("visibilitychange", visibility);
    visual?.addEventListener("resize", interrupt);
    visual?.addEventListener("scroll", interrupt);
    home?.addEventListener("scroll", interrupt, { passive: true });
    for (const target of touchTargets) target?.addEventListener("touchmove", watchTouchMove, { capture: true, passive: false });
    return () => {
      clearGesture();
      window.clearTimeout(settleTimer);
      if (geometryFrame !== undefined) window.cancelAnimationFrame(geometryFrame);
      geometryFrame = undefined;
      observer?.disconnect();
      settings?.disconnect();
      window.removeEventListener("pointerdown", watchPointerDown, true);
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerup", pointerUp);
      window.removeEventListener("pointercancel", pointerCancelled);
      window.removeEventListener("lostpointercapture", pointerCancelled);
      window.removeEventListener("keydown", watchKey, true);
      window.removeEventListener("focusin", focus);
      window.removeEventListener("blur", interrupt);
      window.removeEventListener("resize", interrupt);
      window.removeEventListener("orientationchange", interrupt);
      window.removeEventListener("pagehide", interrupt);
      document.removeEventListener("visibilitychange", visibility);
      visual?.removeEventListener("resize", interrupt);
      visual?.removeEventListener("scroll", interrupt);
      home?.removeEventListener("scroll", interrupt);
      for (const target of touchTargets) target?.removeEventListener("touchmove", watchTouchMove, true);
    };
  }

  function update(nextCovered: boolean, nextActive: string | null | undefined, outcome: typeof onOutcome) {
    const changed = covered !== nextCovered || activeWindow !== nextActive;
    covered = nextCovered;
    activeWindow = nextActive;
    onOutcome = outcome;
    if (changed) interrupt();
  }

  function bindings(id: DesktopWidgetId) {
    return {
      tabIndex: 0,
      onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => pointerDown(id, event),
      onKeyDown: (event: ReactKeyEvent<HTMLDivElement>) => widgetKey(id, event),
      onContextMenu: (event: ReactMouseEvent<HTMLDivElement>) => widgetContextMenu(id, event),
      onClickCapture: (event: ReactMouseEvent<HTMLDivElement>) => {
        if (performance.now() >= suppressClickUntil) return;
        event.preventDefault();
        event.stopPropagation();
      },
    };
  }

  function focusWidget(id: DesktopWidgetId) {
    widgets[id]?.focus({ preventScroll: true });
  }

  return {
    setHome: (node: HTMLElement | null) => { homeElement = node; },
    setClockAnchor: (node: HTMLDivElement | null) => { anchors.clock = node; },
    setCalendarAnchor: (node: HTMLDivElement | null) => { anchors.calendar = node; },
    setClockWidget: (node: HTMLDivElement | null) => { widgets.clock = node; },
    setCalendarWidget: (node: HTMLDivElement | null) => { widgets.calendar = node; },
    clockBindings: bindings("clock"), calendarBindings: bindings("calendar"),
    focusWidget, closeMenu, startKeyboardMove, resetWidget, resetAll, connect, update,
  };
}

export function useDesktopWidgetDrag(covered: boolean, onOutcome?: (kind: WidgetOutcome) => void, activeWindow?: string | null) {
  const [phase, setPhase] = useState<WidgetPhase | null>(null);
  const [menu, setMenu] = useState<WidgetMenu | null>(null);
  const [controller] = useState(() => createWidgetDrag(setPhase, setMenu));
  useLayoutEffect(() => controller.connect(), [controller]);
  useLayoutEffect(() => controller.update(covered, activeWindow, onOutcome), [controller, covered, activeWindow, onOutcome]);
  return { ...controller, phase, menu };
}
