import type { ModuleDescriptor } from "../../di/index.js";
import type { CapabilityName } from "../../ports/index.js";
import type { RepositoryRuntimeDeps } from "./repository_runtime_deps.js";

export interface RepositoryDescriptor<TMethods = unknown> extends ModuleDescriptor<TMethods> {
  readonly collection: string;
  readonly tenantScoped: boolean;
  readonly requiredCapabilities: readonly CapabilityName[];
  readonly createInstance: (deps: RepositoryRuntimeDeps) => TMethods;
}
