export function formatChartValue(value: number): string {
  return Number.isFinite(value) ? String(value) : "\u2014";
}
