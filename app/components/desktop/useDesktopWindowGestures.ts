import { useCallback, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { getWindowGestureBounds, type DesktopAction, type DesktopBounds, type DesktopState, type DesktopWindowId } from "./desktopState";

type GestureKind = "move" | "resize";
type Gesture = {
  id: DesktopWindowId;
  kind: GestureKind;
  pointer: number;
  x: number;
  y: number;
  bounds: DesktopBounds;
  next: DesktopBounds;
  element: HTMLElement;
  handle: HTMLElement;
  frame: number | null;
};

const DIRECTIONS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

function applyBounds(element: HTMLElement, bounds: DesktopBounds) {
  element.style.transform = `translate3d(${bounds.x}px, ${bounds.y}px, 0)`;
  element.style.width = `${bounds.width}px`;
  element.style.height = `${bounds.height}px`;
}

export function useDesktopWindowGestures(
  state: DesktopState,
  compact: boolean,
  stateSnapshot: RefObject<DesktopState>,
  committedWindows: RefObject<DesktopState["windows"]>,
  dispatch: (action: DesktopAction) => void,
  settleWindowMotion: (id: DesktopWindowId) => void,
) {
  const gesture = useRef<Gesture | null>(null);

  const cancelGesture = useCallback(() => {
    const current = gesture.current;
    if (!current) return;
    gesture.current = null;
    if (current.frame !== null) cancelAnimationFrame(current.frame);
    if (current.handle.hasPointerCapture?.(current.pointer)) current.handle.releasePointerCapture(current.pointer);
    delete current.element.dataset.dragging;
    applyBounds(current.element, committedWindows.current[current.id].bounds);
    return current.id;
  }, [committedWindows]);

  function start(event: PointerEvent<HTMLElement>, id: DesktopWindowId, kind: GestureKind) {
    if (compact || gesture.current || !event.isPrimary || state.windows[id].maximized || event.button !== 0 ||
        (kind === "move" && (event.target as HTMLElement).closest("button"))) return;
    const element = event.currentTarget.closest<HTMLElement>("[data-window-id]");
    if (!element) return;
    settleWindowMotion(id);
    const current = stateSnapshot.current.windows[id];
    if (!current.open || current.minimized) return;
    event.preventDefault();
    dispatch({ type: "focus", id });
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { return; }
    element.dataset.dragging = "true";
    const bounds = state.windows[id].bounds;
    gesture.current = {
      id, kind, pointer: event.pointerId, x: event.clientX, y: event.clientY,
      bounds, next: bounds, element, handle: event.currentTarget, frame: null,
    };
  }

  function move(event: PointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    const offset = { x: event.clientX - current.x, y: event.clientY - current.y };
    current.next = getWindowGestureBounds(current.bounds, offset, state.workspace, current.id, current.kind);
    if (current.frame !== null) return;
    current.frame = requestAnimationFrame(() => {
      current.frame = null;
      applyBounds(current.element, current.next);
    });
  }

  function end(event: PointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    gesture.current = null;
    if (current.frame !== null) cancelAnimationFrame(current.frame);
    const { id, kind, next, element, handle, pointer } = current;
    applyBounds(element, next);
    if (handle.hasPointerCapture?.(pointer)) handle.releasePointerCapture(pointer);
    delete element.dataset.dragging;
    dispatch(kind === "move" ? { type: "move", id, x: next.x, y: next.y } : { type: "resize", id, width: next.width, height: next.height });
  }

  function keyboard(event: KeyboardEvent<HTMLElement>, id: DesktopWindowId, kind: GestureKind) {
    if (compact || state.windows[id].maximized || event.target !== event.currentTarget) return;
    const direction = DIRECTIONS[event.key];
    if (!direction) return;
    event.preventDefault();
    settleWindowMotion(id);
    const current = stateSnapshot.current.windows[id];
    if (!current.open || current.minimized) return;
    const step = event.shiftKey ? 40 : 10;
    const [x, y] = [direction[0] * step, direction[1] * step];
    const bounds = current.bounds;
    dispatch({ type: "focus", id });
    dispatch(kind === "move"
      ? { type: "move", id, x: bounds.x + x, y: bounds.y + y }
      : { type: "resize", id, width: bounds.width + x, height: bounds.height + y });
  }

  function canFocus(event: PointerEvent<HTMLElement>) {
    return event.isPrimary && (!gesture.current || gesture.current.pointer === event.pointerId);
  }

  return { cancelGesture, start, move, end, keyboard, canFocus };
}
