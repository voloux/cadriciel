import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AdapterCapabilities } from "../types/adapter_capabilities.js";

export interface KeyValueCachePort {
  readonly name: string;
  readonly capabilities: AdapterCapabilities;
  readonly ping: (signal?: AbortSignal) => Promise<Result<void, PlatformFault>>;
  readonly get: <TValue = unknown>(
    key: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ) => Promise<Result<TValue | null, PlatformFault>>;
  readonly set: (
    key: string,
    value: unknown,
    options?: {
      readonly ttlMs?: number;
      readonly tags?: readonly string[];
      readonly signal?: AbortSignal | undefined;
    },
  ) => Promise<Result<void, PlatformFault>>;
  readonly delete: (
    key: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ) => Promise<Result<boolean, PlatformFault>>;
  readonly deleteByTag: (
    tag: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ) => Promise<Result<number, PlatformFault>>;
  readonly deleteByPattern: (
    pattern: string,
    options?: { readonly signal?: AbortSignal | undefined },
  ) => Promise<Result<number, PlatformFault>>;
  readonly increment: (
    key: string,
    options?: {
      readonly delta?: number;
      readonly windowMs?: number;
      readonly signal?: AbortSignal | undefined;
    },
  ) => Promise<Result<number, PlatformFault>>;
  readonly dispose: () => Promise<void>;
}
