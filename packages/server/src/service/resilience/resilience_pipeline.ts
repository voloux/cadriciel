import { err, transientFault } from "../../result-pipeline/index.js";
import { BulkheadLimiter } from "./bulkhead_limiter.js";
import { CircuitBreaker } from "./circuit_breaker.js";

import type { ClockPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { ResiliencePolicy } from "../types/resilience_policy.js";

export class ResiliencePipeline {
  readonly #clock: ClockPort;
  readonly #ambientContext: AmbientContextStore;
  readonly #maxDynamicEntries: number;
  readonly #breakers = new Map<string, CircuitBreaker>();
  readonly #configuredBreakers = new Set<string>();
  readonly #bulkheads = new Map<string, BulkheadLimiter>();
  readonly #configuredBulkheads = new Set<string>();

  constructor(options: {
    readonly clock: ClockPort;
    readonly ambientContext: AmbientContextStore;
    readonly maxDynamicEntries?: number;
  }) {
    this.#clock = options.clock;
    this.#ambientContext = options.ambientContext;
    const rawMax = options.maxDynamicEntries ?? 1000;
    this.#maxDynamicEntries = Number.isFinite(rawMax) && rawMax >= 1 ? Math.floor(rawMax) : 1000;
  }

  configureCircuitBreaker(
    key: string,
    options: {
      readonly failureThreshold?: number;
      readonly windowMs?: number;
      readonly openDurationMs?: number;
      readonly mode?: "rollingWindow" | "consecutive";
      readonly halfOpenMaxProbes?: number;
      readonly halfOpenSuccessThreshold?: number;
      readonly onStateChange?: (event: {
        readonly from: "closed" | "open" | "halfOpen";
        readonly to: "closed" | "open" | "halfOpen";
        readonly monotonicMs: number;
      }) => void;
    },
  ): void {
    this.#breakers.delete(key);
    this.#breakers.set(key, new CircuitBreaker({ clock: this.#clock, ...options }));
    this.#configuredBreakers.add(key);
  }

  configureBulkhead(
    key: string,
    options: {
      readonly maxConcurrentGlobal?: number;
      readonly maxConcurrentPerTenant?: number;
      readonly maxQueueSize?: number;
      readonly queueTimeoutMs?: number;
    },
  ): void {
    this.#bulkheads.delete(key);
    this.#bulkheads.set(key, new BulkheadLimiter(options));
    this.#configuredBulkheads.add(key);
  }

  async execute<TValue>(
    policy: ResiliencePolicy,
    fn: (signal: AbortSignal) => Promise<Result<TValue, PlatformFault>>,
  ): Promise<Result<TValue, PlatformFault>> {
    const cbKey = policy.circuitBreakerKey;
    const breaker = cbKey === undefined ? undefined : this.#getOrCreateBreaker(cbKey);
    const bhKey = policy.bulkheadKey;
    const bulkhead = bhKey === undefined ? undefined : this.#getOrCreateBulkhead(bhKey);
    const tenantId = this.#ambientContext.getCurrent()?.tenantId ?? null;

    const maxAttempts =
      policy.idempotent === true ? 1 + Math.max(0, Math.floor(policy.maxRetries ?? 0)) : 1;
    const baseBackoffMs = Math.max(1, policy.baseBackoffMs ?? 25);
    const maxBackoffMs = Math.max(baseBackoffMs, policy.maxBackoffMs ?? 1000);
    const hedgedDelayMs =
      policy.idempotent === true &&
      policy.hedgedReadDelayMs !== undefined &&
      Number.isFinite(policy.hedgedReadDelayMs) &&
      policy.hedgedReadDelayMs >= 0
        ? policy.hedgedReadDelayMs
        : undefined;
    const isRetryable = policy.isRetryable ?? ((fault: PlatformFault): boolean => fault.retryable);
    const isCircuitBreakerFailure =
      policy.isCircuitBreakerFailure ??
      ((fault: PlatformFault): boolean => fault.faultClass === "TransientInfrastructureFault");

    return this.#attemptLoop({
      fn,
      policy,
      breaker,
      cbKey,
      bulkhead,
      bhKey,
      tenantId,
      hedgedDelayMs,
      maxAttempts,
      attempt: 1,
      baseBackoffMs,
      maxBackoffMs,
      isRetryable,
      isCircuitBreakerFailure,
    });
  }

  async #attemptLoop<TValue>(ctx: {
    readonly fn: (signal: AbortSignal) => Promise<Result<TValue, PlatformFault>>;
    readonly policy: ResiliencePolicy;
    readonly breaker: CircuitBreaker | undefined;
    readonly cbKey: string | undefined;
    readonly bulkhead: BulkheadLimiter | undefined;
    readonly bhKey: string | undefined;
    readonly tenantId: string | null;
    readonly hedgedDelayMs: number | undefined;
    readonly maxAttempts: number;
    readonly attempt: number;
    readonly baseBackoffMs: number;
    readonly maxBackoffMs: number;
    readonly isRetryable: (error: PlatformFault) => boolean;
    readonly isCircuitBreakerFailure: (error: PlatformFault) => boolean;
  }): Promise<Result<TValue, PlatformFault>> {
    const preAbort = this.#checkAborted(ctx.policy.signal);
    if (preAbort !== null) {
      return preAbort;
    }

    if (ctx.breaker !== undefined && ctx.cbKey !== undefined && !ctx.breaker.canExecute()) {
      return err(
        transientFault("CIRCUIT_BREAKER_OPEN", `Circuit breaker "${ctx.cbKey}" is open.`, 1000),
      );
    }

    let bulkheadHandle: { readonly release: () => void } | null = null;
    if (ctx.bulkhead !== undefined && ctx.bhKey !== undefined) {
      const acquireSignal = this.#createCombinedSignal(ctx.policy.signal);
      try {
        bulkheadHandle = await ctx.bulkhead.acquire({
          tenantId: ctx.tenantId,
          ...(acquireSignal.signal === undefined ? {} : { signal: acquireSignal.signal }),
        });
      } finally {
        acquireSignal.dispose();
      }
      if (bulkheadHandle === null) {
        ctx.breaker?.releaseHalfOpenProbe();
        const aborted = this.#checkAborted(ctx.policy.signal);
        if (aborted !== null) {
          return aborted;
        }
        return err(
          transientFault(
            "BULKHEAD_SATURATED",
            `Concurrency bulkhead "${ctx.bhKey}" is saturated.`,
            250,
          ),
        );
      }
    }

    let result: Result<TValue, PlatformFault>;
    try {
      result = await this.#runWithTimeoutAndHedge(
        ctx.fn,
        ctx.policy,
        ctx.attempt,
        ctx.hedgedDelayMs,
      );
      if (result.ok) {
        ctx.breaker?.recordSuccess();
        return result;
      }
      if (ctx.isCircuitBreakerFailure(result.error)) {
        ctx.breaker?.recordFailure();
      } else {
        ctx.breaker?.releaseHalfOpenProbe();
      }
    } catch (error) {
      ctx.breaker?.recordFailure();
      throw error;
    } finally {
      bulkheadHandle?.release();
    }

    if (
      !ctx.isRetryable(result.error) ||
      ctx.attempt >= ctx.maxAttempts ||
      this.#checkAborted(ctx.policy.signal) !== null
    ) {
      return result;
    }

    const ceiling = Math.min(ctx.maxBackoffMs, ctx.baseBackoffMs * 2 ** (ctx.attempt - 1));
    const jittered = Math.max(1, Math.floor(Math.random() * ceiling));
    ResiliencePipeline.#safeHook(() => {
      ctx.policy.onRetry?.({
        attempt: ctx.attempt,
        maxAttempts: ctx.maxAttempts,
        delayMs: jittered,
        error: result.error,
      });
    });

    const sleepAborted = await this.#sleepCancellable(jittered, ctx.policy.signal);
    if (sleepAborted !== null) {
      return sleepAborted;
    }

    return this.#attemptLoop({ ...ctx, attempt: ctx.attempt + 1 });
  }

  async #runWithTimeoutAndHedge<TValue>(
    fn: (signal: AbortSignal) => Promise<Result<TValue, PlatformFault>>,
    policy: ResiliencePolicy,
    attempt: number,
    hedgedDelayMs: number | undefined,
  ): Promise<Result<TValue, PlatformFault>> {
    const preAbort = this.#checkAborted(policy.signal);
    if (preAbort !== null) {
      return preAbort;
    }

    const attemptController = new AbortController();
    const deadlineSignal = this.#ambientContext.getCurrent()?.deadlineSignal;
    const policySignal = policy.signal;
    const racers: Array<Promise<Result<TValue, PlatformFault>>> = [];

    let onDeadlineAbort: (() => void) | undefined;
    if (deadlineSignal !== undefined) {
      racers.push(
        new Promise<Result<TValue, PlatformFault>>((resolve) => {
          onDeadlineAbort = (): void => {
            attemptController.abort(deadlineSignal.reason);
            resolve(err(transientFault("DEADLINE_EXCEEDED", "Ambient request deadline exceeded.")));
          };
          deadlineSignal.addEventListener("abort", onDeadlineAbort, { once: true });
        }),
      );
    }

    let onPolicyAbort: (() => void) | undefined;
    if (policySignal !== undefined) {
      racers.push(
        new Promise<Result<TValue, PlatformFault>>((resolve) => {
          onPolicyAbort = (): void => {
            attemptController.abort(policySignal.reason);
            resolve(
              err(transientFault("OPERATION_ABORTED", "Resilience pipeline operation aborted.")),
            );
          };
          policySignal.addEventListener("abort", onPolicyAbort, { once: true });
        }),
      );
    }

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    const timeoutMs =
      policy.timeoutMs !== undefined && Number.isFinite(policy.timeoutMs) && policy.timeoutMs > 0
        ? policy.timeoutMs
        : undefined;
    if (timeoutMs !== undefined) {
      racers.push(
        new Promise<Result<TValue, PlatformFault>>((resolve) => {
          timeoutHandle = setTimeout(() => {
            attemptController.abort(
              new DOMException(`Outbound call timed out after ${timeoutMs}ms.`, "TimeoutError"),
            );
            ResiliencePipeline.#safeHook(() => {
              policy.onTimeout?.({ attempt, timeoutMs });
            });
            resolve(
              err(
                transientFault(
                  "OUTBOUND_TIMEOUT",
                  `Outbound call timed out after ${timeoutMs}ms.`,
                  100,
                ),
              ),
            );
          }, timeoutMs);
        }),
      );
    }

    const workPromise =
      hedgedDelayMs === undefined
        ? ResiliencePipeline.#safeInvoke(fn, attemptController.signal)
        : this.#runHedged(fn, attemptController.signal, hedgedDelayMs, attempt, policy.onHedge);

    void ResiliencePipeline.#suppressUnhandled(workPromise);

    try {
      return await (racers.length === 0 ? workPromise : Promise.race([workPromise, ...racers]));
    } finally {
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
      }
      if (deadlineSignal !== undefined && onDeadlineAbort !== undefined) {
        deadlineSignal.removeEventListener("abort", onDeadlineAbort);
      }
      if (policySignal !== undefined && onPolicyAbort !== undefined) {
        policySignal.removeEventListener("abort", onPolicyAbort);
      }
    }
  }

  async #runHedged<TValue>(
    fn: (signal: AbortSignal) => Promise<Result<TValue, PlatformFault>>,
    attemptSignal: AbortSignal,
    hedgedDelayMs: number,
    attempt: number,
    onHedge:
      | ((details: { readonly attempt: number; readonly delayMs: number }) => void)
      | undefined,
  ): Promise<Result<TValue, PlatformFault>> {
    const settledOutcome = await new Promise<
      | { readonly kind: "result"; readonly value: Result<TValue, PlatformFault> }
      | { readonly kind: "error"; readonly error: unknown }
    >((resolve) => {
      const primaryController = new AbortController();
      const hedgeController = new AbortController();
      let settled = false;
      let hedgeLaunched = false;
      let primaryDone = false;
      let hedgeDone = false;
      let primaryResult: Result<TValue, PlatformFault> | undefined;
      let primaryError: { readonly value: unknown } | undefined;
      let hedgeResult: Result<TValue, PlatformFault> | undefined;
      let hedgeError: { readonly value: unknown } | undefined;
      let hedgeTimer: ReturnType<typeof setTimeout> | undefined;

      const onAttemptAbort = (): void => {
        primaryController.abort(attemptSignal.reason);
        hedgeController.abort(attemptSignal.reason);
        if (hedgeTimer !== undefined) {
          clearTimeout(hedgeTimer);
          hedgeTimer = undefined;
        }
      };

      const cleanup = (): void => {
        if (hedgeTimer !== undefined) {
          clearTimeout(hedgeTimer);
          hedgeTimer = undefined;
        }
        attemptSignal.removeEventListener("abort", onAttemptAbort);
      };

      const finishResult = (value: Result<TValue, PlatformFault>): void => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        resolve({ kind: "result", value });
      };

      const finishError = (error: unknown): void => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        resolve({ kind: "error", error });
      };

      if (attemptSignal.aborted) {
        onAttemptAbort();
      } else {
        attemptSignal.addEventListener("abort", onAttemptAbort, { once: true });
      }

      const tryFinalizeAfterFailure = (): void => {
        if (settled) {
          return;
        }
        if (primaryDone && (!hedgeLaunched || hedgeDone)) {
          if (primaryResult !== undefined) {
            finishResult(primaryResult);
          } else if (hedgeResult !== undefined) {
            finishResult(hedgeResult);
          } else if (primaryError !== undefined) {
            finishError(primaryError.value);
          } else if (hedgeError !== undefined) {
            finishError(hedgeError.value);
          }
        }
      };

      const runPrimary = async (): Promise<void> => {
        try {
          const res = await ResiliencePipeline.#safeInvoke(fn, primaryController.signal);
          primaryDone = true;
          primaryResult = res;
          if (res.ok) {
            hedgeController.abort();
            finishResult(res);
            return;
          }
          tryFinalizeAfterFailure();
        } catch (error) {
          primaryDone = true;
          primaryError = { value: error };
          tryFinalizeAfterFailure();
        }
      };

      const runHedge = async (): Promise<void> => {
        try {
          const res = await ResiliencePipeline.#safeInvoke(fn, hedgeController.signal);
          hedgeDone = true;
          hedgeResult = res;
          if (res.ok) {
            primaryController.abort();
            finishResult(res);
            return;
          }
          tryFinalizeAfterFailure();
        } catch (error) {
          hedgeDone = true;
          hedgeError = { value: error };
          tryFinalizeAfterFailure();
        }
      };

      void runPrimary();

      hedgeTimer = setTimeout(() => {
        hedgeTimer = undefined;
        if (settled || primaryDone || attemptSignal.aborted) {
          return;
        }
        hedgeLaunched = true;
        ResiliencePipeline.#safeHook(() => {
          onHedge?.({ attempt, delayMs: hedgedDelayMs });
        });
        void runHedge();
      }, hedgedDelayMs);
    });

    if (settledOutcome.kind === "error") {
      throw settledOutcome.error instanceof Error
        ? settledOutcome.error
        : new Error(String(settledOutcome.error));
    }
    return settledOutcome.value;
  }

  #checkAborted(policySignal: AbortSignal | undefined): Result<never, PlatformFault> | null {
    const deadlineSignal = this.#ambientContext.getCurrent()?.deadlineSignal;
    if (deadlineSignal?.aborted === true) {
      return err(transientFault("DEADLINE_EXCEEDED", "Ambient request deadline exceeded."));
    }
    if (policySignal?.aborted === true) {
      return err(transientFault("OPERATION_ABORTED", "Resilience pipeline operation aborted."));
    }
    return null;
  }

  #createCombinedSignal(policySignal: AbortSignal | undefined): {
    readonly signal: AbortSignal | undefined;
    readonly dispose: () => void;
  } {
    const deadlineSignal = this.#ambientContext.getCurrent()?.deadlineSignal;
    if (deadlineSignal === undefined && policySignal === undefined) {
      return { signal: undefined, dispose: (): void => undefined };
    }
    if (deadlineSignal !== undefined && policySignal === undefined) {
      return { signal: deadlineSignal, dispose: (): void => undefined };
    }
    if (deadlineSignal === undefined && policySignal !== undefined) {
      return { signal: policySignal, dispose: (): void => undefined };
    }
    const controller = new AbortController();
    const onDeadline = (): void => {
      controller.abort(deadlineSignal?.reason);
    };
    const onPolicy = (): void => {
      controller.abort(policySignal?.reason);
    };
    if (deadlineSignal?.aborted === true) {
      controller.abort(deadlineSignal.reason);
    } else if (policySignal?.aborted === true) {
      controller.abort(policySignal.reason);
    } else {
      deadlineSignal?.addEventListener("abort", onDeadline, { once: true });
      policySignal?.addEventListener("abort", onPolicy, { once: true });
    }
    return {
      signal: controller.signal,
      dispose: (): void => {
        deadlineSignal?.removeEventListener("abort", onDeadline);
        policySignal?.removeEventListener("abort", onPolicy);
      },
    };
  }

  async #sleepCancellable(
    delayMs: number,
    policySignal: AbortSignal | undefined,
  ): Promise<Result<never, PlatformFault> | null> {
    const preAbort = this.#checkAborted(policySignal);
    if (preAbort !== null) {
      return preAbort;
    }
    const deadlineSignal = this.#ambientContext.getCurrent()?.deadlineSignal;

    return new Promise<Result<never, PlatformFault> | null>((resolve) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const listeners: {
        onDeadline: (() => void) | undefined;
        onPolicy: (() => void) | undefined;
      } = { onDeadline: undefined, onPolicy: undefined };

      const cleanup = (): void => {
        if (timer !== undefined) {
          clearTimeout(timer);
          timer = undefined;
        }
        if (deadlineSignal !== undefined && listeners.onDeadline !== undefined) {
          deadlineSignal.removeEventListener("abort", listeners.onDeadline);
        }
        if (policySignal !== undefined && listeners.onPolicy !== undefined) {
          policySignal.removeEventListener("abort", listeners.onPolicy);
        }
      };

      const done = (aborted: Result<never, PlatformFault> | null): void => {
        if (settled) {
          return;
        }
        settled = true;
        cleanup();
        resolve(aborted);
      };

      listeners.onDeadline = (): void => {
        done(err(transientFault("DEADLINE_EXCEEDED", "Ambient request deadline exceeded.")));
      };

      listeners.onPolicy = (): void => {
        done(err(transientFault("OPERATION_ABORTED", "Resilience pipeline operation aborted.")));
      };

      if (deadlineSignal !== undefined) {
        deadlineSignal.addEventListener("abort", listeners.onDeadline, { once: true });
      }
      if (policySignal !== undefined) {
        policySignal.addEventListener("abort", listeners.onPolicy, { once: true });
      }

      timer = setTimeout(() => {
        done(null);
      }, delayMs);
    });
  }

  #getOrCreateBreaker(key: string): CircuitBreaker {
    const existing = this.#breakers.get(key);
    if (existing !== undefined) {
      if (!this.#configuredBreakers.has(key)) {
        this.#breakers.delete(key);
        this.#breakers.set(key, existing);
      }
      return existing;
    }
    const breaker = new CircuitBreaker({ clock: this.#clock });
    this.#breakers.set(key, breaker);
    this.#evictDynamicEntries(this.#breakers, this.#configuredBreakers);
    return breaker;
  }

  #getOrCreateBulkhead(key: string): BulkheadLimiter {
    const existing = this.#bulkheads.get(key);
    if (existing !== undefined) {
      if (!this.#configuredBulkheads.has(key)) {
        this.#bulkheads.delete(key);
        this.#bulkheads.set(key, existing);
      }
      return existing;
    }
    const bulkhead = new BulkheadLimiter();
    this.#bulkheads.set(key, bulkhead);
    this.#evictDynamicEntries(this.#bulkheads, this.#configuredBulkheads);
    return bulkhead;
  }

  #evictDynamicEntries<TEntry>(
    map: Map<string, TEntry>,
    configuredKeys: ReadonlySet<string>,
  ): void {
    let dynamicCount = map.size - configuredKeys.size;
    if (dynamicCount <= this.#maxDynamicEntries) {
      return;
    }
    for (const key of map.keys()) {
      if (dynamicCount <= this.#maxDynamicEntries) {
        break;
      }
      if (!configuredKeys.has(key)) {
        map.delete(key);
        dynamicCount -= 1;
      }
    }
  }

  static async #safeInvoke<TValue>(
    fn: (signal: AbortSignal) => Promise<Result<TValue, PlatformFault>>,
    signal: AbortSignal,
  ): Promise<Result<TValue, PlatformFault>> {
    return fn(signal);
  }

  static async #suppressUnhandled(promise: Promise<unknown>): Promise<void> {
    try {
      await promise;
    } catch {
      // Losing promise rejection suppressed to prevent unhandledRejection.
    }
  }

  static #safeHook(action: () => void): void {
    try {
      action();
    } catch {
      // Never allow resilience observer hooks to interfere with execution.
    }
  }
}
