import type { QueryRangeOperator } from "./query_range_operator.js";

export type QueryFilter<TRecord extends object> = Partial<{
  readonly [K in keyof TRecord]: TRecord[K] | QueryRangeOperator<TRecord[K]>;
}>;
