export function clampNumericValue(
  value: number,
  min: number | undefined,
  max: number | undefined,
  precision: number | undefined,
): number {
  let clamped = value;
  if (min !== undefined && clamped < min) {
    clamped = min;
  }
  if (max !== undefined && clamped > max) {
    clamped = max;
  }
  if (precision !== undefined && precision >= 0) {
    const factor = 10 ** precision;
    return Math.round(clamped * factor) / factor;
  }
  return Number(clamped.toPrecision(12));
}
