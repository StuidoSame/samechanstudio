import type { IntroCamera } from "./introGeometry";

export const INTRO_WORDMARK = "SAME STUDIO";
export const INTRO_TIMELINE = {
  establishEnd: 800,
  typingEnd: 2340,
  cameraStart: 3200,
  cameraEnd: 5800,
  handoffStart: 5600,
  desktopReady: 6100,
  complete: 6900,
  reducedDesktopReady: 240,
  reducedComplete: 420,
} as const;

export type IntroMotionStage = "scene-ready" | "typing" | "brand-hold" | "zooming" | "wallpaper-handoff" | "desktop-arrival" | "completed";

function clamp(value: number) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

/** Zero velocity and acceleration at both ends; safe to sample on any visible frame. */
export function introSmootherstep(progress: number) {
  const p = clamp(progress);
  return p * p * p * (p * (p * 6 - 15) + 10);
}

export function getIntroMotion(elapsedMs: number, reducedMotion = false) {
  const elapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0);
  const readyAt = reducedMotion ? INTRO_TIMELINE.reducedDesktopReady : INTRO_TIMELINE.desktopReady;
  const completeAt = reducedMotion ? INTRO_TIMELINE.reducedComplete : INTRO_TIMELINE.complete;
  const stage: IntroMotionStage = elapsed >= completeAt ? "completed"
    : elapsed >= readyAt ? "desktop-arrival"
    : reducedMotion ? "scene-ready"
    : elapsed >= INTRO_TIMELINE.handoffStart ? "wallpaper-handoff"
    : elapsed >= INTRO_TIMELINE.cameraStart ? "zooming"
    : elapsed >= INTRO_TIMELINE.typingEnd ? "brand-hold"
    : elapsed >= INTRO_TIMELINE.establishEnd ? "typing" : "scene-ready";
  return {
    stage,
    characters: reducedMotion ? INTRO_WORDMARK.length : Math.min(INTRO_WORDMARK.length, Math.max(0, Math.floor((elapsed - INTRO_TIMELINE.establishEnd) / 140))),
    cameraProgress: reducedMotion ? 0 : clamp((elapsed - INTRO_TIMELINE.cameraStart) / (INTRO_TIMELINE.cameraEnd - INTRO_TIMELINE.cameraStart)),
    sceneOpacity: introSmootherstep(elapsed / (reducedMotion ? 180 : 650)),
    handoffProgress: reducedMotion ? introSmootherstep(elapsed / readyAt) : introSmootherstep((elapsed - INTRO_TIMELINE.handoffStart) / (INTRO_TIMELINE.desktopReady - INTRO_TIMELINE.handoffStart)),
    wordmarkOpacity: reducedMotion ? 0 : 1 - introSmootherstep((elapsed - 5300) / 450),
    desktopReady: elapsed >= readyAt,
    complete: elapsed >= completeAt,
  };
}

/** Equal ratios have equal visual travel; large portrait zooms do not rush the first half. */
export function interpolateLogIntroCamera(from: IntroCamera, to: IntroCamera, progress: number): IntroCamera {
  const amount = introSmootherstep(progress);
  if (amount === 0) return { ...from };
  if (amount === 1) return { ...to };
  return {
    translateX: from.translateX + (to.translateX - from.translateX) * amount,
    translateY: from.translateY + (to.translateY - from.translateY) * amount,
    scale: Math.exp(Math.log(from.scale) + (Math.log(to.scale) - Math.log(from.scale)) * amount),
  };
}

/** Opacity only: the wordmark remains attached to the same camera as the product. */
export function getIntroWordmarkOpacity(projectedWidth: number, viewportWidth: number, timelineOpacity = 1) {
  const safeWidth = Math.max(1, viewportWidth);
  const clippingFade = 1 - introSmootherstep((projectedWidth / safeWidth - 0.65) / 0.17);
  return Math.min(clamp(timelineOpacity), clippingFade);
}
