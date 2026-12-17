import type { ModuleDescriptor, ResolveDeps } from "../../di/index.js";
import type { CapabilityName } from "../../ports/index.js";
import type { ServiceContext } from "./service_context.js";

export interface ServiceConfig<TDeps extends Readonly<Record<string, ModuleDescriptor>>, TMethods> {
  readonly name: string;
  readonly inject: TDeps;
  readonly requiredCapabilities?: readonly CapabilityName[];
  readonly methods: (ctx: ServiceContext<ResolveDeps<TDeps>>) => TMethods;
}
