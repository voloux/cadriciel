import type { AnySettingsDefinition, CapabilityRequirementMap } from "../../config/index.js";
import type { AuthVerificationOptions, ControllerDefinition } from "../../controller/index.js";
import type { AdapterRegistry } from "../../database-cache/index.js";
import type { InternalServiceDescriptor } from "../../internal-service/index.js";
import type { RepositoryDescriptor } from "../../persistence/index.js";
import type { SecretStorePort } from "../../ports/index.js";
import type { ServiceDescriptor } from "../../service/index.js";

export interface BootstrapPlatformOptions {
  readonly serviceName: string;
  readonly version?: string;
  readonly environment?: "development" | "staging" | "production" | "test";
  readonly env?: Readonly<Record<string, string | undefined>>;
  readonly cloudConfigDocument?: Readonly<Record<string, unknown>>;
  readonly secretStore?: SecretStorePort;
  readonly requires?: CapabilityRequirementMap;
  readonly adapters: AdapterRegistry;
  readonly settings?: readonly AnySettingsDefinition[];
  readonly repositories?: readonly RepositoryDescriptor[];
  readonly internalServices?: readonly InternalServiceDescriptor[];
  readonly services?: readonly ServiceDescriptor[];
  readonly controllers: readonly ControllerDefinition[];
  readonly authOptions?: AuthVerificationOptions;
  readonly expectedMigrations?: Readonly<Record<string, string>>;
}
