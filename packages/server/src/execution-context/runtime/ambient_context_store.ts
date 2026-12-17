import { AsyncLocalStorage } from "node:async_hooks";

import { authorizationFault, err, ok } from "../../result-pipeline/index.js";

import type { TransactionHandle } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { ExecutionContextFrame } from "../types/execution_context_frame.js";

export class AmbientContextStore {
  readonly #storage = new AsyncLocalStorage<ExecutionContextFrame>();

  run<TResult>(frame: ExecutionContextFrame, fn: () => TResult): TResult {
    return this.#storage.run(Object.freeze(frame), fn);
  }

  getCurrent(): ExecutionContextFrame | undefined {
    return this.#storage.getStore();
  }

  requireCurrent(): Result<ExecutionContextFrame, PlatformFault<"MISSING_EXECUTION_CONTEXT">> {
    const current = this.#storage.getStore();
    if (current === undefined) {
      return err(
        authorizationFault(
          "MISSING_EXECUTION_CONTEXT",
          "No active Ambient Execution Context is bound to this execution frame.",
        ),
      );
    }
    return ok(current);
  }

  requireTenantId(): Result<string, PlatformFault<"MISSING_TENANT_CONTEXT">> {
    const current = this.#storage.getStore();
    if (current === undefined || current.tenantId === null || current.tenantId.length === 0) {
      return err(
        authorizationFault(
          "MISSING_TENANT_CONTEXT",
          "Tenant-scoped operation rejected because tenantId is absent from the Ambient Execution Context.",
          current?.correlationId,
        ),
      );
    }
    return ok(current.tenantId);
  }

  withTransaction<TResult>(transaction: TransactionHandle | null, fn: () => TResult): TResult {
    const current = this.#storage.getStore();
    if (current === undefined) {
      return fn();
    }
    const nextFrame: ExecutionContextFrame = { ...current, activeTransaction: transaction };
    return this.#storage.run(Object.freeze(nextFrame), fn);
  }

  withSpan<TResult>(spanId: string, fn: () => TResult): TResult {
    const current = this.#storage.getStore();
    if (current === undefined) {
      return fn();
    }
    const nextFrame: ExecutionContextFrame = { ...current, parentSpanId: current.spanId, spanId };
    return this.#storage.run(Object.freeze(nextFrame), fn);
  }

  withFencingToken<TResult>(resourceKey: string, fencingToken: number, fn: () => TResult): TResult {
    const current = this.#storage.getStore();
    if (current === undefined) {
      return fn();
    }
    const nextTokens = new Map(current.fencingTokens);
    nextTokens.set(resourceKey, fencingToken);
    const nextFrame: ExecutionContextFrame = { ...current, fencingTokens: nextTokens };
    return this.#storage.run(Object.freeze(nextFrame), fn);
  }

  getFencingToken(resourceKey: string): number | undefined {
    return this.#storage.getStore()?.fencingTokens.get(resourceKey);
  }

  recordWrite(scopeKey: string, monotonicTimestampMs: number): void {
    const current = this.#storage.getStore();
    if (current !== undefined) {
      current.recentWrites.set(scopeKey, monotonicTimestampMs);
    }
  }

  getLastWriteMs(scopeKey: string): number | undefined {
    return this.#storage.getStore()?.recentWrites.get(scopeKey);
  }
}
