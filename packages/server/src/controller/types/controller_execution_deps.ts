import type { PqcTokenCodec } from "../../crypto/index.js";
import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type {
  AuditLedger,
  BoundaryInstrumentor,
  TelemetryPort,
} from "../../observability/index.js";
import type { KeyValueCachePort, LockPort } from "../../ports/index.js";
import type { AuthVerificationOptions } from "./auth_verification_options.js";

export interface ControllerExecutionDeps {
  readonly ambientContext: AmbientContextStore;
  readonly clock: ClockPort;
  readonly ids: IdGeneratorPort;
  readonly telemetry: TelemetryPort;
  readonly instrumentor: BoundaryInstrumentor;
  readonly audit: AuditLedger;
  readonly tokenCodec?: PqcTokenCodec;
  readonly cache?: KeyValueCachePort;
  readonly lockPort?: LockPort;
  readonly authOptions?: AuthVerificationOptions;
  readonly corsAllowlist?: readonly string[];
  readonly isOverloaded?: () => boolean;
}
