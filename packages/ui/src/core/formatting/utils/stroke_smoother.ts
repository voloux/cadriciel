import type { CartesianPoint } from "../../geometry/index.js";

export class StrokeSmoother {
  static smoothBezierStroke(
    points: readonly CartesianPoint[],
    options?: { readonly tension?: number | undefined },
  ): string {
    if (points.length === 0) {
      return "";
    }
    const first = points[0];
    if (first === undefined) {
      return "";
    }
    if (points.length === 1) {
      return `M ${StrokeSmoother.#formatCoord(first.x)} ${StrokeSmoother.#formatCoord(first.y)}`;
    }

    const tension = Math.max(0, Math.min(1, options?.tension ?? 0.25));
    const segments: string[] = [
      `M ${StrokeSmoother.#formatCoord(first.x)} ${StrokeSmoother.#formatCoord(first.y)}`,
    ];

    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[Math.max(0, i - 1)] ?? first;
      const p1 = points[i] ?? first;
      const p2 = points[i + 1] ?? p1;
      const p3 = points[Math.min(points.length - 1, i + 2)] ?? p2;

      const cp1x = p1.x + (p2.x - p0.x) * tension;
      const cp1y = p1.y + (p2.y - p0.y) * tension;
      const cp2x = p2.x - (p3.x - p1.x) * tension;
      const cp2y = p2.y - (p3.y - p1.y) * tension;

      segments.push(
        `C ${StrokeSmoother.#formatCoord(cp1x)} ${StrokeSmoother.#formatCoord(cp1y)}, ${StrokeSmoother.#formatCoord(cp2x)} ${StrokeSmoother.#formatCoord(cp2y)}, ${StrokeSmoother.#formatCoord(p2.x)} ${StrokeSmoother.#formatCoord(p2.y)}`,
      );
    }

    return segments.join(" ");
  }

  static #formatCoord(value: number): string {
    const rounded = Math.round(value * 100) / 100;
    return String(rounded);
  }

  smoothBezierStroke(
    points: readonly CartesianPoint[],
    options?: { readonly tension?: number | undefined },
  ): string {
    return StrokeSmoother.smoothBezierStroke(points, options);
  }
}
