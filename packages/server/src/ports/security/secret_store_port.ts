import type { PlatformFault, Result } from "../../result-pipeline/index.js";

export interface SecretStorePort {
  readonly name: string;
  readonly ping: (signal?: AbortSignal) => Promise<Result<void, PlatformFault>>;
  readonly getSecret: (path: string) => Promise<Result<string, PlatformFault>>;
  readonly getLease: (
    path: string,
  ) => Promise<Result<{ readonly value: string; readonly expiresAtMs: number }, PlatformFault>>;
  readonly onRotation: (path: string, listener: (newValue: string) => void) => () => void;
  readonly dispose: () => Promise<void>;
}
