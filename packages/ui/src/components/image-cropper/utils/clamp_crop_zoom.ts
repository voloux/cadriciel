export function clampCropZoom(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.round(Math.min(max, Math.max(min, value)) * 100) / 100;
}
