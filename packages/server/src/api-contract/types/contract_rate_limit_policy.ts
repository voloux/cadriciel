export interface ContractRateLimitPolicy {
  readonly maxRequests: number;
  readonly windowMs: number;
  readonly keyBy: "tenant" | "actor" | "ip" | "composite";
}
