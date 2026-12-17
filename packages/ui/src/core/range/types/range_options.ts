import type { RangeValues } from "./range_values.js";

export interface RangeOptions {
  readonly min: number;
  readonly max: number;
  readonly step?: number | undefined;
  readonly minGap?: number | undefined;
  readonly allowCrossover?: boolean | undefined;
  readonly initialValues: RangeValues;
}
