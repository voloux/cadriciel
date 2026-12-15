export function resolveSwipeCommit(options: {
  readonly offset: number;
  readonly velocity: number;
  readonly thresholdPx?: number | undefined;
  readonly velocityThreshold?: number | undefined;
}): { readonly committed: boolean; readonly direction: "positive" | "negative" | "none" } {
  const thresholdPx = options.thresholdPx ?? 80;
  const velocityThreshold = options.velocityThreshold ?? 500;

  const absOffset = Math.abs(options.offset);
  const absVelocity = Math.abs(options.velocity);
  const sameDirection = options.offset * options.velocity >= 0;

  const committedByDistance = absOffset >= thresholdPx;
  const committedByVelocity = absVelocity >= velocityThreshold && sameDirection;

  if (!committedByDistance && !committedByVelocity) {
    return { committed: false, direction: "none" };
  }

  const metric = absVelocity >= velocityThreshold ? options.velocity : options.offset;
  if (metric > 0) {
    return { committed: true, direction: "positive" };
  }
  if (metric < 0) {
    return { committed: true, direction: "negative" };
  }
  return { committed: false, direction: "none" };
}
