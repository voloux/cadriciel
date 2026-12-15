export function computeRubberBandOffset(options: {
  readonly overscrollDistance: number;
  readonly dimension: number;
  readonly resistance?: number | undefined;
}): number {
  const resistance = options.resistance ?? 0.55;
  const dimension = Math.max(1, options.dimension);
  const absDistance = Math.abs(options.overscrollDistance);
  const sign = options.overscrollDistance < 0 ? -1 : 1;
  const damped = (absDistance * resistance * dimension) / (dimension + resistance * absDistance);
  return sign * damped;
}
