import { AsyncLocalStorage } from "node:async_hooks";
import { performance } from "node:perf_hooks";

import { authorizationFault, err, ok } from "../../result-pipeline/index.js";

import type { ClockPort } from "../../domain/index.js";
import type { TransactionHandle } from "../../ports/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { AmbientContextStoreOptions } from "../types/ambient_context_store_options.js";
import type { ExecutionContextFrame } from "../types/execution_context_frame.js";

export class AmbientContextStore {
  static readonly #DEFAULT_MAX_RECENT_WRITES = 1000;

  readonly #storage = new AsyncLocalStorage<ExecutionContextFrame>();
  readonly #maxRecentWritesEntries: number;
  readonly #strictContextRequiredOnWith: boolean;
  readonly #clock: ClockPort | undefined;

  constructor(options?: AmbientContextStoreOptions) {
    const maxEntries =
      options?.maxRecentWritesEntries ?? AmbientContextStore.#DEFAULT_MAX_RECENT_WRITES;
    if (!Number.isFinite(maxEntries) || maxEntries < 1) {
      throw new RangeError("maxRecentWritesEntries must be a finite positive number.");
    }
    this.#maxRecentWritesEntries = Math.floor(maxEntries);
    this.#strictContextRequiredOnWith = options?.strictContextRequiredOnWith ?? false;
    this.#clock = options?.clock;
  }

