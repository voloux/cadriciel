import type { PlatformFault } from "../../result-pipeline/index.js";

export interface ResiliencePolicy {
  readonly timeoutMs?: number;
  readonly idempotent?: boolean;
  readonly maxRetries?: number;
  readonly baseBackoffMs?: number;
  readonly maxBackoffMs?: number;
  readonly circuitBreakerKey?: string;
  readonly bulkheadKey?: string;
  readonly hedgedReadDelayMs?: number;
  readonly signal?: AbortSignal;
  readonly isRetryable?: (error: PlatformFault) => boolean;
  readonly isCircuitBreakerFailure?: (error: PlatformFault) => boolean;
  readonly onRetry?: (details: {
    readonly attempt: number;
    readonly maxAttempts: number;
    readonly delayMs: number;
    readonly error: PlatformFault;
  }) => void;
  readonly onTimeout?: (details: { readonly attempt: number; readonly timeoutMs: number }) => void;
  readonly onHedge?: (details: { readonly attempt: number; readonly delayMs: number }) => void;
}
