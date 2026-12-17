import type { ConsistencyTier } from "./consistency_tier.js";
import type { QueryFilter } from "./query_filter.js";

export interface QueryOptions<TRecord extends object> {
  readonly where?: QueryFilter<TRecord>;
  readonly consistency?: ConsistencyTier;
  readonly cursor?: string;
  readonly limit?: number;
  readonly orderBy?: { readonly field: keyof TRecord & string; readonly direction: "asc" | "desc" };
  readonly includeDeleted?: boolean;
  readonly allowFullScan?: boolean;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
}
