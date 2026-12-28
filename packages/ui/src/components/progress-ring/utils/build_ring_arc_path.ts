/**
 * SVG path of an arc, clockwise from 12 o'clock.
 *
 * Arcs of more than half a turn are split in two. The end of a full turn is also its start, and SVG
 * draws nothing for an arc whose ends coincide, not even when they only do so after rounding.
 */
export function buildRingArcPath(options: {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly startAngleDeg: number;
  readonly endAngleDeg: number;
}): string {
  const { cx, cy, radius, startAngleDeg, endAngleDeg } = options;
  const sweep = Math.min(360, endAngleDeg - startAngleDeg);
  if (sweep <= 0 || radius <= 0) {
    return "";
  }
  const pointAt = (offsetDeg: number): string => {
    const radians = ((startAngleDeg + offsetDeg - 90) * Math.PI) / 180;
    const x = cx + radius * Math.cos(radians);
    const y = cy + radius * Math.sin(radians);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  const arcTo = (offsetDeg: number): string =>
    `A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 0 1 ${pointAt(offsetDeg)}`;
  const stops = sweep > 180 ? [sweep / 2, sweep] : [sweep];

  return [`M ${pointAt(0)}`, ...stops.map(arcTo)].join(" ");
}
