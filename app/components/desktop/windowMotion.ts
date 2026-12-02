export type MotionRect = { left: number; top: number; width: number; height: number };
export type MotionPhase = "opening" | "restoring" | "minimizing" | "maximizing" | "closing";
export type MotionSource = { kind: "dock" | "menu"; rect: MotionRect };
export type MotionBase = { x: number; y: number };
export type MinimizePose = { clipPath: string; opacity: string; contentOpacity: string };
export const WINDOW_MOTION_DURATION = { opening: 550, restoring: 550, minimizing: 560, maximizing: 360, closing: 180 } as const;
const REDUCED_MINIMIZE_DURATION = 100;
const GENIE_OFFSETS = [...Array.from({ length: 16 }, (_, index) => index / 16), .97, .99, 1];
const GENIE_RETARGET_TIMES = [.48, .72];

const mix = (from: number, to: number, progress: number) => from + (to - from) * progress;
const smoothstep = (progress: number) => progress * progress * (3 - 2 * progress);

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

function genieFrame(from: MotionRect, to: MotionRect, layout: MotionRect, base: MotionBase, radius: string, progress: number): Keyframe {
  const fromCenter = from.left + from.width / 2, toCenter = to.left + to.width / 2;
  const downward = to.top + to.height / 2 >= from.top + from.height / 2;
  const rows = Array.from({ length: 13 }, (_, index) => {
    const y = index / 12;
    const near = smoothstep(downward ? y : 1 - y);
    // Cross-sections nearest the destination lead the far side. At both ends
    // all rows agree, so the live window starts intact and lands on the icon.
    const squeeze = progress ** mix(1.85, .65, near);
    const center = mix(fromCenter, toCenter, squeeze);
    const half = mix(from.width, to.width, squeeze) / 2;
    return { y, left: center - half, right: center + half };
  });
  const left = Math.min(...rows.map(row => row.left)), right = Math.max(...rows.map(row => row.right));
  const rect = { left, top: mix(from.top, to.top, progress), width: right - left, height: mix(from.height, to.height, progress) };
  const point = (row: typeof rows[number], edge: "left" | "right") => `${((row[edge] - left) / rect.width * 100).toFixed(3)}% ${(row.y * 100).toFixed(3)}%`;
  const outline = [...rows.map(row => point(row, "left")), ...[...rows].reverse().map(row => point(row, "right"))];
  return {
    offset: progress,
    transform: transformAt(rect, layout, base),
    transformOrigin: "0 0",
    clipPath: `polygon(${outline.join(", ")})`,
    opacity: progress <= .97 ? 1 : 1 - smoothstep((progress - .97) / .03),
    borderRadius: radius,
  };
}

