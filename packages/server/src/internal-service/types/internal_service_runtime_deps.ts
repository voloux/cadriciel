import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { AuditLedger, BoundaryInstrumentor } from "../../observability/index.js";
import type { EntityAuthorizationPort, LockPort } from "../../ports/index.js";

export interface InternalServiceRuntimeDeps {
  readonly lockPort: LockPort;
  readonly authz: EntityAuthorizationPort;
  readonly ambientContext: AmbientContextStore;
  readonly clock: ClockPort;
  readonly ids: IdGeneratorPort;
  readonly audit: AuditLedger;
  readonly instrumentor?: BoundaryInstrumentor | undefined;
}
