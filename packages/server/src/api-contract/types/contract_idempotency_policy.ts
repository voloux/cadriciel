export interface ContractIdempotencyPolicy {
  readonly required: boolean;
  readonly ttlMs?: number;
  readonly waitForInFlightMs?: number;
}
