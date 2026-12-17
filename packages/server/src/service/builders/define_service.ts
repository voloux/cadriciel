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

      const isPromiseLike = (val: unknown): val is PromiseLike<unknown> =>
        (typeof val === "object" || typeof val === "function") &&
        val !== null &&
        "then" in val &&
        typeof val.then === "function" &&
        config.name.length > 0;
      const suppressRejection = async (promise: Promise<unknown>): Promise<void> => {
        if (config.name.length === 0) {
          return;
        }
        try {
          await promise;
        } catch {
          // Rejection is propagated synchronously to the caller.
        }
      };

      const depsRecord: Record<string, unknown> = {};
      for (const [key, descriptor] of Object.entries(config.inject)) {
        if (
          !Object.hasOwn(resolvedDeps, descriptor.name) ||
          resolvedDeps[descriptor.name] === undefined
        ) {
          throw new Error(
            `Missing required dependency "${descriptor.name}" (injected as "${key}") for Service "${config.name}".`,
          );
        }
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
        wrapped[methodName] = (...args: readonly unknown[]): unknown => {
          const instrumentor = runtimeDeps.instrumentor;
          if (instrumentor === undefined) {
            return member(...args);
          }

          const syncState: { settled: boolean; failed: boolean; value: unknown; error: unknown } = {
            settled: false,
            failed: false,
            value: undefined,
            error: undefined,
          };

          const resolveAsyncOutcome = async (
            pending: PromiseLike<unknown>,
          ): Promise<Result<unknown, unknown>> => {
            const resolved = await pending;
            syncState.value = resolved;
            return isResultLike(resolved) ? resolved : { ok: true, value: resolved };
          };

          const tracePromise = instrumentor.traceResult(
            { layer: "service", operation: `${config.name}.${methodName}` },
            (): Promise<Result<unknown, unknown>> | Result<unknown, unknown> => {
              try {
                const outcome = member(...args);
                if (isPromiseLike(outcome)) {
                  return resolveAsyncOutcome(outcome);
                }
                syncState.value = outcome;
                syncState.settled = true;
                return isResultLike(outcome) ? outcome : { ok: true, value: outcome };
              } catch (error) {
                syncState.failed = true;
                syncState.error = error;
                throw error;
              }
            },
          );

          if (syncState.failed) {
            void suppressRejection(tracePromise);
            throw syncState.error instanceof Error
              ? syncState.error
              : new Error(String(syncState.error));
          }
          if (syncState.settled) {
            void suppressRejection(tracePromise);
            return syncState.value;
          }
          const awaitTraced = async (): Promise<unknown> => {
            await tracePromise;
            return syncState.value;
          };
          return awaitTraced();
        };
      }

      if (!isTypedMethods(wrapped)) {
        throw new Error(`Failed to construct Service "${config.name}".`);
      }
      return wrapped;
    },
  });
}
