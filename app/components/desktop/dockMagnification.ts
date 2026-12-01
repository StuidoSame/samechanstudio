/** Smooth, symmetric influence based on untransformed button centers. */
export function dockScaleAtDistance(distance: number, radius = 180, peak = 1.5): number {
  if (!Number.isFinite(distance) || !Number.isFinite(radius) || radius <= 0 || !Number.isFinite(peak)) return 1;
  const progress = Math.min(1, Math.abs(distance) / radius);
  const influence = Math.cos(progress * Math.PI / 2) ** 2;
  return 1 + Math.max(0, peak - 1) * influence;
}
