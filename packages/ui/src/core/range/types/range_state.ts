import type { RangeValues } from "./range_values.js";

export interface RangeState {
  readonly values: RangeValues;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly minGap: number;
  readonly allowCrossover: boolean;
}
