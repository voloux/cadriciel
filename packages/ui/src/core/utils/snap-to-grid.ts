import type { SnapToGridResult } from "../types/snap-to-grid-result.js";

export function snapToGrid(options: {
  readonly value: number;
  readonly snapToGridPx?: number | undefined;
  readonly snapPoints?: readonly number[] | undefined;
  readonly tolerancePx?: number | undefined;
}): SnapToGridResult {
  const snapPoints = options.snapPoints;
  if (snapPoints !== undefined && snapPoints.length > 0) {
    const tolerancePx = Math.max(0, options.tolerancePx ?? 8);
    let nearestPoint: number | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;

    for (const point of snapPoints) {
      const distance = Math.abs(point - options.value);
      if (distance <= tolerancePx && distance < nearestDistance) {
        nearestDistance = distance;
        nearestPoint = point;
      }
    }

    if (nearestPoint !== null) {
      return { value: nearestPoint, snapped: true, snapTarget: nearestPoint };
    }
  }

  const gridPx = options.snapToGridPx ?? 0;
  if (gridPx > 0) {
    const snappedValue = Math.round(options.value / gridPx) * gridPx;
    return { value: snappedValue, snapped: true, snapTarget: snappedValue };
  }

  return { value: options.value, snapped: false, snapTarget: null };
}
