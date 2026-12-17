import { createToken } from "../../di/index.js";
import { SchemaRedactor } from "../../observability/index.js";
import { DistributedLockManager } from "../concurrency/distributed_lock_manager.js";
import { isCallable } from "../guards/is_callable.js";
import { isResultLike } from "../guards/is_result_like.js";

import type { ModuleDescriptor, ResolveDeps } from "../../di/index.js";
import type { InternalServiceConfig } from "../types/internal_service_config.js";
import type { InternalServiceDescriptor } from "../types/internal_service_descriptor.js";
import type { InternalServiceRuntimeDeps } from "../types/internal_service_runtime_deps.js";

export function defineInternalService<
  TDeps extends Readonly<Record<string, ModuleDescriptor>>,
  TMethods extends Readonly<Record<string, unknown>>,
>(config: InternalServiceConfig<TDeps, TMethods>): InternalServiceDescriptor<TMethods> {
  if (config.name.trim().length === 0) {
    throw new Error("InternalService name must be a non-empty string.");
  }

  const token = createToken<TMethods>(`internalService.${config.name}`);
  const dependencies = Object.freeze(Object.values(config.inject));
  const requiredCapabilities = Object.freeze([...(config.requiredCapabilities ?? [])]);
  const auditSet = new Set<string>(config.auditMethods ?? []);
  const auditOnError = config.auditOptions?.auditOnError ?? false;
  const failOnAuditError = config.auditOptions?.failOnAuditError ?? false;
  const redactPayload = config.auditOptions?.redactPayload ?? true;
  const extractEntityId = config.auditOptions?.extractEntityId;

  return Object.freeze({
    name: config.name,
    layer: "internal-service",
    token,
    lifecycle: "singleton",
    dependencies,
    requiredCapabilities,
    createInstance: (
      resolvedDeps: Readonly<Record<string, unknown>>,
      runtimeDeps: InternalServiceRuntimeDeps,
    ): TMethods => {
      const injectEntries = Object.entries(config.inject);
      const hasAllDeps = (val: Readonly<Record<string, unknown>>): val is ResolveDeps<TDeps> => {
        for (const [key] of injectEntries) {
          if (!Object.hasOwn(val, key)) {
            return false;
          }
        }
        return true;
      };

      const locks = new DistributedLockManager({
        lockPort: runtimeDeps.lockPort,
        ambientContext: runtimeDeps.ambientContext,
        clock: runtimeDeps.clock,
        ids: runtimeDeps.ids,
      });

      const depsRecord: Record<string, unknown> = {};
      for (const [key, descriptor] of injectEntries) {
        if (
          !Object.hasOwn(resolvedDeps, descriptor.name) ||
          resolvedDeps[descriptor.name] === undefined
        ) {
          throw new Error(
            `Missing resolved dependency "${descriptor.name}" (injected as "${key}") for InternalService "${config.name}".`,
          );
        }
        depsRecord[key] = resolvedDeps[descriptor.name];
      }
      if (!hasAllDeps(depsRecord)) {
        throw new Error(`Failed to wire dependencies for InternalService "${config.name}".`);
      }

      const rawMethods = config.methods({
        deps: depsRecord,
        locks,
        authz: runtimeDeps.authz,
        ambientContext: runtimeDeps.ambientContext,
        clock: runtimeDeps.clock,
        ids: runtimeDeps.ids,
        audit: runtimeDeps.audit,
      });

      const rawEntries = Object.entries(rawMethods);
      const hasAllMethods = (val: Readonly<Record<string, unknown>>): val is TMethods => {
        for (const [key] of rawEntries) {
          if (!Object.hasOwn(val, key)) {
            return false;
          }
        }
        return true;
      };

      const wrapped: Record<string, unknown> = {};
      for (const [methodName, member] of rawEntries) {
        if (!isCallable(member)) {
          wrapped[methodName] = member;
          continue;
        }
        wrapped[methodName] = async (...args: readonly unknown[]): Promise<unknown> => {
          const execute = async (): Promise<unknown> => {
            const output = await member(...args);
            if (auditSet.has(methodName)) {
              const isErrorResult = isResultLike(output) && !output.ok;
              if (!isErrorResult || auditOnError) {
                let entityId = methodName;
                if (extractEntityId !== undefined) {
                  const extracted = extractEntityId(methodName, args, output);
                  entityId = extracted.length > 0 ? extracted : methodName;
                } else {
                  const candidates: readonly unknown[] = [
                    args[0],
                    isResultLike(output) && output.ok ? output.value : undefined,
                    output,
                  ];
                  for (const candidate of candidates) {
                    if (
                      typeof candidate === "object" &&
                      candidate !== null &&
                      "id" in candidate &&
                      typeof candidate.id === "string" &&
                      candidate.id.length > 0
                    ) {
                      entityId = candidate.id;
                      break;
                    }
                  }
                }

                const afterPayload = redactPayload ? SchemaRedactor.redactBySchema(output) : output;

                if (failOnAuditError) {
                  const auditResult = await runtimeDeps.audit.record({
                    action: `${config.name}.${methodName}`,
                    entityType: config.name,
                    entityId,
                    after: afterPayload,
                  });
                  if (!auditResult.ok) {
                    if (isResultLike(output)) {
                      return auditResult;
                    }
                    throw new Error(
                      `Audit recording failed for "${config.name}.${methodName}": ${auditResult.error.message}`,
                    );
                  }
                } else {
                  try {
                    await runtimeDeps.audit.record({
                      action: `${config.name}.${methodName}`,
                      entityType: config.name,
                      entityId,
                      after: afterPayload,
                    });
                  } catch {
                    // Non-failing audit mode must not disrupt business execution.
                  }
                }
              }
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

      if (!hasAllMethods(wrapped)) {
        throw new Error(`Failed to construct InternalService "${config.name}".`);
      }
      return wrapped;
    },
  });
}
