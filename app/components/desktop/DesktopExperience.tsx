"use client";
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { DESKTOP_ITEMS, type DesktopWindowId } from "./desktopRegistry";
import { DesktopWindowContent } from "./DesktopWindowContent";
import { createDesktopState, desktopReducer, getActiveWindowId, isCompactDesktop } from "./desktopState";
import "./desktop.css";
type Bounds = {
    x: number;
    y: number;
    width: number;
    height: number;
};
type Gesture = {
    id: DesktopWindowId;
    kind: "move" | "resize";
    pointer: number;
    x: number;
    y: number;
    bounds: Bounds;
    next: Bounds;
    element: HTMLElement;
    handle: HTMLElement;
    frame: number | null;
};
function Icon({ id, icon }: {
    id: DesktopWindowId;
    icon?: string;
}) {
    if (icon) {
        // These small official assets already match their display size.
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={icon} alt="" draggable={false}/>;
    }
    if (id === "apps")
        return <span className="studio-desktop__grid-icon" aria-hidden="true"><i /><i /><i /><i /></span>;
    if (id === "about")
        return <span className="studio-desktop__brand-icon" aria-hidden="true"><i /><i /><i /></span>;
    if (id === "contact")
        return <span className="studio-desktop__mail-icon" aria-hidden="true"><i /></span>;
    return <span className="studio-desktop__missing-icon" aria-hidden="true"/>;
}
export function DesktopExperience() {
    const [state, dispatch] = useReducer(desktopReducer, undefined, () => createDesktopState(1440, 900));
    const gesture = useRef<Gesture | null>(null);
    const docks = useRef<Partial<Record<DesktopWindowId, HTMLButtonElement | null>>>({});
    const titles = useRef<Partial<Record<DesktopWindowId, HTMLDivElement | null>>>({});
    const windows = useRef<Partial<Record<DesktopWindowId, HTMLElement | null>>>({});
    const animations = useRef<Partial<Record<DesktopWindowId, Animation>>>({});
    const focusFrame = useRef<number | null>(null);
    const committedWindows = useRef(state.windows);
    const active = getActiveWindowId(state), mobile = isCompactDesktop(state.viewport.width, state.viewport.height);
    useLayoutEffect(() => {
        committedWindows.current = state.windows;
    }, [state.windows]);
    const cancelGesture = useCallback(() => {
        const g = gesture.current;
        if (!g)
            return;
        gesture.current = null;
        if (g.frame !== null)
            cancelAnimationFrame(g.frame);
        if (g.handle.hasPointerCapture(g.pointer))
            g.handle.releasePointerCapture(g.pointer);
        delete g.element.dataset.dragging;
        const bounds = committedWindows.current[g.id].bounds;
        g.element.style.transform = "translate3d(" + bounds.x + "px, " + bounds.y + "px, 0)";
        g.element.style.width = bounds.width + "px";
        g.element.style.height = bounds.height + "px";
    }, []);
    useEffect(() => {
        const update = () => {
            cancelGesture();
            dispatch({ type: "viewport", width: window.innerWidth, height: window.innerHeight });
        };
        dispatch({ type: "initialize", width: window.innerWidth, height: window.innerHeight });
        window.addEventListener("resize", update);
        return () => window.removeEventListener("resize", update);
    }, [cancelGesture]);
    useEffect(() => () => {
        cancelGesture();
        if (focusFrame.current !== null)
            cancelAnimationFrame(focusFrame.current);
        Object.values(animations.current).forEach(animation => animation?.cancel());
    }, [cancelGesture]);
    const open = useCallback((id: DesktopWindowId) => {
        animations.current[id]?.cancel();
        delete animations.current[id];
        dispatch({ type: "open", id });
        if (focusFrame.current !== null)
            cancelAnimationFrame(focusFrame.current);
        focusFrame.current = requestAnimationFrame(() => {
            focusFrame.current = null;
            titles.current[id]?.focus();
        });
    }, []);
    const hide = (id: DesktopWindowId, type: "close" | "minimize") => {
        animations.current[id]?.cancel();
        delete animations.current[id];
        if (focusFrame.current !== null)
            cancelAnimationFrame(focusFrame.current);
        focusFrame.current = null;
        docks.current[id]?.focus();
        const element = windows.current[id];
        if (!element || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            dispatch({ type, id });
            return;
        }
        const animation = element.animate([{ opacity: 1, scale: "1" }, { opacity: 0, scale: type === "close" ? ".96" : ".75" }], { duration: 180, easing: "ease-in", fill: "forwards" });
        animations.current[id] = animation;
        animation.onfinish = () => {
            if (animations.current[id] !== animation)
                return;
            dispatch({ type, id });
        };
    };
    const start = (e: PointerEvent<HTMLElement>, id: DesktopWindowId, kind: "move" | "resize") => {
        if (mobile || state.windows[id].maximized || e.button !== 0 || (kind === "move" && (e.target as HTMLElement).closest("button")))
            return;
        const element = e.currentTarget.closest<HTMLElement>("[data-window-id]");
        if (!element)
            return;
        e.preventDefault();
        dispatch({ type: "focus", id });
        e.currentTarget.setPointerCapture(e.pointerId);
        element.dataset.dragging = "true";
        const bounds = state.windows[id].bounds;
        gesture.current = { id, kind, pointer: e.pointerId, x: e.clientX, y: e.clientY, bounds, next: bounds, element, handle: e.currentTarget, frame: null };
    };
    const move = (e: PointerEvent<HTMLElement>) => {
        const g = gesture.current;
        if (!g || g.pointer !== e.pointerId)
            return;
        const dx = e.clientX - g.x, dy = e.clientY - g.y, b = g.bounds, { width: w, height: h } = state.workspace;
        g.next = g.kind === "move"
            ? { ...b, x: Math.max(0, Math.min(w - b.width, b.x + dx)), y: Math.max(0, Math.min(h - b.height, b.y + dy)) }
            : { ...b, width: Math.max(Math.min(280, w), Math.min(w - b.x, b.width + dx)), height: Math.max(Math.min(180, h), Math.min(h - b.y, b.height + dy)) };
        if (g.frame !== null)
            return;
        g.frame = requestAnimationFrame(() => {
            g.frame = null;
            g.element.style.transform = "translate3d(" + g.next.x + "px, " + g.next.y + "px, 0)";
            g.element.style.width = g.next.width + "px";
            g.element.style.height = g.next.height + "px";
        });
    };
    const end = (e: PointerEvent<HTMLElement>) => {
        const g = gesture.current;
        if (!g || g.pointer !== e.pointerId)
            return;
        if (g.frame !== null)
            cancelAnimationFrame(g.frame);
        g.element.style.transform = "translate3d(" + g.next.x + "px, " + g.next.y + "px, 0)";
        g.element.style.width = g.next.width + "px";
        g.element.style.height = g.next.height + "px";
        if (g.handle.hasPointerCapture(e.pointerId))
            g.handle.releasePointerCapture(e.pointerId);
        delete g.element.dataset.dragging;
        if (g.kind === "move")
            dispatch({ type: "move", id: g.id, x: g.next.x, y: g.next.y });
        else
            dispatch({ type: "resize", id: g.id, width: g.next.width, height: g.next.height });
        gesture.current = null;
    };
    const keyboard = (e: KeyboardEvent<HTMLElement>, id: DesktopWindowId, kind: "move" | "resize") => {
        if (mobile || state.windows[id].maximized)
            return;
        const directions: Record<string, [
            number,
            number
        ]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const d = directions[e.key];
        if (!d)
            return;
        e.preventDefault();
        const step = e.shiftKey ? 40 : 10, b = state.windows[id].bounds;
        dispatch({ type: "focus", id });
        if (kind === "move")
            dispatch({ type: "move", id, x: b.x + d[0] * step, y: b.y + d[1] * step });
        else
            dispatch({ type: "resize", id, width: b.width + d[0] * step, height: b.height + d[1] * step });
    };
    return (
      <main className="studio-desktop" aria-label="SAME STUDIO desktop">
        <div className="studio-desktop__wallpaper" aria-hidden="true" />
        <header className="studio-desktop__menu">
          <span className="studio-desktop__wordmark">SAME STUDIO</span>
          <nav className="studio-desktop__navigation" aria-label="Desktop navigation">
            {DESKTOP_ITEMS.map(item => (
              <button key={item.id} onClick={() => open(item.id)}>{item.label}</button>
            ))}
          </nav>
        </header>
        <div className="studio-desktop__workspace">
          {DESKTOP_ITEMS.map((item) => {
            const win = state.windows[item.id];
            const b = win.bounds;
            const visible = win.open && !win.minimized && (!mobile || active === item.id);
            return (
              <section
                key={item.id}
                ref={node => { windows.current[item.id] = node; }}
                className={"studio-window" + (active === item.id ? " is-active" : "") + (win.maximized ? " is-maximized" : "")}
                data-window-id={item.id}
                data-state={!win.open ? "closed" : win.minimized ? "minimized" : "open"}
                aria-label={item.label + " window"}
                aria-hidden={!visible || undefined}
                inert={!visible}
                hidden={!visible}
                style={{
                  transform: "translate3d(" + b.x + "px, " + b.y + "px, 0)",
                  width: b.width,
                  height: b.height,
                  zIndex: state.zOrder.indexOf(item.id) + 1,
                  animationDelay: (120 + item.arrivalOrder * 65) + "ms",
                }}
                onPointerDown={() => dispatch({ type: "focus", id: item.id })}
                onFocus={() => dispatch({ type: "focus", id: item.id })}
              >
                <div
                  className="studio-window__titlebar"
                  ref={node => { titles.current[item.id] = node; }}
                  tabIndex={0}
                  aria-label={item.label + " window title bar. Use arrow keys to move."}
                  onKeyDown={e => keyboard(e, item.id, "move")}
                  onPointerDown={e => start(e, item.id, "move")}
                  onPointerMove={move}
                  onPointerUp={end}
                  onPointerCancel={end}
                >
                  <div className="studio-window__controls">
                    <button type="button" aria-label={"Close " + item.label} onClick={() => hide(item.id, "close")}><span className="studio-window__close" /></button>
                    <button type="button" aria-label={"Minimize " + item.label} onClick={() => hide(item.id, "minimize")}><span className="studio-window__minimize" /></button>
                    <button type="button" aria-label={(win.maximized ? "Restore " : "Maximize ") + item.label} onClick={() => dispatch({ type: "toggle-maximize", id: item.id })}><span className="studio-window__maximize" /></button>
                  </div>
                  <span className="studio-window__title">{item.label}</span>
                </div>
                <div className="studio-window__content"><DesktopWindowContent id={item.id} onOpen={open} /></div>
                <button
                  type="button"
                  className="studio-window__resize"
                  aria-label={"Resize " + item.label + " window with arrow keys"}
                  onKeyDown={e => keyboard(e, item.id, "resize")}
                  onPointerDown={e => { e.stopPropagation(); start(e, item.id, "resize"); }}
                  onPointerMove={move}
                  onPointerUp={end}
                  onPointerCancel={end}
                ><span aria-hidden="true" /></button>
              </section>
            );
          })}
        </div>
        <nav className="studio-desktop__dock" aria-label="Desktop dock">
          {DESKTOP_ITEMS.map(item => (
            <button
              type="button"
              key={item.id}
              data-dock-id={item.id}
              ref={node => { docks.current[item.id] = node; }}
              onClick={() => open(item.id)}
              aria-label={"Open " + item.label}
            >
              <span className="studio-desktop__dock-icon"><Icon id={item.id} icon={item.icon} /></span>
              <span className="studio-desktop__dock-label">{item.label}</span>
              <span className={"studio-desktop__dock-dot" + (state.windows[item.id].open && !state.windows[item.id].minimized ? " is-open" : "")} aria-hidden="true" />
            </button>
          ))}
        </nav>
      </main>
    );
}
export default DesktopExperience;
