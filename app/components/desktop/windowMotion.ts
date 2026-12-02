export type MotionRect = { left: number; top: number; width: number; height: number };
export type MotionPhase = "opening" | "restoring" | "minimizing" | "maximizing" | "closing";
export type MotionSource = { kind: "dock" | "menu"; rect: MotionRect };
export type MotionBase = { x: number; y: number };
export const WINDOW_MOTION_DURATION = { opening: 550, restoring: 550, minimizing: 440, maximizing: 360, closing: 180 } as const;

export function validMotionRect(rect: MotionRect | undefined): rect is MotionRect {
  return Boolean(rect && [rect.left, rect.top, rect.width, rect.height].every(Number.isFinite) && rect.width > 0 && rect.height > 0);
}

export function readMotionRect(element: Element | null | undefined): MotionRect | undefined {
  if (!element) return;
  const rect = element.getBoundingClientRect();
  const value = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  return validMotionRect(value) ? value : undefined;
}

/** Snapshot the actually painted icon/button before focus or menu collapse. */
export function captureMotionSource(element: HTMLElement | null | undefined, kind: MotionSource["kind"], viewport: { width: number; height: number }): MotionSource | undefined {
  const rect = readMotionRect(element);
  if (!rect || rect.left >= viewport.width || rect.top >= viewport.height || rect.left + rect.width <= 0 || rect.top + rect.height <= 0) return;
  return { kind, rect };
}

function transformAt(rect: MotionRect, layout: MotionRect, base: MotionBase): string {
  return `translate3d(${base.x + rect.left - layout.left}px, ${base.y + rect.top - layout.top}px, 0) scale(${rect.width / layout.width}, ${rect.height / layout.height})`;
}

/** Animate the real outer frame; its content is laid out once at final size. */
export function windowMotionFrames(phase: MotionPhase, from: MotionRect, to: MotionRect, layout: MotionRect, base: MotionBase, radius = "15px"): Keyframe[] {
  if (phase === "closing") {
    const collapsed = { left: from.left + from.width * .02, top: from.top + from.height * .02, width: from.width * .96, height: from.height * .96 };
    return [{ transform: transformAt(from, layout, base), transformOrigin: "0 0", opacity: 1 }, { transform: transformAt(collapsed, layout, base), transformOrigin: "0 0", opacity: 0 }];
  }
  return [
    { transform: transformAt(from, layout, base), transformOrigin: "0 0", opacity: phase === "opening" || phase === "restoring" ? 0 : 1, borderRadius: radius },
    { transform: transformAt(to, layout, base), transformOrigin: "0 0", opacity: phase === "minimizing" ? 0 : 1, borderRadius: radius },
  ];
}

export type WindowMotionRequest = {
  id: string;
  element: HTMLElement;
  content?: HTMLElement | null;
  phase: MotionPhase;
  layout: MotionRect;
  from: MotionRect;
  to: MotionRect;
  base: MotionBase;
  source?: MotionSource;
  radius?: string;
  reducedMotion?: boolean;
  onComplete?: () => void;
};
type RunningMotion = { element: HTMLElement; phase: MotionPhase; animations: Animation[]; timer: number | null; active: boolean; request: WindowMotionRequest };
type MotionClock = Pick<Window, "setTimeout" | "clearTimeout">;
export type WindowMotionController = ReturnType<typeof createWindowMotionController>;

export function createWindowMotionController(clock: MotionClock, activity: (active: boolean) => void = () => {}) {
  const running = new Map<string, RunningMotion>();
  const finish = (record: RunningMotion, commit: boolean) => {
    if (!record.active || running.get(record.request.id) !== record) return;
    record.active = false;
    running.delete(record.request.id);
    if (record.timer !== null) clock.clearTimeout(record.timer);
    for (const animation of record.animations) {
      animation.onfinish = null;
      animation.oncancel = null;
      try { animation.cancel(); } catch { /* The normal CSS state remains usable. */ }
    }
    record.element.dataset.windowMotion = "idle";
    delete record.element.dataset.motionSource;
    activity(running.size > 0);
    if (commit) record.request.onComplete?.();
  };
  const cancel = (id: string, commit = true) => {
    const record = running.get(id);
    if (!record) return;
    const visual = readMotionRect(record.element);
    finish(record, commit);
    return visual;
  };
  const run = (request: WindowMotionRequest) => {
    cancel(request.id, false);
    const { element, phase } = request;
    element.dataset.nativeMotionManaged = "true";
    if (request.reducedMotion || typeof element.animate !== "function" || !validMotionRect(request.layout) || !validMotionRect(request.from) || !validMotionRect(request.to)) {
      element.dataset.windowMotion = "idle";
      request.onComplete?.();
      return;
    }
    const record: RunningMotion = { element, phase, animations: [], timer: null, active: true, request };
    running.set(request.id, record);
    element.dataset.windowMotion = phase;
    element.dataset.motionSource = request.source?.kind ?? "safe";
    activity(true);
    const duration = WINDOW_MOTION_DURATION[phase];
    const deadline = (remaining: number = duration) => {
      if (!record.active) return;
      if (record.timer !== null) clock.clearTimeout(record.timer);
      try { record.timer = clock.setTimeout(() => finish(record, true), remaining + 200); }
      catch { finish(record, true); }
    };
    try {
      const primary = element.animate(windowMotionFrames(phase, request.from, request.to, request.layout, request.base, request.radius), { duration, easing: phase === "closing" ? "ease-in" : phase === "minimizing" ? "cubic-bezier(.4, 0, .7, .2)" : "cubic-bezier(.22, 1, .36, 1)", fill: "both" });
      record.animations.push(primary);
      primary.id = `native-window:${request.id}:${phase}`;
      primary.onfinish = () => finish(record, true);
      primary.oncancel = () => finish(record, true);
      primary.finished?.then(() => finish(record, true), () => finish(record, true));
      primary.ready?.then(() => {
        if (!record.active) return;
        const elapsed = typeof primary.currentTime === "number" ? Math.max(0, Math.min(duration, primary.currentTime)) : 0;
        deadline(duration - elapsed);
      }, () => finish(record, true));
      if (request.content && phase !== "closing") {
        const fade: Keyframe[] = phase === "minimizing"
          ? [{ opacity: 1 }, { opacity: 0, offset: .32 }, { opacity: 0 }]
          : phase === "maximizing" ? [{ opacity: .35 }, { opacity: 1, offset: .65 }, { opacity: 1 }]
          : [{ opacity: 0 }, { opacity: 0, offset: .18 }, { opacity: 1, offset: .7 }, { opacity: 1 }];
        const contentAnimation = request.content.animate(fade, { duration, easing: "linear", fill: "both" });
        record.animations.push(contentAnimation);
        contentAnimation.id = `native-window-content:${request.id}:${phase}`;
        contentAnimation.finished?.catch(() => {});
        contentAnimation.ready?.catch(() => {});
      }
      deadline();
    } catch { finish(record, true); }
  };
  return { run, cancel, phase: (id: string) => running.get(id)?.phase, cancelAll: (commit = true) => { for (const record of [...running.values()]) finish(record, commit); }, get activeCount() { return running.size; } };
}
