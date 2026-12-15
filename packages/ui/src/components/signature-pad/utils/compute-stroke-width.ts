import type { CartesianPoint } from "@voloux/ui/core";

export function computeStrokeWidth(
  points: readonly CartesianPoint[],
  durationMs: number,
  minWidth: number,
  maxWidth: number,
): number {
  const safeMin = Math.max(0.5, minWidth);
  const safeMax = Math.max(safeMin, maxWidth);

  if (points.length < 2) {
    return (safeMin + safeMax) / 2;
  }

  let totalDistance = 0;
  for (let index = 1; index < points.length; index += 1) {
    const prev = points[index - 1];
    const curr = points[index];
    if (prev !== undefined && curr !== undefined) {
      totalDistance += Math.hypot(curr.x - prev.x, curr.y - prev.y);
    }
  }

  const safeDuration = Math.max(16, durationMs);
  const velocity = totalDistance / safeDuration;
  const normalized = Math.max(0, Math.min(1, velocity / 2));
  const width = safeMax - normalized * (safeMax - safeMin);
  return Math.round(width * 100) / 100;
}
