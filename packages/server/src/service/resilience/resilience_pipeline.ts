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
  readonly #breakers = new Map<string, CircuitBreaker>();
  readonly #bulkheads = new Map<string, BulkheadLimiter>();

  constructor(options: {
    readonly clock: ClockPort;
    readonly ambientContext: AmbientContextStore;
  }) {
    this.#clock = options.clock;
    this.#ambientContext = options.ambientContext;
  }

  configureCircuitBreaker(
    key: string,
    options: {
      readonly failureThreshold?: number;
      readonly windowMs?: number;
      readonly openDurationMs?: number;
    },
  ): void {
    this.#breakers.set(key, new CircuitBreaker({ clock: this.#clock, ...options }));
  }

  configureBulkhead(
    key: string,
    options: { readonly maxConcurrentGlobal?: number; readonly maxConcurrentPerTenant?: number },
  ): void {
    this.#bulkheads.set(key, new BulkheadLimiter(options));
  }

  async execute<TValue>(
    policy: ResiliencePolicy,
    fn: (signal: AbortSignal) => Promise<Result<TValue, PlatformFault>>,
  ): Promise<Result<TValue, PlatformFault>> {
    const cbKey = policy.circuitBreakerKey;
    const breaker = cbKey === undefined ? undefined : this.#getOrCreateBreaker(cbKey);
    if (breaker !== undefined && cbKey !== undefined && !breaker.canExecute()) {
      return err(
        transientFault("CIRCUIT_BREAKER_OPEN", `Circuit breaker "${cbKey}" is open.`, 1000),
      );
    }

    const bhKey = policy.bulkheadKey;
    const bulkhead = bhKey === undefined ? undefined : this.#getOrCreateBulkhead(bhKey);
    const tenantId = this.#ambientContext.getCurrent()?.tenantId ?? null;
    if (bulkhead !== undefined && bhKey !== undefined && !bulkhead.tryAcquire(tenantId)) {
      return err(
        transientFault("BULKHEAD_SATURATED", `Concurrency bulkhead "${bhKey}" is saturated.`, 250),
      );
    }

    const maxAttempts = policy.idempotent === true ? 1 + (policy.maxRetries ?? 0) : 1;
    const baseBackoffMs = policy.baseBackoffMs ?? 25;
    const maxBackoffMs = policy.maxBackoffMs ?? 1000;

    try {
      const outcome = await this.#attemptLoop(
        fn,
        policy.timeoutMs,
        policy.hedgedReadDelayMs,
        maxAttempts,
        1,
        baseBackoffMs,
        maxBackoffMs,
      );
      if (outcome.ok) {
        breaker?.recordSuccess();
      } else if (outcome.error.faultClass === "TransientInfrastructureFault") {
        breaker?.recordFailure();
      }
      return outcome;
    } finally {
      bulkhead?.release(tenantId);
    }
  }

  async #attemptLoop<TValue>(
    fn: (signal: AbortSignal) => Promise<Result<TValue, PlatformFault>>,
    timeoutMs: number | undefined,
    hedgedDelayMs: number | undefined,
    maxAttempts: number,
    attempt: number,
    baseBackoffMs: number,
    maxBackoffMs: number,
  ): Promise<Result<TValue, PlatformFault>> {
    const result = await this.#runWithTimeout(fn, timeoutMs, hedgedDelayMs);
    if (result.ok || !result.error.retryable || attempt >= maxAttempts) {
      return result;
    }
    const ceiling = Math.min(maxBackoffMs, baseBackoffMs * 2 ** (attempt - 1));
    const jittered = Math.max(1, Math.floor(Math.random() * ceiling));
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, jittered);
      timer.unref();
    });
    return this.#attemptLoop(
      fn,
      timeoutMs,
      hedgedDelayMs,
      maxAttempts,
      attempt + 1,
      baseBackoffMs,
      maxBackoffMs,
    );
  }

  async #runWithTimeout<TValue>(
    fn: (signal: AbortSignal) => Promise<Result<TValue, PlatformFault>>,
    timeoutMs: number | undefined,
    hedgedDelayMs: number | undefined,
  ): Promise<Result<TValue, PlatformFault>> {
    const controller = new AbortController();
    const parentSignal = this.#ambientContext.getCurrent()?.deadlineSignal;
    const onParentAbort = (): void => {
      controller.abort(parentSignal?.reason);
    };
    if (parentSignal !== undefined) {
      if (parentSignal.aborted) {
        return err(transientFault("DEADLINE_EXCEEDED", "Ambient request deadline exceeded."));
      }
      parentSignal.addEventListener("abort", onParentAbort, { once: true });
    }

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise =
      timeoutMs === undefined
        ? null
        : new Promise<Result<TValue, PlatformFault>>((resolve) => {
            timeoutHandle = setTimeout(() => {
              controller.abort();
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
            timeoutHandle.unref();
          });

    const invoke = async (): Promise<Result<TValue, PlatformFault>> => {
      if (hedgedDelayMs === undefined) {
        return fn(controller.signal);
      }
      const primary = fn(controller.signal);
      let hedgeTimer: ReturnType<typeof setTimeout> | undefined;
      const hedged = new Promise<Result<TValue, PlatformFault>>((resolve) => {
        const triggerHedge = async (): Promise<void> => {
          resolve(await fn(controller.signal));
        };
        hedgeTimer = setTimeout(() => {
          void triggerHedge();
        }, hedgedDelayMs);
        hedgeTimer.unref();
      });
      try {
        return await Promise.race([primary, hedged]);
      } finally {
        if (hedgeTimer !== undefined) {
          clearTimeout(hedgeTimer);
        }
      }
    };

    try {
      return await (timeoutPromise === null ? invoke() : Promise.race([invoke(), timeoutPromise]));
    } finally {
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
      }
      if (parentSignal !== undefined) {
        parentSignal.removeEventListener("abort", onParentAbort);
      }
    }
  }

  #getOrCreateBreaker(key: string): CircuitBreaker {
    let breaker = this.#breakers.get(key);
    if (breaker === undefined) {
      breaker = new CircuitBreaker({ clock: this.#clock });
      this.#breakers.set(key, breaker);
    }
    return breaker;
  }

  #getOrCreateBulkhead(key: string): BulkheadLimiter {
    let bulkhead = this.#bulkheads.get(key);
    if (bulkhead === undefined) {
      bulkhead = new BulkheadLimiter();
      this.#bulkheads.set(key, bulkhead);
    }
    return bulkhead;
  }
}
