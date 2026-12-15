export function projectSnapVelocity(options: {
  readonly position: number;
  readonly velocity: number;
  readonly decelerationRate?: number | undefined;
}): number {
  const rate = options.decelerationRate ?? 0.998;
  const clampedRate = Math.max(0.5, Math.min(0.9999, rate));
  const projection = (options.velocity / 1000) * (clampedRate / (1 - clampedRate));
  return options.position + projection;
}
