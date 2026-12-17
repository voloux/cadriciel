import type { ModuleDescriptor, ResolveDeps } from "../../di/index.js";
import type { CapabilityName } from "../../ports/index.js";
import type { InternalServiceAuditOptions } from "./internal_service_audit_options.js";
import type { InternalServiceContext } from "./internal_service_context.js";

export interface InternalServiceConfig<
  TDeps extends Readonly<Record<string, ModuleDescriptor>>,
  TMethods,
> {
  readonly name: string;
  readonly inject: TDeps;
  readonly requiredCapabilities?: readonly CapabilityName[] | undefined;
  readonly auditMethods?: ReadonlyArray<keyof NoInfer<TMethods> & string> | undefined;
  readonly auditOptions?: InternalServiceAuditOptions | undefined;
  readonly methods: (ctx: InternalServiceContext<ResolveDeps<TDeps>>) => TMethods;
}
