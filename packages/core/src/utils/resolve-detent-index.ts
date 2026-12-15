import { projectSnapVelocity } from "./project-snap-velocity.js";

export function resolveDetentIndex(options: {
  readonly detents: readonly number[];
  readonly position: number;
  readonly velocity?: number | undefined;
  readonly decelerationRate?: number | undefined;
}): number {
  if (options.detents.length === 0) {
    return -1;
  }
  const projected = projectSnapVelocity({
    position: options.position,
    velocity: options.velocity ?? 0,
    decelerationRate: options.decelerationRate,
  });

  let bestIndex = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < options.detents.length; i += 1) {
    const detent = options.detents[i];
    if (detent === undefined) {
      continue;
    }
    const distance = Math.abs(detent - projected);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = i;
    }
  }
  return bestIndex;
}
