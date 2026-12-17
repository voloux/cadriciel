import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AdapterCapabilities } from "../types/adapter_capabilities.js";
import type { LockHandle } from "../types/lock_handle.js";

export interface LockPort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities;
  readonly ping?: (signal?: AbortSignal) => Promise<Result<void, PlatformFault>>;
  readonly acquire: (
    resourceKey: string,
    options: {
      readonly ownerId: string;
      readonly ttlMs: number;
      readonly signal?: AbortSignal | undefined;
    },
  ) => Promise<Result<LockHandle | null, PlatformFault>>;
  readonly getCurrentFencingToken: (
    resourceKey: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ) => Promise<Result<number, PlatformFault>>;
  readonly dispose?: () => Promise<void> | void;
}
