import type { DesktopSize } from "./desktopState";

export type DesktopViewportMetrics = DesktopSize & { visualHeight: number; visualTop: number };
export type DesktopVisualViewport = { height: number; offsetTop: number; scale: number };

/** Pinch zoom belongs to the browser; only a scale-one visual viewport describes keyboard/chrome space. */
export function getDesktopViewportMetrics(layout: DesktopSize, visual?: DesktopVisualViewport | null, previous?: DesktopViewportMetrics): DesktopViewportMetrics {
  const positive = (value: number, fallback: number) => Number.isFinite(value) && value > 0 ? value : fallback;
  const width = positive(layout.width, previous?.width ?? 1440);
  const height = positive(layout.height, previous?.height ?? 900);
  if (!visual || !Number.isFinite(visual.scale) || visual.scale <= 0) return { width, height, visualHeight: height, visualTop: 0 };
  if (Math.abs(visual.scale - 1) > 0.01) {
    return { width, height, visualHeight: Math.min(height, previous?.visualHeight ?? height), visualTop: Math.max(0, Math.min(height - 1, previous?.visualTop ?? 0)) };
  }
  const visualHeight = Math.min(height, positive(visual.height, height));
  return { width, height, visualHeight, visualTop: Math.max(0, Math.min(height - visualHeight, Number.isFinite(visual.offsetTop) ? visual.offsetTop : 0)) };
}
