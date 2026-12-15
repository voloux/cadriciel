export function buildRingArcPath(options: {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly startAngleDeg: number;
  readonly endAngleDeg: number;
}): string {
  const { cx, cy, radius, startAngleDeg, endAngleDeg } = options;
  const sweep = endAngleDeg - startAngleDeg;
  if (sweep <= 0 || radius <= 0) {
    return "";
  }
  const clampedSweep = Math.min(359.99, sweep);
  const startRad = ((startAngleDeg - 90) * Math.PI) / 180;
  const endRad = ((startAngleDeg + clampedSweep - 90) * Math.PI) / 180;

  const x1 = cx + radius * Math.cos(startRad);
  const y1 = cy + radius * Math.sin(startRad);
  const x2 = cx + radius * Math.cos(endRad);
  const y2 = cy + radius * Math.sin(endRad);
  const largeArc = clampedSweep > 180 ? 1 : 0;

  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${String(largeArc)} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}
