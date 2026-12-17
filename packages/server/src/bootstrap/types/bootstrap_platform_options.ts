import type {
  AnySettingsDefinition,
  CapabilityRequirementMap,
  HotReloadPolicies,
} from "../../config/index.js";
import type { AuthVerificationOptions, ControllerDefinition } from "../../controller/index.js";
import type { AdapterRegistry } from "../../database-cache/index.js";
import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { InternalServiceDescriptor } from "../../internal-service/index.js";
import type { TelemetryPort } from "../../observability/index.js";
import type { RepositoryDescriptor } from "../../persistence/index.js";
import type { EntityAuthorizationPort, SecretStorePort } from "../../ports/index.js";
import type { ServiceDescriptor } from "../../service/index.js";
import type { PlatformConfig } from "./platform_config.js";

export interface BootstrapPlatformOptions {
  readonly serviceName: string;
  readonly version?: string | undefined;
  readonly environment?: "development" | "staging" | "production" | "test" | undefined;
  readonly env?: Readonly<Record<string, string | undefined>> | undefined;
  readonly cloudConfigDocument?: Readonly<Record<string, unknown>> | undefined;
  readonly secretStore?: SecretStorePort | undefined;
  readonly telemetry?: TelemetryPort | undefined;
  readonly corsAllowlist?: readonly string[] | undefined;
  readonly authz?: EntityAuthorizationPort | undefined;
  readonly clock?: ClockPort | undefined;
  readonly ids?: IdGeneratorPort | undefined;
  readonly ambientContext?: AmbientContextStore | undefined;
  readonly initialPolicies?: Partial<HotReloadPolicies> | undefined;
  readonly resilience?: PlatformConfig["resilience"] | undefined;
  readonly outboxRelay?: PlatformConfig["outboxRelay"] | undefined;
  readonly preflight?: PlatformConfig["preflight"] | undefined;
  readonly shutdown?: PlatformConfig["shutdown"] | undefined;
  readonly requires?: CapabilityRequirementMap | undefined;
  readonly adapters: AdapterRegistry;
  readonly settings?: readonly AnySettingsDefinition[] | undefined;
  readonly repositories?: readonly RepositoryDescriptor[] | undefined;
  readonly internalServices?: readonly InternalServiceDescriptor[] | undefined;
  readonly services?: readonly ServiceDescriptor[] | undefined;
  readonly controllers: readonly ControllerDefinition[];
  readonly authOptions?: AuthVerificationOptions | undefined;
  readonly expectedMigrations?: Readonly<Record<string, string>> | undefined;
}
