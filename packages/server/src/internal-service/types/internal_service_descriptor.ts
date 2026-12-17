import type { ModuleDescriptor } from "../../di/index.js";
import type { InternalServiceRuntimeDeps } from "./internal_service_runtime_deps.js";

export interface InternalServiceDescriptor<TMethods = unknown> extends ModuleDescriptor<TMethods> {
  readonly dependencies: readonly ModuleDescriptor[];
  readonly createInstance: (
    resolvedDeps: Readonly<Record<string, unknown>>,
    runtimeDeps: InternalServiceRuntimeDeps,
  ) => TMethods;
}
