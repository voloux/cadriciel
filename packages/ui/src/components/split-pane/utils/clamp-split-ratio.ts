export function clampSplitRatio(ratio: number, minRatio: number, maxRatio: number): number {
  const safeMin = Math.max(0, Math.min(1, minRatio));
  const safeMax = Math.max(safeMin, Math.min(1, maxRatio));
  return Math.max(safeMin, Math.min(safeMax, ratio));
}
