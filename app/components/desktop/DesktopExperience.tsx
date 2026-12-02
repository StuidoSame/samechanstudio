"use client";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { DESKTOP_WINDOWS, type DesktopWindowId } from "./desktopRegistry";
import { DesktopWindowContent } from "./DesktopWindowContent";
import { desktopReducer, getActiveWindowId, isCompactDesktop, DESKTOP_WINDOW_MIN_BOUNDS, type DesktopAction } from "./desktopState";
import { createDesktopEntryState, createDesktopHistoryController, documentHref, parseDesktopLocation, type DesktopDocumentTarget, type DesktopHistoryController } from "./desktopRouting";
import { useDesktopViewport } from "./useDesktopViewport";
import "./desktop.css";
import { DesktopMenu } from "./DesktopMenu";
import { DesktopDock } from "./DesktopDock";
import { useI18n } from "../../i18n/I18nProvider";
import { getDesktopMessages } from "../../i18n/desktopMessages";
import { DEFAULT_DOCUMENT_READING, getDocumentApp, isDocumentWindowType, type DocumentWindowType, type DocumentReadingState } from "../../lib/documentRegistry";
import { DesktopDocumentContext } from "../documents/DesktopDocumentContext";
import { normalizeContactApp, type ContactRequest } from "./contactMailto";

