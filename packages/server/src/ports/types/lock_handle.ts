import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export interface LockHandle {
  readonly resourceKey: string;
  readonly ownerId: string;
  readonly fencingToken: number;
  readonly expiresAtMonotonicMs: number;
  readonly renew: (ttlMs?: number) => Promise<Result<boolean, PlatformFault>>;
  readonly release: () => Promise<Result<void, PlatformFault>>;
}
