import type {
  AnySettingsDefinition,
  CapabilityRequirementMap,
  HotReloadPolicies,
} from "../../config/index.js";
import type { AuthVerificationOptions, ControllerDefinition } from "../../controller/index.js";
import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { InternalServiceDescriptor } from "../../internal-service/index.js";
import type { TelemetryPort } from "../../observability/index.js";
import type { RepositoryDescriptor } from "../../persistence/index.js";
import type {
  BrokerPort,
  CryptoProviderPort,
  EntityAuthorizationPort,
  KeyValueCachePort,
  LockPort,
  RelationalStorePort,
  SecretStorePort,
  TransactionPort,
  TransportPort,
} from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { ServiceDescriptor } from "../../service/index.js";

export interface PlatformConfig {
  readonly service: {
    readonly name: string;
    readonly version: string;
    readonly environment: "development" | "staging" | "production" | "test";
  };
  readonly transport: TransportPort;
  readonly database: RelationalStorePort & TransactionPort;
  readonly cache: KeyValueCachePort & LockPort;
  readonly broker: BrokerPort;
  readonly crypto: CryptoProviderPort;
  readonly telemetry: TelemetryPort;
  readonly secrets?: SecretStorePort | undefined;
  readonly authz?: EntityAuthorizationPort | undefined;
  readonly clock?: ClockPort | undefined;
  readonly ids?: IdGeneratorPort | undefined;
  readonly ambientContext?: AmbientContextStore | undefined;
  readonly authOptions?: AuthVerificationOptions | undefined;
  readonly corsAllowlist?: readonly string[] | undefined;
  readonly expectedMigrations?: Readonly<Record<string, string>> | undefined;
  readonly requires?: CapabilityRequirementMap | undefined;
  readonly settings?: readonly AnySettingsDefinition[] | undefined;
  readonly configValues?: Readonly<Record<string, unknown>> | undefined;
  readonly initialPolicies?: Partial<HotReloadPolicies> | undefined;
  readonly repositories?: readonly RepositoryDescriptor[] | undefined;
  readonly internalServices?: readonly InternalServiceDescriptor[] | undefined;
  readonly services?: readonly ServiceDescriptor[] | undefined;
  readonly controllers: readonly ControllerDefinition[];
  readonly resilience?:
    | {
        readonly eventLoopLagSheddingMs?: number | undefined;
        readonly eventLoopLagResolutionMs?: number | undefined;
        readonly eventLoopLagResetIntervalMs?: number | undefined;
        readonly gracefulShutdownTimeoutMs?: number | undefined;
        readonly maxReplicaLagMs?: number | undefined;
      }
    | undefined;
  readonly outboxRelay?:
    | {
        readonly pollIntervalMs?: number | undefined;
        readonly batchSize?: number | undefined;
        readonly autoStart?: boolean | undefined;
      }
    | undefined;
  readonly preflight?:
    | {
        readonly mode?: "fail-fast" | "collect-all" | undefined;
        readonly stepTimeoutMs?: number | undefined;
        readonly customChecks?:
          | ReadonlyArray<{
              readonly name: string;
              readonly run: (signal?: AbortSignal) => Promise<Result<void, PlatformFault>>;
            }>
          | undefined;
      }
    | undefined;
  readonly shutdown?:
    | {
        readonly graceMs?: number | undefined;
        readonly hooks?:
          | ReadonlyArray<{
              readonly name: string;
              readonly run: (remainingMs: number) => Promise<void> | void;
            }>
          | undefined;
        readonly onStageError?: ((stage: string, error: unknown) => void) | undefined;
        readonly onForceExit?: ((signal: NodeJS.Signals) => void) | undefined;
      }
    | undefined;
}
