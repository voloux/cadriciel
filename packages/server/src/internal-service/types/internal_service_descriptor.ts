import type { ModuleDescriptor } from "../../di/index.js";
import type { CapabilityName } from "../../ports/index.js";
import type { InternalServiceRuntimeDeps } from "./internal_service_runtime_deps.js";

export interface InternalServiceDescriptor<TMethods = unknown> extends ModuleDescriptor<TMethods> {
  readonly layer: "internal-service";
  readonly dependencies: readonly ModuleDescriptor[];
  readonly requiredCapabilities?: readonly CapabilityName[] | undefined;
  readonly createInstance: (
    resolvedDeps: Readonly<Record<string, unknown>>,
    runtimeDeps: InternalServiceRuntimeDeps,
  ) => TMethods;
}
