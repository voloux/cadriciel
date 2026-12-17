export interface PoolConfig {
  readonly min: number;
  readonly max: number;
  readonly acquireTimeoutMs?: number;
  readonly idleTimeoutMs?: number;
  readonly maxLifetimeMs?: number;
  readonly healthProbeIntervalMs?: number;
  readonly leakDetectionThresholdMs?: number;
}
