import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { LockPort } from "../../ports/index.js";
import type { DistributedLockOptions } from "./distributed_lock_options.js";

export interface DistributedLockManagerOptions {
  readonly lockPort: LockPort;
  readonly ambientContext: AmbientContextStore;
  readonly clock: ClockPort;
  readonly ids: IdGeneratorPort;
  readonly defaults?: DistributedLockOptions | undefined;
}
