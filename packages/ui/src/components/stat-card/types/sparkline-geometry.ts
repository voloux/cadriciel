interface SparklinePoint {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly value: number;
}

export interface SparklineGeometry {
  readonly linePath: string;
  readonly areaPath: string;
  readonly points: readonly SparklinePoint[];
}
