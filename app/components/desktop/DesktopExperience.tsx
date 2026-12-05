"use client";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DESKTOP_WINDOWS, type DesktopWindowId } from "./desktopRegistry";
import { DesktopWindowContent } from "./DesktopWindowContent";
import { desktopReducer, getActiveWindowId, getWindowDockId, isGameWindow, isCompactDesktop, type DesktopAction, type DesktopDockId, type DesktopState } from "./desktopState";
import { getGameMessages } from "../../i18n/gameMessages";
import { createDesktopEntryState, createDesktopHistoryController, documentHref, parseDesktopLocation, type DesktopEntryTarget, type DesktopHistoryController } from "./desktopRouting";
import { useDesktopViewport } from "./useDesktopViewport";
import { useDesktopWindowGestures } from "./useDesktopWindowGestures";
import "./desktop.css";
import { captureMotionSource, createWindowMotionController, readMotionRect, type MinimizePose, type MotionPhase, type MotionRect, type MotionSource, type WindowMotionController } from "./windowMotion";
import "./window-motion.css";
import { DesktopMenu } from "./DesktopMenu";
import { DesktopDock } from "./DesktopDock";
import { DesktopHome, DesktopWallpaper } from "./DesktopHome";
import { useI18n } from "../../i18n/I18nProvider";
import { getDesktopMessages } from "../../i18n/desktopMessages";
import { DEFAULT_DOCUMENT_READING, getDocumentApp, isDocumentWindowType, type DocumentWindowType, type DocumentReadingState } from "../../lib/documentRegistry";
import { DesktopDocumentContext } from "../documents/DesktopDocumentContext";
import { normalizeContactApp, type ContactRequest } from "./contactMailto";

