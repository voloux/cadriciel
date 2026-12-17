import { createToken } from "../../di/index.js";
import { DistributedLockManager } from "../concurrency/distributed_lock_manager.js";

import type { ModuleDescriptor, ResolveDeps } from "../../di/index.js";
import type { Result } from "../../result-pipeline/index.js";
import type { InternalServiceConfig } from "../types/internal_service_config.js";
import type { InternalServiceDescriptor } from "../types/internal_service_descriptor.js";
import type { InternalServiceRuntimeDeps } from "../types/internal_service_runtime_deps.js";

export function defineInternalService<
  TDeps extends Readonly<Record<string, ModuleDescriptor>>,
  TMethods extends Readonly<Record<string, unknown>>,
>(config: InternalServiceConfig<TDeps, TMethods>): InternalServiceDescriptor<TMethods> {
  const token = createToken<TMethods>(`internalService.${config.name}`);
  const dependencies = Object.values(config.inject);
  const auditSet = new Set(config.auditMethods ?? []);

  return Object.freeze({
    name: config.name,
    token,
    lifecycle: "singleton",
    dependencies,
    createInstance: (
      resolvedDeps: Readonly<Record<string, unknown>>,
      runtimeDeps: InternalServiceRuntimeDeps,
    ): TMethods => {
      const isTypedDeps = (_val: unknown): _val is ResolveDeps<TDeps> => config.name.length > 0;
      const isTypedMethods = (_val: unknown): _val is TMethods => config.name.length > 0;
      const isCallable = (val: unknown): val is (...args: readonly unknown[]) => unknown =>
        typeof val === "function" && config.name.length > 0;
      const isResultLike = (val: unknown): val is Result<unknown, unknown> =>
        typeof val === "object" &&
        val !== null &&
        "ok" in val &&
        typeof val.ok === "boolean" &&
        config.name.length > 0;

      const locks = new DistributedLockManager({
        lockPort: runtimeDeps.lockPort,
        ambientContext: runtimeDeps.ambientContext,
        clock: runtimeDeps.clock,
        ids: runtimeDeps.ids,
      });

      const depsRecord: Record<string, unknown> = {};
      for (const [key, descriptor] of Object.entries(config.inject)) {
        depsRecord[key] = resolvedDeps[descriptor.name];
      }
      if (!isTypedDeps(depsRecord)) {
        throw new Error(`Failed to wire dependencies for InternalService "${config.name}".`);
      }

      const rawMethods = config.methods({
        deps: depsRecord,
        locks,
        authz: runtimeDeps.authz,
        clock: runtimeDeps.clock,
        ids: runtimeDeps.ids,
        audit: runtimeDeps.audit,
      });

      const wrapped: Record<string, unknown> = {};
      for (const [methodName, member] of Object.entries(rawMethods)) {
        if (!isCallable(member)) {
          wrapped[methodName] = member;
          continue;
        }
        wrapped[methodName] = async (...args: readonly unknown[]): Promise<unknown> => {
          const execute = async (): Promise<unknown> => {
            const output = await member(...args);
            if (auditSet.has(methodName)) {
              const entityId =
                typeof args[0] === "object" &&
                args[0] !== null &&
                "id" in args[0] &&
                typeof args[0].id === "string"
                  ? args[0].id
                  : methodName;
              await runtimeDeps.audit.record({
                action: `${config.name}.${methodName}`,
                entityType: config.name,
                entityId,
                after: output,
              });
            }
            return output;
          };

          if (runtimeDeps.instrumentor !== undefined) {
            let captured: unknown;
            await runtimeDeps.instrumentor.traceResult(
              { layer: "internal-service", operation: `${config.name}.${methodName}` },
              async () => {
                captured = await execute();
                if (isResultLike(captured)) {
                  return captured;
                }
                return { ok: true, value: captured };
              },
            );
            return captured;
          }
          return execute();
        };
      }

      if (!isTypedMethods(wrapped)) {
        throw new Error(`Failed to construct InternalService "${config.name}".`);
      }
      return wrapped;
    },
  });
}
