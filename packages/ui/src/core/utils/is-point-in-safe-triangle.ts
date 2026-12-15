import type { CartesianPoint } from "../types/cartesian-point.js";

function crossProduct(a: CartesianPoint, b: CartesianPoint, c: CartesianPoint): number {
  return (a.x - c.x) * (b.y - c.y) - (b.x - c.x) * (a.y - c.y);
}

export function isPointInSafeTriangle(
  point: CartesianPoint,
  vertexA: CartesianPoint,
  vertexB: CartesianPoint,
  vertexC: CartesianPoint,
): boolean {
  const d1 = crossProduct(point, vertexA, vertexB);
  const d2 = crossProduct(point, vertexB, vertexC);
  const d3 = crossProduct(point, vertexC, vertexA);

  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;

  return !(hasNeg && hasPos);
}
