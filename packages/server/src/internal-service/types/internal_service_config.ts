import type { ModuleDescriptor, ResolveDeps } from "../../di/index.js";
import type { InternalServiceContext } from "./internal_service_context.js";

export interface InternalServiceConfig<
  TDeps extends Readonly<Record<string, ModuleDescriptor>>,
  TMethods,
> {
  readonly name: string;
  readonly inject: TDeps;
  readonly auditMethods?: readonly string[];
  readonly methods: (ctx: InternalServiceContext<ResolveDeps<TDeps>>) => TMethods;
}