  run<TResult>(frame: ExecutionContextFrame, fn: () => TResult): TResult {
    const cloned: ExecutionContextFrame = {
      ...frame,
      requestScopeKey: frame.requestScopeKey ?? {},
    };
    return this.#storage.run(Object.freeze(cloned), fn);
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
    if (
      current === undefined ||
      current.tenantId === null ||
      current.tenantId.trim().length === 0
    ) {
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

  isAborted(): boolean {
    return this.#storage.getStore()?.deadlineSignal.aborted ?? false;
  }

  getRemainingDeadlineMs(nowMonotonicMs?: number): number | null {
    const current = this.#storage.getStore();
    if (current === undefined) {
      return null;
    }
    const now = nowMonotonicMs ?? this.#nowMonotonicMs();
    return Math.max(0, current.deadlineAtMonotonicMs - now);
  }

  snapshot(): ExecutionContextFrame | undefined {
    const current = this.#storage.getStore();
    if (current === undefined) {
      return undefined;
    }
    const snap: ExecutionContextFrame = {
      ...current,
      ...(current.baggage === undefined ? {} : { baggage: new Map(current.baggage) }),
      recentWrites: new Map(current.recentWrites),
      fencingTokens: new Map(current.fencingTokens),
    };
    return Object.freeze(snap);
  }

  withTransaction<TResult>(transaction: TransactionHandle | null, fn: () => TResult): TResult {
    const current = this.#getCurrentForWith();
    if (current === undefined) {
      return fn();
    }
    const nextFrame: ExecutionContextFrame = { ...current, activeTransaction: transaction };
    return this.#storage.run(Object.freeze(nextFrame), fn);
  }

  withSpan<TResult>(spanId: string, fn: () => TResult): TResult {
    const current = this.#getCurrentForWith();
    if (current === undefined) {
      return fn();
    }
    const nextFrame: ExecutionContextFrame = { ...current, parentSpanId: current.spanId, spanId };
    return this.#storage.run(Object.freeze(nextFrame), fn);
  }

  withFencingToken<TResult>(resourceKey: string, fencingToken: number, fn: () => TResult): TResult {
    const current = this.#getCurrentForWith();
    if (current === undefined) {
      return fn();
    }
    const nextTokens = new Map(current.fencingTokens);
    nextTokens.set(resourceKey, fencingToken);
    const nextFrame: ExecutionContextFrame = { ...current, fencingTokens: nextTokens };
    return this.#storage.run(Object.freeze(nextFrame), fn);
  }

  withDeadline<TResult>(timeoutMs: number, fn: () => TResult, nowMonotonicMs?: number): TResult {
    if (!Number.isFinite(timeoutMs) || timeoutMs < 0) {
      throw new RangeError("timeoutMs must be a finite non-negative number.");
    }
    const current = this.#getCurrentForWith();
    if (current === undefined) {
      return fn();
    }

    const now = nowMonotonicMs ?? this.#nowMonotonicMs();
    const nextDeadlineAtMonotonicMs = Math.min(current.deadlineAtMonotonicMs, now + timeoutMs);
    const effectiveTimeoutMs = Math.max(0, nextDeadlineAtMonotonicMs - now);

    const controller = new AbortController();
    const parentSignal = current.deadlineSignal;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cleanedUp = false;

    function cleanup(): void {
      if (cleanedUp) {
        return;
      }
      cleanedUp = true;
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      parentSignal.removeEventListener("abort", onParentAbort);
    }

    function onParentAbort(): void {
      controller.abort(parentSignal.reason);
      cleanup();
    }

    if (parentSignal.aborted) {
      controller.abort(parentSignal.reason);
    } else if (effectiveTimeoutMs <= 0) {
      controller.abort(new DOMException("Execution context deadline exceeded.", "TimeoutError"));
    } else {
      parentSignal.addEventListener("abort", onParentAbort, { once: true });
      timer = setTimeout(() => {
        controller.abort(new DOMException("Execution context deadline exceeded.", "TimeoutError"));
        cleanup();
      }, effectiveTimeoutMs);
    }

    const nextFrame: ExecutionContextFrame = {
      ...current,
      deadlineSignal: controller.signal,
      deadlineAtMonotonicMs: nextDeadlineAtMonotonicMs,
    };

    let isPromiseResult = false;
    try {
      const result = this.#storage.run(Object.freeze(nextFrame), fn);
      if (AmbientContextStore.#isPromiseLike(result)) {
        isPromiseResult = true;
        void (async (): Promise<void> => {
          try {
            await result;
          } catch {
            cleanup();
          } finally {
            cleanup();
          }
        })();
      }
      return result;
    } finally {
      if (!isPromiseResult) {
        cleanup();
      }
    }
  }

  getFencingToken(resourceKey: string): number | undefined {
    return this.#storage.getStore()?.fencingTokens.get(resourceKey);
  }

  recordWrite(scopeKey: string, monotonicTimestampMs: number): void {
    const current = this.#storage.getStore();
    if (current === undefined || !Number.isFinite(monotonicTimestampMs)) {
      return;
    }
    const existing = current.recentWrites.get(scopeKey);
    const nextTimestamp =
      existing === undefined ? monotonicTimestampMs : Math.max(existing, monotonicTimestampMs);
    if (existing !== undefined) {
      current.recentWrites.delete(scopeKey);
    }
    current.recentWrites.set(scopeKey, nextTimestamp);
    while (current.recentWrites.size > this.#maxRecentWritesEntries) {
      const oldestKey = current.recentWrites.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      current.recentWrites.delete(oldestKey);
    }
  }

  getLastWriteMs(scopeKey: string): number | undefined {
    return this.#storage.getStore()?.recentWrites.get(scopeKey);
  }

  #getCurrentForWith(): ExecutionContextFrame | undefined {
    const current = this.#storage.getStore();
    if (current === undefined && this.#strictContextRequiredOnWith) {
      throw new Error("No active Ambient Execution Context is bound to this execution frame.");
    }
    return current;
  }

  #nowMonotonicMs(): number {
    return this.#clock?.monotonicMs() ?? performance.now();
  }

  static #isPromiseLike(value: unknown): value is PromiseLike<unknown> {
    return (
      (typeof value === "object" || typeof value === "function") &&
      value !== null &&
      "then" in value &&
      typeof value.then === "function"
    );
  }
}
