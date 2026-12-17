import type { AnySettingsDefinition, CapabilityRequirementMap } from "../../config/index.js";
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
  readonly secrets?: SecretStorePort;
  readonly authz?: EntityAuthorizationPort;
  readonly clock?: ClockPort;
  readonly ids?: IdGeneratorPort;
  readonly ambientContext?: AmbientContextStore;
  readonly authOptions?: AuthVerificationOptions;
  readonly corsAllowlist?: readonly string[];
  readonly expectedMigrations?: Readonly<Record<string, string>>;
  readonly requires?: CapabilityRequirementMap;
  readonly settings?: readonly AnySettingsDefinition[];
  readonly configValues?: Readonly<Record<string, unknown>>;
  readonly repositories?: readonly RepositoryDescriptor[];
  readonly internalServices?: readonly InternalServiceDescriptor[];
  readonly services?: readonly ServiceDescriptor[];
  readonly controllers: readonly ControllerDefinition[];
  readonly resilience?: {
    readonly eventLoopLagSheddingMs?: number;
    readonly gracefulShutdownTimeoutMs?: number;
    readonly maxReplicaLagMs?: number;
  };
  readonly outboxRelay?: {
    readonly pollIntervalMs?: number;
    readonly batchSize?: number;
    readonly autoStart?: boolean;
  };
}
