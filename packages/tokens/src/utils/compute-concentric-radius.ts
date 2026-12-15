export function computeConcentricRadius(
  outerRadius: number,
  padding: number,
  enabled: boolean,
): number {
  if (!enabled) {
    return outerRadius;
  }
  return Math.max(0, Math.round(outerRadius - padding));
}
