export interface QueryGuardrailsConfig {
  readonly maxPageSize?: number;
  readonly defaultPageSize?: number;
  readonly maxFilterPredicates?: number;
  readonly maxInClauseSize?: number;
  readonly forbiddenOperators?: ReadonlyArray<
    "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "in" | "contains"
  >;
  readonly allowedOrderByFields?: readonly string[];
  readonly maxTimeoutMs?: number;
}