const DocumentWindow = lazy(() => import("../documents/DocumentWindow").then(module => ({ default: module.DocumentWindow })));
const DrumStudio = lazy(() => import("../play/drum/DrumStudio").then(module => ({ default: module.DrumStudio })));
const GameWindow = lazy(() => import("../play/games/GameWindow").then(module => ({ default: module.GameWindow })));
type PendingMotion = { phase: MotionPhase; source?: MotionSource; from?: MotionRect; minimizePose?: MinimizePose };
export type DesktopExperienceProps = { initialTarget?: DesktopEntryTarget; onReady?: () => void };
export function DesktopExperience({ initialTarget, onReady }: DesktopExperienceProps = {}) {
    const initialDocument = initialTarget?.type === "about" ? undefined : initialTarget;
    const { locale, format, messages } = useI18n();
    const copy = getDesktopMessages(locale);
    const gameCopy = getGameMessages(locale);
    const itemLabel = (id: DesktopWindowId | DesktopDockId, fallback: string) =>
        isGameWindow(id) ? gameCopy.games[id].name : id === "apps" || id === "about" || id === "contact" ? copy.windowNames[id] : isDocumentWindowType(id) ? copy.menu[id] : fallback;
    const [state, setState] = useState(() => createDesktopEntryState(initialTarget));
    const stateSnapshot = useRef(state);
    const historyController = useRef<DesktopHistoryController | null>(null);
    const contents = useRef<Partial<Record<DesktopWindowId, HTMLDivElement | null>>>({});
    const contentScroll = useRef(new Map<DesktopWindowId, { top: number; left: number }>());
    const visibleContents = useRef(new Set<DesktopWindowId>());
    const rememberContentScroll = useCallback((id: DesktopWindowId) => {
        const node = contents.current[id];
        // Documents manage their own reader/overview positions. A hidden
        // WebKit scroller can emit zero after display:none; never save that.
        if (isDocumentWindowType(id) || !visibleContents.current.has(id) || !node || !node.clientHeight || node.closest<HTMLElement>("[data-window-id]")?.hidden) return;
        contentScroll.current.set(id, { top: node.scrollTop, left: node.scrollLeft });
    }, []);
    const dispatch = useCallback((action: DesktopAction, beforeCommit?: (next: DesktopState) => void) => {
        if (action.type === "open" || action.type === "open-document" || action.type === "focus" || action.type === "restore") {
            for (const { id } of DESKTOP_WINDOWS) rememberContentScroll(id);
        }
        const current = stateSnapshot.current;
        const next = desktopReducer(current, action);
        // History captures the outgoing entry using the current snapshot. The
        // same computed result becomes both the incoming entry and React state.
        beforeCommit?.(next);
        if (next === current) return;
        stateSnapshot.current = next;
        setState(next);
    }, [rememberContentScroll]);
    const [restorationKey, setRestorationKey] = useState(0);
    const [routeNavigation, setRouteNavigation] = useState<Partial<Record<DocumentWindowType, { key: number; sectionId?: string }>>>(() => initialDocument ? { [initialDocument.type]: { key: 0, sectionId: initialDocument.sectionId } } : {});
    const [readyDocuments, setReadyDocuments] = useState<Partial<Record<DocumentWindowType, boolean>>>({});
    const readySent = useRef(false);
    const documentReady = useCallback((type: DocumentWindowType) => setReadyDocuments(current => current[type] ? current : { ...current, [type]: true }), []);
    const [contactRequest, setContactRequest] = useState<ContactRequest | null>(null);
    const root = useRef<HTMLElement>(null);
    const workspace = useRef<HTMLDivElement>(null);
    const menu = useRef<HTMLElement>(null);
    const dock = useRef<HTMLElement>(null);
    const docks = useRef<Partial<Record<DesktopDockId, HTMLButtonElement | null>>>({});
    const documentLinks = useRef<Partial<Record<DocumentWindowType, HTMLAnchorElement | null>>>({});
    const titles = useRef<Partial<Record<DesktopWindowId, HTMLDivElement | null>>>({});
    const windows = useRef<Partial<Record<DesktopWindowId, HTMLElement | null>>>({});
    const motion = useRef<WindowMotionController | null>(null);
    const pendingMotion = useRef(new Map<DesktopWindowId, PendingMotion>());
    const [motionRevision, setMotionRevision] = useState(0);
    const [minimizing, setMinimizing] = useState<ReadonlySet<DesktopWindowId>>(() => new Set());
    const focusFrame = useRef<number | null>(null);
    const committedWindows = useRef(state.windows);
    const active = getActiveWindowId(state), mobile = isCompactDesktop(state.viewport.width, state.viewport.height);
    const homeCovered = active !== null && (mobile || state.windows[active].maximized);
    useEffect(() => {
        const element = root.current;
        if (!element) return;
        const sync = () => element.toggleAttribute("data-home-tab-hidden", document.hidden);
        sync();
        document.addEventListener("visibilitychange", sync);
        return () => document.removeEventListener("visibilitychange", sync);
    }, []);
    useLayoutEffect(() => {
        committedWindows.current = state.windows;
        historyController.current?.capture(state);
    }, [state]);
    const settleWindowMotion = useCallback((id: DesktopWindowId) => {
        pendingMotion.current.delete(id);
        motion.current?.cancel(id, true);
    }, []);
    const { cancelGesture, start, move, end, keyboard, canFocus } = useDesktopWindowGestures(state, mobile, stateSnapshot, committedWindows, dispatch, settleWindowMotion);
    const cancelMotions = useCallback((commit = true) => {
        pendingMotion.current.clear();
        motion.current?.cancelAll(commit);
    }, []);
    useLayoutEffect(() => {
        motion.current = createWindowMotionController(window, active => {
            if (!root.current) return;
            if (active) root.current.dataset.nativeWindowMotion = "true";
            else delete root.current.dataset.nativeWindowMotion;
        });
        return () => { motion.current?.cancelAll(false); motion.current = null; };
    }, []);
    const beforeMeasure = useCallback(() => { cancelGesture(); cancelMotions(); }, [cancelGesture, cancelMotions]);
    useDesktopViewport({ root, workspace, menu, dock }, dispatch, beforeMeasure);
    useLayoutEffect(() => {
        const nextVisible = new Set<DesktopWindowId>();
        for (const { id } of DESKTOP_WINDOWS) {
            if (isDocumentWindowType(id)) continue;
            const win = state.windows[id], node = contents.current[id];
            if (!node || !win.open || win.minimized || (mobile && active !== id)) continue;
            nextVisible.add(id);
            const saved = contentScroll.current.get(id);
            if (!visibleContents.current.has(id) && saved) {
                node.scrollTop = saved.top;
                node.scrollLeft = saved.left;
            }
        }
        // Restore only on visibility changes, preserving app-driven tab/detail
        // navigation while the window remains visible.
        visibleContents.current = nextVisible;
    }, [state, mobile, active]);
    useLayoutEffect(() => {
        const controller = motion.current;
        if (!controller || !state.viewportInitialized) return;
        for (const [id, plan] of pendingMotion.current) {
            pendingMotion.current.delete(id);
            const node = windows.current[id], win = state.windows[id];
            if (!node || !win.open || win.minimized || (mobile && active !== id)) continue;
            node.dataset.nativeMotionManaged = "true";
            const layout = readMotionRect(node);
            if (!layout) continue;
            const bounds = mobile ? { x: 0, y: 0 } : win.bounds;
            controller.run({ id, element: node, content: node.querySelector<HTMLElement>(".studio-window__content"), phase: plan.phase, layout, from: plan.from ?? plan.source?.rect ?? layout, to: layout, base: bounds, source: plan.source, minimizePose: plan.minimizePose, radius: getComputedStyle(node).borderRadius, reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches });
        }
    }, [state, mobile, active, motionRevision]);
    useLayoutEffect(() => {
        if (!state.viewportInitialized) return;
        const controller = createDesktopHistoryController(window, () => stateSnapshot.current, next => {
            cancelGesture();
            cancelMotions(false);
            dispatch({ type: "restore", state: next });
            setRestorationKey(value => value + 1);
        });
        historyController.current = controller;
        return () => { controller.dispose(); historyController.current = null; };
    }, [state.viewportInitialized, cancelGesture, cancelMotions, dispatch]);
    useLayoutEffect(() => {
        if (readySent.current || !state.viewportInitialized || (initialDocument && !readyDocuments[initialDocument.type])) return;
        readySent.current = true;
        onReady?.();
    }, [state.viewportInitialized, initialDocument, readyDocuments, onReady]);
    useEffect(() => {
        let blurFrame: number | null = null;
        const settle = () => {
            if (blurFrame !== null) cancelAnimationFrame(blurFrame);
            blurFrame = null;
            cancelGesture();
            cancelMotions();
        };
        const blurred = () => {
            cancelGesture();
            if (blurFrame !== null) cancelAnimationFrame(blurFrame);
            // Opening a native menu can briefly blur and refocus the page in
            // one frame. Only a sustained loss invalidates window motion.
            blurFrame = requestAnimationFrame(() => {
                blurFrame = null;
                if (document.hidden || !document.hasFocus()) cancelMotions();
            });
        };
        const hidden = () => { if (document.hidden) settle(); };
        const media = window.matchMedia("(prefers-reduced-motion: reduce)");
        const changed = () => { if (media.matches) settle(); };
        const observer = typeof MutationObserver === "undefined" ? null : new MutationObserver(settle);
        observer?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-font-size", "lang", "data-font-locale"] });
        window.addEventListener("blur", blurred);
        document.addEventListener("visibilitychange", hidden);
        // Font delivery can occur as a newly opened app becomes visible.
        // The viewport observer settles any resulting actual geometry change.
        media.addEventListener("change", changed);
        return () => {
            if (blurFrame !== null) cancelAnimationFrame(blurFrame);
            observer?.disconnect();
            window.removeEventListener("blur", blurred);
            document.removeEventListener("visibilitychange", hidden);
            media.removeEventListener("change", changed);
        };
    }, [cancelGesture, cancelMotions]);
    useEffect(() => { cancelMotions(); }, [locale, cancelMotions]);
    const cancelScheduledFocus = useCallback(() => {
        if (focusFrame.current === null) return;
        cancelAnimationFrame(focusFrame.current);
        focusFrame.current = null;
    }, []);
    useEffect(() => () => {
        cancelGesture();
        cancelScheduledFocus();
        pendingMotion.current.clear();
        motion.current?.cancelAll(false);
    }, [cancelGesture, cancelScheduledFocus]);
    const scheduleTitleFocus = useCallback((id: DesktopWindowId, options?: FocusOptions) => {
        cancelScheduledFocus();
        focusFrame.current = requestAnimationFrame(() => {
            focusFrame.current = null;
            titles.current[id]?.focus(options);
        });
    }, [cancelScheduledFocus]);
    const launchSource = useCallback((id: DesktopWindowId, source?: HTMLElement, kind?: MotionSource["kind"]) => {
        const viewport = { width: window.innerWidth, height: window.innerHeight };
        const selectedKind = kind ?? (source?.closest(".desktop-menu") || isDocumentWindowType(id) ? "menu" : "dock");
        const captured = captureMotionSource(source, selectedKind, viewport);
        if (captured) return captured;
        if (isDocumentWindowType(id)) return captureMotionSource(documentLinks.current[id], "menu", viewport) ?? captureMotionSource(menu.current?.querySelector<HTMLElement>(".desktop-menu__toggle"), "menu", viewport);
        const dockId = getWindowDockId(id);
        return captureMotionSource(dockId ? docks.current[dockId]?.querySelector<HTMLElement>(".studio-desktop__dock-icon") : undefined, "dock", viewport);
    }, []);
    const prepareOpening = useCallback((id: DesktopWindowId, source?: HTMLElement, kind?: MotionSource["kind"]) => {
        const captured = launchSource(id, source, kind);
        const win = stateSnapshot.current.windows[id];
        const phase = motion.current?.phase(id);
        if (win.open && !win.minimized && phase !== "minimizing" && phase !== "closing") return;
        const element = windows.current[id];
        let minimizePose: MinimizePose | undefined;
        if (phase === "minimizing" && element && !element.hidden) {
            const { clipPath, opacity } = getComputedStyle(element);
            const content = contents.current[id];
            minimizePose = { clipPath, opacity, contentOpacity: content ? getComputedStyle(content).opacity : "1" };
        }
        const interrupted = motion.current?.cancel(id, false);
        if (element) { element.dataset.nativeMotionManaged = "true"; element.hidden = false; }
        pendingMotion.current.set(id, { phase: win.minimized || phase === "minimizing" ? "restoring" : "opening", source: captured, from: interrupted, minimizePose });
        // Reopening an interrupted hide can leave reducer state unchanged.
        // Flush the new visual intent independently of that reducer bailout.
        setMotionRevision(value => value + 1);
    }, [launchSource]);
    const open = useCallback((id: DesktopWindowId, source?: HTMLElement, kind?: MotionSource["kind"]) => {
        prepareOpening(id, source, kind);
        cancelGesture();
        dispatch({ type: "open", id });
        scheduleTitleFocus(id);
    }, [cancelGesture, dispatch, prepareOpening, scheduleTitleFocus]);
    useEffect(() => {
        const openHomeSection = () => {
            if (window.location.pathname !== "/") return;
            const section = window.location.hash.slice(1);
            if (section === "about" || section === "apps" || section === "contact") open(section);
        };
        openHomeSection();
        window.addEventListener("hashchange", openHomeSection);
        return () => window.removeEventListener("hashchange", openHomeSection);
    }, [open]);
    const openDocument = useCallback((type: DocumentWindowType, appId?: string, source?: HTMLElement) => {
        prepareOpening(type, source, "menu");
        const selectedApp = appId === undefined ? undefined : getDocumentApp(appId)?.id ?? (appId.slice(0, 100) || "unknown");
        cancelGesture();
        dispatch({ type: "open-document", id: type, appId: selectedApp }, next => {
            historyController.current?.navigate(documentHref(next, type, window.location.href), next);
        });
        setRouteNavigation(current => ({ ...current, [type]: { key: (current[type]?.key ?? 0) + 1 } }));
        scheduleTitleFocus(type, { preventScroll: true });
    }, [cancelGesture, dispatch, prepareOpening, scheduleTitleFocus]);
    const openContact = useCallback((appId?: string) => {
        const selected = appId === undefined ? "" : normalizeContactApp(appId);
        if (selected) setContactRequest(current => ({ appId: selected, sequence: (current?.sequence ?? 0) + 1 }));
        open("contact");
    }, [open]);
    const documentNavigation = useMemo(() => ({ openDocument, openContact }), [openDocument, openContact]);
    const focusLauncher = (id: DesktopWindowId) => {
        const launcher = isDocumentWindowType(id)
          ? mobile ? menu.current?.querySelector<HTMLButtonElement>(".desktop-menu__toggle") : documentLinks.current[id]
          : docks.current[getWindowDockId(id) ?? "apps"];
        launcher?.focus({ preventScroll: true });
    };
    const hide = (id: DesktopWindowId, type: "close" | "minimize") => {
        const current = stateSnapshot.current.windows[id];
        if (!current.open || current.minimized || motion.current?.phase(id) === "minimizing") return;
        const isMinimize = type === "minimize";
        const element = windows.current[id];
        const captureTarget = (target: HTMLElement | null | undefined, kind: MotionSource["kind"]) => {
            const read = () => captureMotionSource(target, kind, { width: window.innerWidth, height: window.innerHeight });
            const source = read();
            return source ? { source, readDestination: () => read()?.rect, launcher: target?.closest<HTMLElement>("button, a[data-document-link]") } : undefined;
        };
        const target = !isMinimize ? undefined : isDocumentWindowType(id)
            ? captureTarget(menu.current?.querySelector<HTMLElement>(".desktop-menu__toggle"), "menu") ?? captureTarget(documentLinks.current[id], "menu")
            : captureTarget((docks.current[getWindowDockId(id) ?? "apps"] ?? docks.current.apps)?.querySelector<HTMLElement>(".studio-desktop__dock-icon"), "dock");
        rememberContentScroll(id);
        // An interrupted pointer resize rolls back to committed layout. Start
        // the new motion from the visible preview before release resets it.
        const from = motion.current?.cancel(id, false) ?? readMotionRect(element);
        pendingMotion.current.delete(id);
        cancelGesture();
        cancelScheduledFocus();
        if (isMinimize && element?.contains(document.activeElement)) {
            if (target?.launcher) target.launcher.focus({ preventScroll: true });
            else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        } else if (!isMinimize) focusLauncher(id);
        const commit = () => {
            // The terminal WAAPI frame is transparent. Hide synchronously so a
            // batched React update cannot briefly repaint the full-size window.
            if (windows.current[id]) windows.current[id]!.hidden = true;
            dispatch({ type, id }, next => {
                const route = parseDesktopLocation(window.location.href);
                if (type === "close" && route && route.kind !== "home" && route.type === id) historyController.current?.navigate("/", next, true);
            });
        };
        if (!element || !from || !motion.current) {
            commit();
            return;
        }
        element.dataset.nativeMotionManaged = "true";
        const layout = readMotionRect(element);
        if (!layout) { commit(); return; }
        if (isMinimize && !("inert" in element)) { commit(); return; }
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (isMinimize) setMinimizing(windows => new Set(windows).add(id));
        motion.current.run({
            id, element, content: element.querySelector<HTMLElement>(".studio-window__content"),
            phase: isMinimize ? "minimizing" : "closing", layout, from, to: target?.source.rect ?? layout,
            base: mobile ? { x: 0, y: 0 } : current.bounds, source: target?.source, readDestination: target?.readDestination,
            radius: getComputedStyle(element).borderRadius, reducedMotion, onComplete: commit,
            onSettled: isMinimize ? () => setMinimizing(windows => {
                const next = new Set(windows);
                next.delete(id);
                return next;
            }) : undefined,
        });
    };
    const toggleMaximize = (id: DesktopWindowId) => {
        if (mobile) return;
        cancelGesture();
        const node = windows.current[id];
        const from = motion.current?.cancel(id, false) ?? readMotionRect(node);
        pendingMotion.current.delete(id);
        if (node) node.dataset.nativeMotionManaged = "true";
        if (from) {
            pendingMotion.current.set(id, { phase: "maximizing", from });
            setMotionRevision(value => value + 1);
        }
        dispatch({ type: "toggle-maximize", id });
    };
    const selectDocumentApp = (type: DocumentWindowType, appId: string, reading?: Partial<DocumentReadingState>) => {
        dispatch({ type: "document-select", id: type, appId: getDocumentApp(appId)?.id ?? (appId.slice(0, 100) || "unknown"), reading }, next => {
            const route = parseDesktopLocation(window.location.href);
            if (route?.kind === "document" && route.type === type) historyController.current?.navigate(documentHref(next, type, window.location.href), next, true);
        });
        setRouteNavigation(current => ({ ...current, [type]: { key: (current[type]?.key ?? 0) + 1 } }));
    };
    const updateDocumentReading = (type: DocumentWindowType, reading: Partial<DocumentReadingState>) => {
        dispatch({ type: "document-reading", id: type, appId: stateSnapshot.current.documents[type].appId, reading }, next => {
            const route = parseDesktopLocation(window.location.href);
            if (route?.kind === "document" && route.type === type && ("view" in reading || "sectionId" in reading)) historyController.current?.navigate(documentHref(next, type, window.location.href), next, true);
        });
    };
    return (
      <DesktopDocumentContext.Provider value={documentNavigation}><main ref={root} className="studio-desktop" data-desktop-layout={mobile ? "single" : "floating"} data-home-covered={homeCovered ? "" : undefined} aria-label={`SAME STUDIO ${messages.navigation.home}`} onKeyDown={event => {
        if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing) return;
        event.preventDefault();
        const interrupted = cancelGesture();
        if (interrupted) {
          titles.current[interrupted]?.focus({ preventScroll: true });
        } else if (active && (event.target as HTMLElement).closest("[data-window-id]")) focusLauncher(active);
      }}>
        <DesktopWallpaper />
        <DesktopMenu menuRef={menu} onOpenApps={source => open("apps", source, "menu")} onOpenDocument={(type, source) => openDocument(type, undefined, source)} documentLinksRef={documentLinks} />
        <div ref={workspace} className="studio-desktop__workspace">
          <DesktopHome locale={locale} copy={copy.home} motto={copy.about.motto} covered={homeCovered} activeWindow={active} />
          {DESKTOP_WINDOWS.map((registration) => {
            const item = { ...registration, label: itemLabel(registration.id, registration.label) };
            const win = state.windows[item.id];
            // Full presentation does not change floating maximize/restore state.
            const b = mobile ? { x: 0, y: 0, ...state.workspace } : win.bounds;
            const leaving = minimizing.has(item.id);
            const visible = win.open && !win.minimized && (!mobile || active === item.id || leaving);
            const interactive = visible && !leaving;
            return (
              <section
                key={item.id}
                ref={node => { windows.current[item.id] = node; }}
                className={"studio-window" + (active === item.id ? " is-active" : "") + (win.maximized ? " is-maximized" : "")}
                data-window-id={item.id}
                data-window-motion="idle"
                data-state={!win.open ? "closed" : win.minimized ? "minimized" : "open"}
                aria-label={format(copy.window.label, { name: item.label })}
                aria-hidden={!interactive || undefined}
                inert={!interactive}
                hidden={!visible}
                style={{
                  transform: "translate3d(" + b.x + "px, " + b.y + "px, 0)",
                  width: b.width,
                  height: b.height,
                  zIndex: state.zOrder.indexOf(item.id) + 1,
                  animationDelay: (120 + item.arrivalOrder * 65) + "ms",
                }}
                onPointerDown={event => { if (canFocus(event)) dispatch({ type: "focus", id: item.id }); }}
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
                    <button type="button" disabled={mobile} aria-disabled={mobile || undefined} aria-label={format(mobile ? copy.window.alreadyFull : win.maximized ? copy.window.restore : copy.window.maximize, { name: item.label })} onClick={() => toggleMaximize(item.id)}><span className="studio-window__maximize" /></button>
                  </div>
                  <span className="studio-window__title">{item.label}</span>
                </div>
                <div ref={node => { contents.current[item.id] = node; }} onScroll={() => rememberContentScroll(item.id)} className={"studio-window__content" + (isDocumentWindowType(item.id) ? " studio-window__content--document" : "")}>{isDocumentWindowType(item.id) ? win.open && <Suspense fallback={null}><DocumentWindow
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
                /></Suspense> : item.id === "drum" ? win.open && <Suspense fallback={<p role="status">{item.label}…</p>}><DrumStudio active={active === item.id && interactive} locale={locale}/></Suspense>
                : isGameWindow(item.id) ? win.open && <Suspense fallback={<p role="status">{item.label}…</p>}><GameWindow id={item.id} active={active === item.id && interactive} locale={locale}/></Suspense>
                : <DesktopWindowContent id={item.id} open={win.open} onOpen={open} contactRequest={contactRequest} />}</div>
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
        <DesktopDock locale={locale} windows={state.windows} onOpen={open} dockRef={dock} buttonsRef={docks} label={copy.dock.label} itemLabel={itemLabel} openLabel={name => format(copy.dock.openWindow, { name })} />
      </main></DesktopDocumentContext.Provider>
    );
}
export default DesktopExperience;
