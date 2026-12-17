export interface SnapToGridOptions {
  readonly value: number;
  readonly snapToGridPx?: number | undefined;
  readonly snapPoints?: readonly number[] | undefined;
  readonly tolerancePx?: number | undefined;
}
