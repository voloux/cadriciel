import type { SparklinePoint } from "./sparkline_point.js";

export interface SparklineGeometry {
  readonly linePath: string;
  readonly areaPath: string;
  readonly points: readonly SparklinePoint[];
}
