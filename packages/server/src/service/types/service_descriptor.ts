import type { ModuleDescriptor } from "../../di/index.js";
import type { CapabilityName } from "../../ports/index.js";
import type { ServiceRuntimeDeps } from "./service_runtime_deps.js";

export interface ServiceDescriptor<TMethods = unknown> extends ModuleDescriptor<TMethods> {
  readonly dependencies: readonly ModuleDescriptor[];
  readonly requiredCapabilities: readonly CapabilityName[];
  readonly createInstance: (
    resolvedDeps: Readonly<Record<string, unknown>>,
    runtimeDeps: ServiceRuntimeDeps,
  ) => TMethods;
}
