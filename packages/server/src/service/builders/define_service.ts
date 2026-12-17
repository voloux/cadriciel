import { createToken } from "../../di/index.js";
import { TransactionalOutboxService } from "../outbox/transactional_outbox_service.js";
import { ResiliencePipeline } from "../resilience/resilience_pipeline.js";
import { SagaCoordinator } from "../saga/saga_coordinator.js";
import { UnitOfWorkRunner } from "../uow/unit_of_work_runner.js";

import type { ModuleDescriptor, ResolveDeps } from "../../di/index.js";
import type { Result } from "../../result-pipeline/index.js";
import type { ServiceConfig } from "../types/service_config.js";
import type { ServiceDescriptor } from "../types/service_descriptor.js";
import type { ServiceRuntimeDeps } from "../types/service_runtime_deps.js";

export function defineService<
  TDeps extends Readonly<Record<string, ModuleDescriptor>>,
  TMethods extends Readonly<Record<string, unknown>>,
>(config: ServiceConfig<TDeps, TMethods>): ServiceDescriptor<TMethods> {
  const token = createToken<TMethods>(`service.${config.name}`);
  const dependencies = Object.values(config.inject);

  return Object.freeze({
    name: config.name,
    token,
    lifecycle: "singleton",
    dependencies,
    requiredCapabilities: Object.freeze([...(config.requiredCapabilities ?? [])]),
    createInstance: (
      resolvedDeps: Readonly<Record<string, unknown>>,
      runtimeDeps: ServiceRuntimeDeps,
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

      const depsRecord: Record<string, unknown> = {};
      for (const [key, descriptor] of Object.entries(config.inject)) {
        depsRecord[key] = resolvedDeps[descriptor.name];
      }
      if (!isTypedDeps(depsRecord)) {
        throw new Error(`Failed to resolve dependencies for Service "${config.name}".`);
      }

      const tx = new UnitOfWorkRunner({
        transactionPort: runtimeDeps.transactionPort,
        database: runtimeDeps.database,
        ambientContext: runtimeDeps.ambientContext,
      });
      const outbox = new TransactionalOutboxService({
        database: runtimeDeps.database,
        broker: runtimeDeps.broker,
        ambientContext: runtimeDeps.ambientContext,
        clock: runtimeDeps.clock,
        ids: runtimeDeps.ids,
      });
      const saga =
        runtimeDeps.saga ?? new SagaCoordinator({ clock: runtimeDeps.clock, ids: runtimeDeps.ids });
      const resilience =
        runtimeDeps.resilience ??
        new ResiliencePipeline({
          clock: runtimeDeps.clock,
          ambientContext: runtimeDeps.ambientContext,
        });

      const rawMethods = config.methods({
        deps: depsRecord,
        tx,
        events: outbox,
        queues: outbox,
        saga,
        resilience,
        clock: runtimeDeps.clock,
        ids: runtimeDeps.ids,
      });

      const wrapped: Record<string, unknown> = {};
      for (const [methodName, member] of Object.entries(rawMethods)) {
        if (!isCallable(member)) {
          wrapped[methodName] = member;
          continue;
        }
        wrapped[methodName] = async (...args: readonly unknown[]): Promise<unknown> => {
          if (runtimeDeps.instrumentor !== undefined) {
            let captured: unknown;
            await runtimeDeps.instrumentor.traceResult(
              { layer: "service", operation: `${config.name}.${methodName}` },
              async () => {
                captured = await member(...args);
                if (isResultLike(captured)) {
                  return captured;
                }
                return { ok: true, value: captured };
              },
            );
            return captured;
          }
          return member(...args);
        };
      }

      if (!isTypedMethods(wrapped)) {
        throw new Error(`Failed to construct Service "${config.name}".`);
      }
      return wrapped;
    },
  });
}
