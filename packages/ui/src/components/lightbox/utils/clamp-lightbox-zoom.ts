export function clampLightboxZoom(value: number, minZoom: number, maxZoom: number): number {
  const clamped = Math.min(maxZoom, Math.max(minZoom, value));
  return Math.round(clamped * 100) / 100;
}
