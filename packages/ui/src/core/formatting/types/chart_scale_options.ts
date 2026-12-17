export interface ChartScaleOptions {
  readonly values: readonly number[];
  readonly range: readonly [number, number];
  readonly tickCount?: number | undefined;
  readonly includeZero?: boolean | undefined;
}