const DocumentWindow = lazy(() => import("../documents/DocumentWindow").then(module => ({ default: module.DocumentWindow })));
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
export type DesktopExperienceProps = { initialDocument?: DesktopDocumentTarget; onReady?: () => void };
export function DesktopExperience({ initialDocument, onReady }: DesktopExperienceProps = {}) {
    const { locale, format } = useI18n();
    const copy = getDesktopMessages(locale);
    const [state, rawDispatch] = useReducer(desktopReducer, initialDocument, createDesktopEntryState);
    const stateSnapshot = useRef(state);
    const historyController = useRef<DesktopHistoryController | null>(null);
    const dispatch = useCallback((action: DesktopAction) => {
        stateSnapshot.current = desktopReducer(stateSnapshot.current, action);
        rawDispatch(action);
    }, []);
    const [restorationKey, setRestorationKey] = useState(0);
    const [routeNavigation, setRouteNavigation] = useState<Partial<Record<DocumentWindowType, { key: number; sectionId?: string }>>>(() => initialDocument ? { [initialDocument.type]: { key: 0, sectionId: initialDocument.sectionId } } : {});
    const [readyDocuments, setReadyDocuments] = useState<Partial<Record<DocumentWindowType, boolean>>>({});
    const readySent = useRef(false);
    const documentReady = useCallback((type: DocumentWindowType) => setReadyDocuments(current => current[type] ? current : { ...current, [type]: true }), []);
    const [contactRequest, setContactRequest] = useState<ContactRequest | null>(null);
    const gesture = useRef<Gesture | null>(null);
    const root = useRef<HTMLElement>(null);
    const workspace = useRef<HTMLDivElement>(null);
    const menu = useRef<HTMLElement>(null);
    const dock = useRef<HTMLElement>(null);
    const docks = useRef<Partial<Record<DesktopWindowId, HTMLButtonElement | null>>>({});
    const documentButtons = useRef<Partial<Record<DocumentWindowType, HTMLButtonElement | null>>>({});
    const titles = useRef<Partial<Record<DesktopWindowId, HTMLDivElement | null>>>({});
    const windows = useRef<Partial<Record<DesktopWindowId, HTMLElement | null>>>({});
    const animations = useRef<Partial<Record<DesktopWindowId, Animation>>>({});
    const focusFrame = useRef<number | null>(null);
    const committedWindows = useRef(state.windows);
    const active = getActiveWindowId(state), mobile = isCompactDesktop(state.viewport.width, state.viewport.height);
    useLayoutEffect(() => {
        stateSnapshot.current = state;
        committedWindows.current = state.windows;
        historyController.current?.capture(state);
    }, [state]);
    const cancelGesture = useCallback(() => {
        const g = gesture.current;
        if (!g)
            return;
        gesture.current = null;
        if (g.frame !== null)
            cancelAnimationFrame(g.frame);
        if (g.handle.hasPointerCapture?.(g.pointer))
            g.handle.releasePointerCapture(g.pointer);
        delete g.element.dataset.dragging;
        const bounds = committedWindows.current[g.id].bounds;
        g.element.style.transform = "translate3d(" + bounds.x + "px, " + bounds.y + "px, 0)";
        g.element.style.width = bounds.width + "px";
        g.element.style.height = bounds.height + "px";
    }, []);
    useDesktopViewport({ root, workspace, menu, dock }, dispatch, cancelGesture);
    useLayoutEffect(() => {
        if (!state.viewportInitialized) return;
        const controller = createDesktopHistoryController(window, () => stateSnapshot.current, next => {
            cancelGesture();
            dispatch({ type: "restore", state: next });
            setRestorationKey(value => value + 1);
        });
        historyController.current = controller;
        return () => { controller.dispose(); historyController.current = null; };
    }, [state.viewportInitialized, cancelGesture, dispatch]);
    useLayoutEffect(() => {
        if (readySent.current || !state.viewportInitialized || (initialDocument && !readyDocuments[initialDocument.type])) return;
        readySent.current = true;
        onReady?.();
    }, [state.viewportInitialized, initialDocument, readyDocuments, onReady]);
    useEffect(() => {
        window.addEventListener("blur", cancelGesture);
        return () => window.removeEventListener("blur", cancelGesture);
    }, [cancelGesture, dispatch]);
    useEffect(() => () => {
        cancelGesture();
        if (focusFrame.current !== null)
            cancelAnimationFrame(focusFrame.current);
        Object.values(animations.current).forEach(animation => animation?.cancel());
    }, [cancelGesture]);
    const open = useCallback((id: DesktopWindowId) => {
        cancelGesture();
        animations.current[id]?.cancel();
        delete animations.current[id];
        dispatch({ type: "open", id });
        if (focusFrame.current !== null)
            cancelAnimationFrame(focusFrame.current);
        focusFrame.current = requestAnimationFrame(() => {
            focusFrame.current = null;
            titles.current[id]?.focus();
        });
    }, [cancelGesture, dispatch]);
    const openDocument = useCallback((type: DocumentWindowType, appId?: string) => {
        const selectedApp = appId === undefined ? undefined : getDocumentApp(appId)?.id ?? (appId.slice(0, 100) || "unknown");
        cancelGesture();
        animations.current[type]?.cancel();
        delete animations.current[type];
        const action: DesktopAction = { type: "open-document", id: type, appId: selectedApp };
        const next = desktopReducer(stateSnapshot.current, action);
        historyController.current?.navigate(documentHref(next, type), next);
        dispatch(action);
        setRouteNavigation(current => ({ ...current, [type]: { key: (current[type]?.key ?? 0) + 1 } }));
        if (focusFrame.current !== null) cancelAnimationFrame(focusFrame.current);
        focusFrame.current = requestAnimationFrame(() => {
            focusFrame.current = null;
            titles.current[type]?.focus({ preventScroll: true });
        });
    }, [cancelGesture, dispatch]);
    const openContact = useCallback((appId?: string) => {
        const selected = appId === undefined ? "" : normalizeContactApp(appId);
        if (selected) setContactRequest(current => ({ appId: selected, sequence: (current?.sequence ?? 0) + 1 }));
        open("contact");
    }, [open]);
    const documentNavigation = useMemo(() => ({ openDocument, openContact }), [openDocument, openContact]);
    const focusLauncher = (id: DesktopWindowId) => {
        const launcher = isDocumentWindowType(id)
          ? mobile ? menu.current?.querySelector<HTMLButtonElement>(".desktop-menu__toggle") : documentButtons.current[id]
          : docks.current[id];
        launcher?.focus({ preventScroll: true });
    };
    const hide = (id: DesktopWindowId, type: "close" | "minimize") => {
        cancelGesture();
        animations.current[id]?.cancel();
        delete animations.current[id];
        if (focusFrame.current !== null)
            cancelAnimationFrame(focusFrame.current);
        focusFrame.current = null;
        focusLauncher(id);
        const commit = () => {
            const action: DesktopAction = { type, id };
            const next = desktopReducer(stateSnapshot.current, action);
            const route = parseDesktopLocation(window.location.href);
            if (type === "close" && route?.kind === "document" && route.type === id) historyController.current?.navigate("/", next, true);
            dispatch(action);
        };
        const element = windows.current[id];
        if (!element || typeof element.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            commit();
            return;
        }
        try {
            const animation = element.animate([{ opacity: 1, scale: "1" }, { opacity: 0, scale: type === "close" ? ".96" : ".75" }], { duration: 180, easing: "ease-in", fill: "forwards" });
            animations.current[id] = animation;
            animation.onfinish = () => {
                if (animations.current[id] !== animation) return;
                commit();
            };
        } catch { commit(); }
    };
    const start = (e: PointerEvent<HTMLElement>, id: DesktopWindowId, kind: "move" | "resize") => {
        if (mobile || gesture.current || !e.isPrimary || state.windows[id].maximized || e.button !== 0 || (kind === "move" && (e.target as HTMLElement).closest("button")))
            return;
        const element = e.currentTarget.closest<HTMLElement>("[data-window-id]");
        if (!element)
            return;
        e.preventDefault();
        dispatch({ type: "focus", id });
        try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { return; }
        element.dataset.dragging = "true";
        const bounds = state.windows[id].bounds;
        gesture.current = { id, kind, pointer: e.pointerId, x: e.clientX, y: e.clientY, bounds, next: bounds, element, handle: e.currentTarget, frame: null };
    };
    const move = (e: PointerEvent<HTMLElement>) => {
        const g = gesture.current;
        if (!g || g.pointer !== e.pointerId)
            return;
        const dx = e.clientX - g.x, dy = e.clientY - g.y, b = g.bounds, { width: w, height: h } = state.workspace;
        const minimum = DESKTOP_WINDOW_MIN_BOUNDS[g.id];
        g.next = g.kind === "move"
            ? { ...b, x: Math.max(0, Math.min(w - b.width, b.x + dx)), y: Math.max(0, Math.min(h - b.height, b.y + dy)) }
            : { ...b, width: Math.max(Math.min(minimum.width, w), Math.min(w - b.x, b.width + dx)), height: Math.max(Math.min(minimum.height, h), Math.min(h - b.y, b.height + dy)) };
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
        gesture.current = null;
        if (g.frame !== null)
            cancelAnimationFrame(g.frame);
        g.element.style.transform = "translate3d(" + g.next.x + "px, " + g.next.y + "px, 0)";
        g.element.style.width = g.next.width + "px";
        g.element.style.height = g.next.height + "px";
        if (g.handle.hasPointerCapture?.(e.pointerId))
            g.handle.releasePointerCapture(e.pointerId);
        delete g.element.dataset.dragging;
        if (g.kind === "move")
            dispatch({ type: "move", id: g.id, x: g.next.x, y: g.next.y });
        else
            dispatch({ type: "resize", id: g.id, width: g.next.width, height: g.next.height });
    };
    const keyboard = (e: KeyboardEvent<HTMLElement>, id: DesktopWindowId, kind: "move" | "resize") => {
        if (mobile || state.windows[id].maximized || e.target !== e.currentTarget)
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
    const selectDocumentApp = (type: DocumentWindowType, appId: string, reading?: Partial<DocumentReadingState>) => {
        const action: DesktopAction = { type: "document-select", id: type, appId: getDocumentApp(appId)?.id ?? (appId.slice(0, 100) || "unknown"), reading };
        const next = desktopReducer(stateSnapshot.current, action);
        const route = parseDesktopLocation(window.location.href);
        if (route?.kind === "document" && route.type === type) historyController.current?.navigate(documentHref(next, type), next, true);
        dispatch(action);
        setRouteNavigation(current => ({ ...current, [type]: { key: (current[type]?.key ?? 0) + 1 } }));
    };
    const updateDocumentReading = (type: DocumentWindowType, reading: Partial<DocumentReadingState>) => {
        const action: DesktopAction = { type: "document-reading", id: type, appId: stateSnapshot.current.documents[type].appId, reading };
        const next = desktopReducer(stateSnapshot.current, action);
        const route = parseDesktopLocation(window.location.href);
        if (route?.kind === "document" && route.type === type && ("view" in reading || "sectionId" in reading)) historyController.current?.navigate(documentHref(next, type), next, true);
        dispatch(action);
    };
    return (
      <DesktopDocumentContext.Provider value={documentNavigation}><main ref={root} className="studio-desktop" data-desktop-layout={mobile ? "single" : "floating"} aria-label="SAME STUDIO desktop" onKeyDown={event => {
        if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing) return;
        event.preventDefault();
        if (gesture.current) {
          const id = gesture.current.id;
          cancelGesture();
          titles.current[id]?.focus({ preventScroll: true });
        } else if (active && (event.target as HTMLElement).closest("[data-window-id]")) focusLauncher(active);
      }}>
        <div className="studio-desktop__wallpaper" aria-hidden="true" />
        <DesktopMenu menuRef={menu} onOpenApps={() => open("apps")} onOpenDocument={type => openDocument(type)} documentButtonsRef={documentButtons} />
        <div ref={workspace} className="studio-desktop__workspace">
          {DESKTOP_WINDOWS.map((registration) => {
            const item = { ...registration, label: isDocumentWindowType(registration.id) ? copy.menu[registration.id] : registration.label };
            const win = state.windows[item.id];
            // Full presentation does not change floating maximize/restore state.
            const b = mobile ? { x: 0, y: 0, ...state.workspace } : win.bounds;
            const visible = win.open && !win.minimized && (!mobile || active === item.id);
            return (
              <section
                key={item.id}
                ref={node => { windows.current[item.id] = node; }}
                className={"studio-window" + (active === item.id ? " is-active" : "") + (win.maximized ? " is-maximized" : "")}
                data-window-id={item.id}
                data-state={!win.open ? "closed" : win.minimized ? "minimized" : "open"}
                aria-label={format(copy.window.label, { name: item.label })}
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
                onPointerDown={event => { if (event.isPrimary && (!gesture.current || gesture.current.pointer === event.pointerId)) dispatch({ type: "focus", id: item.id }); }}
                onFocus={() => dispatch({ type: "focus", id: item.id })}
              >
                <div
                  className="studio-window__titlebar"
                  ref={node => { titles.current[item.id] = node; }}
                  tabIndex={0}
                  aria-label={format(mobile ? copy.window.titlebarSingle : copy.window.titlebar, { name: item.label })}
                  onKeyDown={e => keyboard(e, item.id, "move")}
                  onPointerDown={e => start(e, item.id, "move")}
                  onPointerMove={move}
                  onPointerUp={end}
                  onPointerCancel={cancelGesture}
                  onLostPointerCapture={cancelGesture}
                >
                  <div className="studio-window__controls">
                    <button type="button" aria-label={format(copy.window.close, { name: item.label })} onClick={() => hide(item.id, "close")}><span className="studio-window__close" /></button>
                    <button type="button" aria-label={format(copy.window.minimize, { name: item.label })} onClick={() => hide(item.id, "minimize")}><span className="studio-window__minimize" /></button>
                    <button type="button" disabled={mobile} aria-disabled={mobile || undefined} aria-label={format(mobile ? copy.window.alreadyFull : win.maximized ? copy.window.restore : copy.window.maximize, { name: item.label })} onClick={() => { cancelGesture(); dispatch({ type: "toggle-maximize", id: item.id }); }}><span className="studio-window__maximize" /></button>
                  </div>
                  <span className="studio-window__title">{item.label}</span>
                </div>
                <div className={"studio-window__content" + (isDocumentWindowType(item.id) ? " studio-window__content--document" : "")}>{isDocumentWindowType(item.id) ? win.open && <Suspense fallback={null}><DocumentWindow
                  type={item.id}
                  visible={visible}
                  restorationKey={restorationKey}
                  navigation={routeNavigation[item.id]}
                  onReady={documentReady}
                  appId={state.documents[item.id].appId}
                  readingState={state.documents[item.id].reading[state.documents[item.id].appId] ?? DEFAULT_DOCUMENT_READING}
                  onSelectApp={(appId, reading) => selectDocumentApp(item.id as DocumentWindowType, appId, reading)}
                  onReadingStateChange={reading => updateDocumentReading(item.id as DocumentWindowType, reading)}
                  onOpenDocument={openDocument}
                  onOpenContact={openContact}
                /></Suspense> : <DesktopWindowContent id={item.id} onOpen={open} contactRequest={contactRequest} />}</div>
                <button
                  type="button"
                  hidden={mobile || win.maximized}
                  className="studio-window__resize"
                  aria-label={format(copy.window.resize, { name: item.label })}
                  onKeyDown={e => keyboard(e, item.id, "resize")}
                  onPointerDown={e => { e.stopPropagation(); start(e, item.id, "resize"); }}
                  onPointerMove={move}
                  onPointerUp={end}
                  onPointerCancel={cancelGesture}
                  onLostPointerCapture={cancelGesture}
                ><span aria-hidden="true" /></button>
              </section>
            );
          })}
        </div>
        <DesktopDock windows={state.windows} onOpen={open} dockRef={dock} buttonsRef={docks} label={copy.dock.label} openLabel={name => format(copy.dock.openWindow, { name })} />
      </main></DesktopDocumentContext.Provider>
    );
}
export default DesktopExperience;
