export interface ChartScaleResult {
  readonly domain: readonly [number, number];
  readonly range: readonly [number, number];
  readonly ticks: readonly number[];
  readonly step: number;
  readonly mapValue: (value: number) => number;
  readonly invertCoordinate: (coordinate: number) => number;
}
