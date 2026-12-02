/** One bounded visual enhancement per browser document, independent of hydration. */
export const DIRECT_PAGE_UNFOLD_DURATION = 1000;

type DirectPageEntry = {
  status: "pending" | "running" | "completed" | "skipped";
  startedAt: number;
  reason?: string;
  root?: HTMLElement;
  finish?: (reason: string) => void;
  ready?: (root: HTMLElement | null) => void;
};

declare global {
  interface Window { __sameStudioDirectUnfold?: DirectPageEntry; }
}

/** Self-contained: serialized before the actual page to avoid a hydration flash. */
export function bootstrapDirectPageTransition(host: Window, duration: number) {
  const doc = host.document;
  const html = doc.documentElement;
  if (host.__sameStudioDirectUnfold) return;
  const entry: DirectPageEntry = { status: "skipped", startedAt: Date.now() };
  const cleanup: Array<() => void> = [];
  const finish = (reason: string) => {
    if (entry.status === "completed") return;
    entry.status = "completed";
    entry.reason = reason;
    while (cleanup.length) {
      try { cleanup.pop()?.(); } catch { /* Access stays open even if an API fails. */ }
    }
    html.dataset.directUnfold = "completed";
    const root = entry.root ?? doc.querySelector<HTMLElement>("[data-direct-page]");
    if (root) root.dataset.unfoldPhase = "completed";
    entry.root = undefined;
    entry.finish = undefined;
    entry.ready = undefined;
  };
  entry.finish = finish;
  host.__sameStudioDirectUnfold = entry;
  try {
    const navigation = host.performance?.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const media = host.matchMedia("(prefers-reduced-motion: reduce)");
    const css = (host as Window & { CSS?: typeof CSS }).CSS;
    const reason = host.location.hash ? "anchor" : navigation?.type === "back_forward" ? "history" : doc.hidden ? "background" : media.matches ? "reduced-motion" : !css?.supports("clip-path", "inset(1px round 1px)") ? "unsupported" : "";
    if (reason) {
      entry.reason = reason;
      entry.finish = undefined;
      html.dataset.directUnfold = "skipped";
      return;
    }
    const listen = (target: EventTarget, type: string, handler: EventListener) => {
      target.addEventListener(type, handler, { capture: true, passive: true });
      cleanup.push(() => target.removeEventListener(type, handler, true));
    };
    const settleInput = () => finish("interaction");
    for (const type of ["pointerdown", "keydown", "wheel", "touchstart", "focusin"]) listen(doc, type, settleInput);
    for (const type of ["resize", "orientationchange", "pagehide", "popstate", "hashchange", "error", "unhandledrejection"]) listen(host, type, () => finish(type));
    const visual = host.visualViewport;
    if (visual) {
      const measureVisualViewport = () => {
        if (!(visual.width > 0 && visual.height > 0 && visual.scale > 0)) return null;
        return [visual.width, visual.height, visual.offsetLeft, visual.offsetTop, visual.scale];
      };
      let visualBaseline = measureVisualViewport();
      listen(visual, "resize", () => {
        const next = measureVisualViewport();
        if (!next) return;
        // WebKit emits an initial resize with unchanged geometry after paint.
        // A not-yet-measurable viewport gets its baseline, rather than a cancel.
        if (!visualBaseline) { visualBaseline = next; return; }
        if (next.some((value, index) => Math.abs(value - visualBaseline![index]) > .001)) finish("viewport");
      });
    }
    listen(doc, "visibilitychange", () => { if (doc.hidden) finish("background"); });
    listen(host, "pageshow", event => { if ((event as PageTransitionEvent).persisted) finish("history"); });
    listen(media, "change", () => { if (media.matches) finish("reduced-motion"); });
    const animationFinished = (event: Event) => {
      const animation = event as AnimationEvent;
      if (animation.animationName === "direct-page-unfold") finish(event.type);
    };
    listen(doc, "animationend", animationFinished);
    listen(doc, "animationcancel", animationFinished);
    let actualStartObserved = false;
    listen(doc, "animationstart", event => {
      const animation = event as AnimationEvent;
      if (actualStartObserved || entry.status !== "running" || animation.animationName !== "direct-page-unfold") return;
      actualStartObserved = true;
      let progressed = Number.isFinite(animation.elapsedTime) ? animation.elapsedTime * 1000 : 0;
      try {
        const target = animation.target as Element | null;
        const active = target?.getAnimations?.().find(item => (item as CSSAnimation).animationName === "direct-page-unfold");
        if (typeof active?.currentTime === "number" && Number.isFinite(active.currentTime)) progressed = active.currentTime;
      } catch { /* The event's elapsed time is a safe fallback for older APIs. */ }
      progressed = Math.max(0, Math.min(duration, progressed));
      entry.startedAt = Date.now() - progressed;
      // Readiness can precede the first style flush. Give the actual CSS clock
      // its remaining duration once; frame/title/duplicate starts never extend it.
      scheduleDeadline(duration - progressed + 150);
    });
    let fallback: number | null = null;
    const scheduleDeadline = (delay = duration + 150) => {
      if (fallback !== null) host.clearTimeout(fallback);
      fallback = host.setTimeout(() => finish("deadline"), delay);
    };
    cleanup.push(() => { if (fallback !== null) host.clearTimeout(fallback); });
    scheduleDeadline();
    entry.ready = root => {
      if (entry.status !== "pending" || !root) return;
      if (Date.now() - entry.startedAt >= duration + 150) { finish("readiness-deadline"); return; }
      if (entry.root && entry.root !== root) { finish("remount"); return; }
      entry.root = root;
      entry.ready = undefined;
      entry.startedAt = Date.now();
      entry.status = "running";
      root.dataset.unfoldPhase = "unfolding";
      // All three elements already exist. This one attribute starts their CSS
      // clocks together, even when the actual HTML arrives in separate chunks.
      scheduleDeadline();
      html.dataset.directUnfold = "running";
    };
    entry.status = "pending";
    html.dataset.directUnfold = "pending";
  } catch {
    finish("failure");
  }
}

export function createDirectPageTransitionScript() {
  return `(${bootstrapDirectPageTransition.toString()})(window,${DIRECT_PAGE_UNFOLD_DURATION});`;
}

export function createDirectPageReadyScript() {
  return "window.__sameStudioDirectUnfold?.ready?.(document.currentScript?.parentElement);";
}

/** Layout-time claim prevents replay if React replaces the actual wrapper. */
export function claimDirectPageTransition(root: HTMLElement, host: Window = window) {
  const entry = host.__sameStudioDirectUnfold;
  if (!entry || (entry.status !== "running" && entry.status !== "pending")) {
    root.dataset.unfoldPhase = "completed";
    return () => {};
  }
  if ((entry.root && entry.root !== root) || (entry.status === "running" && Date.now() - entry.startedAt >= DIRECT_PAGE_UNFOLD_DURATION)) {
    entry.finish?.("remount");
    root.dataset.unfoldPhase = "completed";
    return () => {};
  }
  entry.root = root;
  root.dataset.unfoldPhase = entry.status === "running" ? "unfolding" : "route-ready";
  // Strict Mode re-runs the effect while retaining this exact DOM node.
  return () => {
    host.queueMicrotask(() => {
      if (!root.isConnected && (entry.status === "running" || entry.status === "pending")) entry.finish?.("unmount");
    });
  };
}