/** Animate the real outer frame; its content is laid out once at final size. */
export function windowMotionFrames(phase: MotionPhase, from: MotionRect, to: MotionRect, layout: MotionRect, base: MotionBase, radius = "15px"): Keyframe[] {
  if (phase === "minimizing") return GENIE_OFFSETS.map(progress => genieFrame(from, to, layout, base, radius, progress));
  if (phase === "closing") {
    const collapsed = { left: from.left + from.width * .02, top: from.top + from.height * .02, width: from.width * .96, height: from.height * .96 };
    return [{ transform: transformAt(from, layout, base), transformOrigin: "0 0", opacity: 1 }, { transform: transformAt(collapsed, layout, base), transformOrigin: "0 0", opacity: 0 }];
  }
  return [
    { transform: transformAt(from, layout, base), transformOrigin: "0 0", opacity: phase === "opening" || phase === "restoring" ? 0 : 1, borderRadius: radius },
    { transform: transformAt(to, layout, base), transformOrigin: "0 0", opacity: 1, borderRadius: radius },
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
  readDestination?: () => MotionRect | undefined;
  minimizePose?: MinimizePose;
  radius?: string;
  reducedMotion?: boolean;
  onComplete?: () => void;
  onSettled?: () => void;
};
type RunningMotion = { element: HTMLElement; phase: MotionPhase; animations: Animation[]; timer: number | null; retargetTimers: number[]; active: boolean; request: WindowMotionRequest };
type MotionClock = Pick<Window, "setTimeout" | "clearTimeout">;
export type WindowMotionController = ReturnType<typeof createWindowMotionController>;

export function createWindowMotionController(clock: MotionClock, activity: (active: boolean) => void = () => {}) {
  const running = new Map<string, RunningMotion>();
  const finish = (record: RunningMotion, commit: boolean) => {
    if (!record.active || running.get(record.request.id) !== record) return;
    record.active = false;
    running.delete(record.request.id);
    if (record.timer !== null) clock.clearTimeout(record.timer);
    for (const timer of record.retargetTimers) clock.clearTimeout(timer);
    for (const animation of record.animations) {
      animation.onfinish = null;
      animation.oncancel = null;
      try { animation.cancel(); } catch { /* The normal CSS state remains usable. */ }
    }
    record.element.dataset.windowMotion = "idle";
    delete record.element.dataset.motionSource;
    activity(running.size > 0);
    if (commit) record.request.onComplete?.();
    record.request.onSettled?.();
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
    const reducedMinimize = phase === "minimizing" && request.reducedMotion;
    element.dataset.nativeMotionManaged = "true";
    if ((request.reducedMotion && !reducedMinimize) || typeof element.animate !== "function" || !validMotionRect(request.layout) || !validMotionRect(request.from) || !validMotionRect(request.to)) {
      element.dataset.windowMotion = "idle";
      request.onComplete?.();
      request.onSettled?.();
      return;
    }
    const record: RunningMotion = { element, phase, animations: [], timer: null, retargetTimers: [], active: true, request };
    running.set(request.id, record);
    element.dataset.windowMotion = phase;
    element.dataset.motionSource = request.source?.kind ?? "safe";
    activity(true);
    const genie = phase === "minimizing" && Boolean(request.source) && !reducedMinimize;
    const safeMinimize = phase === "minimizing" && !request.source;
    const duration = reducedMinimize ? REDUCED_MINIMIZE_DURATION : safeMinimize ? WINDOW_MOTION_DURATION.closing : WINDOW_MOTION_DURATION[phase];
    const deadline = (remaining: number = duration) => {
      if (!record.active) return;
      if (record.timer !== null) clock.clearTimeout(record.timer);
      try { record.timer = clock.setTimeout(() => finish(record, true), remaining + 200); }
      catch { finish(record, true); }
    };
    try {
      let frames = reducedMinimize ? [{ opacity: 1 }, { opacity: 0 }]
        : windowMotionFrames(safeMinimize ? "closing" : phase, request.from, request.to, request.layout, request.base, request.radius);
      if (request.minimizePose) {
        const { clipPath, opacity } = request.minimizePose;
        frames[0] = { ...frames[0], clipPath, opacity };
        frames[1].clipPath = genieFrame(request.from, request.to, request.layout, request.base, request.radius ?? "15px", 1).clipPath;
      }
      const easing = reducedMinimize ? "linear" : phase === "closing" || safeMinimize ? "ease-in" : genie ? "cubic-bezier(.65, 0, .35, 1)" : "cubic-bezier(.22, 1, .36, 1)";
      const primary = element.animate(frames, { duration, easing, fill: "both" });
      record.animations.push(primary);
      primary.id = `native-window:${request.id}:${phase}`;
      primary.onfinish = () => finish(record, true);
      primary.oncancel = () => finish(record, true);
      primary.finished?.then(() => finish(record, true), () => finish(record, true));
      primary.ready?.then(() => {
        if (!record.active) return;
        const elapsed = typeof primary.currentTime === "number" ? Math.max(0, Math.min(duration, primary.currentTime)) : 0;
        deadline(duration - elapsed);
        const effect = primary.effect as KeyframeEffect | null;
        if (!genie || !request.readDestination || typeof effect?.setKeyframes !== "function") return;
        let destinations = GENIE_OFFSETS.map(() => request.to);
        const retarget = () => {
          if (!record.active) return;
          const progress = effect.getComputedTiming().progress;
          if (typeof progress !== "number") return;
          const anchor = GENIE_OFFSETS.find(offset => offset >= progress);
          if (anchor === undefined || anchor >= .99) return;
          const destination = request.readDestination?.();
          const previous = destinations[destinations.length - 1];
          if (!validMotionRect(destination) || (Object.keys(previous) as (keyof MotionRect)[]).every(key => Math.abs(destination[key] - previous[key]) < 1)) return;
          // Keep the current segment and its next keyframe. Only the remaining
          // path bends towards the new painted bounds, without moving the Dock.
          const nextDestinations = destinations.map((rect, index) => {
            const amount = smoothstep(Math.max(0, (GENIE_OFFSETS[index] - anchor) / (1 - anchor)));
            return { left: mix(rect.left, destination.left, amount), top: mix(rect.top, destination.top, amount), width: mix(rect.width, destination.width, amount), height: mix(rect.height, destination.height, amount) };
          });
          const nextFrames = frames.map((frame, index) => GENIE_OFFSETS[index] <= anchor ? frame : genieFrame(request.from, nextDestinations[index], request.layout, request.base, request.radius ?? "15px", GENIE_OFFSETS[index]));
          effect.setKeyframes(nextFrames);
          destinations = nextDestinations;
          frames = nextFrames;
        };
        try {
          for (const time of GENIE_RETARGET_TIMES) {
            if (time * duration <= elapsed) continue;
            record.retargetTimers.push(clock.setTimeout(() => {
              try { retarget(); } catch { /* A disappearing destination leaves the last valid path in place. */ }
            }, time * duration - elapsed));
          }
        } catch { /* Animation completion still settles the window. */ }
      }, () => finish(record, true));
      if (request.content && phase !== "closing" && !safeMinimize && !reducedMinimize) {
        const fade: Keyframe[] = genie
          ? [{ opacity: 1 }, { opacity: 1, offset: .46 }, { opacity: 0, offset: .8 }, { opacity: 0 }]
          : request.minimizePose ? [{ opacity: request.minimizePose.contentOpacity }, { opacity: 1, offset: .7 }, { opacity: 1 }]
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
