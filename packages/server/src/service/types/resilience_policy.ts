export interface ResiliencePolicy {
  readonly timeoutMs?: number;
  readonly idempotent?: boolean;
  readonly maxRetries?: number;
  readonly baseBackoffMs?: number;
  readonly maxBackoffMs?: number;
  readonly circuitBreakerKey?: string;
  readonly bulkheadKey?: string;
  readonly hedgedReadDelayMs?: number;
}
