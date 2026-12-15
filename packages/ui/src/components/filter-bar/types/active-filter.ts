import type { FilterOperator } from "./filter-operator.js";

export interface ActiveFilter {
  readonly id: string;
  readonly facetId: string;
  readonly operator: FilterOperator;
  readonly value: string;
  readonly valueTo?: string | undefined;
}
