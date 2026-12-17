import type { PlatformFault } from "../../result-pipeline/index.js";

export interface DistributedLockOptions {
  readonly ttlMs?: number | undefined;
  readonly renewIntervalMs?: number | undefined;
  readonly acquireTimeoutMs?: number | undefined;
  readonly retryDelayMs?: number | undefined;
  readonly retryBackoffMultiplier?: number | undefined;
  readonly maxRetryDelayMs?: number | undefined;
  readonly jitter?: boolean | undefined;
  readonly random?: (() => number) | undefined;
  readonly signal?: AbortSignal | undefined;
  readonly tenantScoped?: boolean | undefined;
  readonly onLockLost?: ((reason: PlatformFault | Error | string) => void) | undefined;
  readonly onRenewError?: ((error: unknown) => void) | undefined;
  readonly onReleaseError?: ((error: unknown) => void) | undefined;
}
