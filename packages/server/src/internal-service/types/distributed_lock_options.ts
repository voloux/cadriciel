export interface DistributedLockOptions {
  readonly ttlMs?: number;
  readonly renewIntervalMs?: number;
  readonly acquireTimeoutMs?: number;
  readonly retryDelayMs?: number;
}
