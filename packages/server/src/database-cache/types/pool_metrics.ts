export interface PoolMetrics {
  readonly total: number;
  readonly active: number;
  readonly idle: number;
  readonly waitQueueDepth: number;
  readonly totalAcquired: number;
  readonly credentialRotations: number;
}
