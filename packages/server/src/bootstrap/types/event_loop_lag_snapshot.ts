export interface EventLoopLagSnapshot {
  readonly minMs: number;
  readonly maxMs: number;
  readonly meanMs: number;
  readonly p50Ms: number;
  readonly p95Ms: number;
  readonly p99Ms: number;
  readonly thresholdMs: number;
  readonly isOverloaded: boolean;
}
