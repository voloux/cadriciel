import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { AuditLedger } from "../../observability/index.js";
import type { EntityAuthorizationPort } from "../../ports/index.js";
import type { DistributedLockManager } from "../concurrency/distributed_lock_manager.js";

export interface InternalServiceContext<TDeps> {
  readonly deps: TDeps;
  readonly locks: DistributedLockManager;
  readonly authz: EntityAuthorizationPort;
  readonly ambientContext: AmbientContextStore;
  readonly clock: ClockPort;
  readonly ids: IdGeneratorPort;
  readonly audit: AuditLedger;
}
