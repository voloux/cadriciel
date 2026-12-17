import type { PqcTokenCodec } from "../../crypto/index.js";
import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type {
  AuditLedger,
  BoundaryInstrumentor,
  TelemetryPort,
} from "../../observability/index.js";
import type { AuthenticatedActor, KeyValueCachePort, LockPort } from "../../ports/index.js";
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
  readonly corsOptions?: {
    readonly allowMethods?: readonly string[];
    readonly allowHeaders?: readonly string[];
    readonly exposeHeaders?: readonly string[];
    readonly credentials?: boolean;
    readonly maxAgeSeconds?: number;
  };
  readonly securityHeaders?: Readonly<Record<string, string | null>>;
  readonly trustedProxies?: readonly string[];
  readonly failClosedOnRateLimitCacheError?: boolean;
  readonly failClosedOnIdempotencyCacheError?: boolean;
  readonly idempotencyScopeByActor?: boolean;
  readonly idempotencyMaxKeyLength?: number;
  readonly idempotencyLockTtlMs?: number;
  readonly idempotencyInFlightTtlMs?: number;
  readonly idempotencyShouldCacheStatus?: (statusCode: number) => boolean;
  readonly exposeAuthzDetails?: boolean;
  readonly exposeErrorDetails?: boolean;
  readonly problemBaseUri?: string;
  readonly allowedTenantTiers?: readonly string[];
  readonly tenantTierResolver?: (input: {
    readonly actor: AuthenticatedActor | null;
    readonly tenantId: string | null;
    readonly headerTier: string | undefined;
  }) => string;
  readonly enforceDeadlineAbort?: boolean;
  readonly failOnAuditError?: boolean;
  readonly isOverloaded?: () => boolean;
}
