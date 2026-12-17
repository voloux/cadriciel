import { err, ok, transientFault, validationFault } from "../../result-pipeline/index.js";

import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { AmbientContextStore } from "../../execution-context/index.js";
import type { LockHandle, LockPort } from "../../ports/index.js";
import type { FieldValidationIssue, PlatformFault, Result } from "../../result-pipeline/index.js";
import type { DistributedLockManagerOptions } from "../types/distributed_lock_manager_options.js";
import type { DistributedLockOptions } from "../types/distributed_lock_options.js";

export class DistributedLockManager {
  static readonly #DEFAULT_TTL_MS = 5000;
  static readonly #DEFAULT_ACQUIRE_TIMEOUT_MS = 2000;
  static readonly #DEFAULT_RETRY_DELAY_MS = 20;
  static readonly #DEFAULT_RETRY_BACKOFF_MULTIPLIER = 2;
  static readonly #DEFAULT_MAX_RETRY_DELAY_MS = 1000;

  readonly #lockPort: LockPort;
  readonly #ambientContext: AmbientContextStore;
  readonly #clock: ClockPort;
  readonly #ids: IdGeneratorPort;
  readonly #defaults: DistributedLockOptions | undefined;

  constructor(options: DistributedLockManagerOptions) {
    this.#lockPort = options.lockPort;
    this.#ambientContext = options.ambientContext;
    this.#clock = options.clock;
    this.#ids = options.ids;
    this.#defaults = options.defaults;
  }

  async withLock<TValue, TError>(
    resourceKey: string,
    options: DistributedLockOptions,
    fn: (
      lock: LockHandle & { readonly signal: AbortSignal },
      lockSignal: AbortSignal,
    ) => Promise<Result<TValue, TError>>,
  ): Promise<Result<TValue, TError | PlatformFault>> {
    const currentFrame = this.#ambientContext.getCurrent();
    const correlationId = currentFrame?.correlationId;

    const ttlMs = options.ttlMs ?? this.#defaults?.ttlMs ?? DistributedLockManager.#DEFAULT_TTL_MS;
    const explicitRenewIntervalMs = options.renewIntervalMs ?? this.#defaults?.renewIntervalMs;
    const acquireTimeoutMs =
      options.acquireTimeoutMs ??
      this.#defaults?.acquireTimeoutMs ??
      DistributedLockManager.#DEFAULT_ACQUIRE_TIMEOUT_MS;
    const retryDelayMs =
      options.retryDelayMs ??
      this.#defaults?.retryDelayMs ??
      DistributedLockManager.#DEFAULT_RETRY_DELAY_MS;
    const retryBackoffMultiplier =
      options.retryBackoffMultiplier ??
      this.#defaults?.retryBackoffMultiplier ??
      DistributedLockManager.#DEFAULT_RETRY_BACKOFF_MULTIPLIER;
    const explicitMaxRetryDelayMs = options.maxRetryDelayMs ?? this.#defaults?.maxRetryDelayMs;
    const jitter = options.jitter ?? this.#defaults?.jitter ?? false;
    const random = options.random ?? this.#defaults?.random ?? Math.random;
    const tenantScoped = options.tenantScoped ?? this.#defaults?.tenantScoped ?? false;
    const onLockLost = options.onLockLost ?? this.#defaults?.onLockLost;
    const onRenewError = options.onRenewError ?? this.#defaults?.onRenewError;
    const onReleaseError = options.onReleaseError ?? this.#defaults?.onReleaseError;

    const issues: FieldValidationIssue[] = [];
    if (resourceKey.trim().length === 0) {
      issues.push({
        path: "resourceKey",
        code: "INVALID_RESOURCE_KEY",
        message: "resourceKey must be a non-empty string.",
      });
    }

    const ttlValid = Number.isFinite(ttlMs) && ttlMs > 0;
    if (!ttlValid) {
      issues.push({
        path: "ttlMs",
        code: "INVALID_TTL_MS",
        message: "ttlMs must be a finite number greater than 0.",
      });
    }

    let renewIntervalMs: number;
    if (explicitRenewIntervalMs !== undefined) {
      renewIntervalMs = explicitRenewIntervalMs;
    } else if (ttlValid) {
      renewIntervalMs = ttlMs >= 2 ? Math.floor(ttlMs / 2) : ttlMs / 2;
    } else {
      renewIntervalMs = 0;
    }

    if (
      explicitRenewIntervalMs !== undefined &&
      (!Number.isFinite(renewIntervalMs) ||
        renewIntervalMs <= 0 ||
        (ttlValid && renewIntervalMs >= ttlMs))
    ) {
      issues.push({
        path: "renewIntervalMs",
        code: "INVALID_RENEW_INTERVAL_MS",
        message:
          "renewIntervalMs must be a finite number greater than 0 and strictly less than ttlMs.",
      });
    }

    if (!Number.isFinite(acquireTimeoutMs) || acquireTimeoutMs < 0) {
      issues.push({
        path: "acquireTimeoutMs",
        code: "INVALID_ACQUIRE_TIMEOUT_MS",
        message: "acquireTimeoutMs must be a finite number greater than or equal to 0.",
      });
    }

    const retryDelayValid = Number.isFinite(retryDelayMs) && retryDelayMs > 0;
    if (!retryDelayValid) {
      issues.push({
        path: "retryDelayMs",
        code: "INVALID_RETRY_DELAY_MS",
        message: "retryDelayMs must be a finite number greater than 0.",
      });
    }

    if (!Number.isFinite(retryBackoffMultiplier) || retryBackoffMultiplier < 1) {
      issues.push({
        path: "retryBackoffMultiplier",
        code: "INVALID_RETRY_BACKOFF_MULTIPLIER",
        message: "retryBackoffMultiplier must be a finite number greater than or equal to 1.",
      });
    }

    const maxRetryDelayMs =
      explicitMaxRetryDelayMs ??
      Math.max(
        retryDelayValid ? retryDelayMs : DistributedLockManager.#DEFAULT_RETRY_DELAY_MS,
        DistributedLockManager.#DEFAULT_MAX_RETRY_DELAY_MS,
      );
    if (
      explicitMaxRetryDelayMs !== undefined &&
      (!Number.isFinite(maxRetryDelayMs) ||
        maxRetryDelayMs <= 0 ||
        (retryDelayValid && maxRetryDelayMs < retryDelayMs))
    ) {
      issues.push({
        path: "maxRetryDelayMs",
        code: "INVALID_MAX_RETRY_DELAY_MS",
        message: "maxRetryDelayMs must be a finite number greater than or equal to retryDelayMs.",
      });
    }

    if (issues.length > 0) {
      return err(validationFault(issues, "Invalid distributed lock options.", correlationId));
    }

    let effectiveKey = resourceKey;
    if (tenantScoped) {
      const tenantResult = this.#ambientContext.requireTenantId();
      if (!tenantResult.ok) {
        return err(tenantResult.error);
      }
      effectiveKey = `tenant:${tenantResult.value}:${resourceKey}`;
    }

    const contextSignal = currentFrame?.deadlineSignal;
    const optionSignal = options.signal;
    const ownerId = this.#ids.nextId();
    const deadlineMs = this.#clock.monotonicMs() + acquireTimeoutMs;

    const acquired = await this.#acquireWithRetry({
      resourceKey: effectiveKey,
      ownerId,
      ttlMs,
      deadlineMs,
      retryDelayMs,
      retryBackoffMultiplier,
      maxRetryDelayMs,
      jitter,
      random,
      contextSignal,
      optionSignal,
      correlationId,
    });
    if (!acquired.ok) {
      return err(acquired.error);
    }
    const handle = acquired.value;

    const lockController = new AbortController();
    const leaseState: { released: boolean; renewInFlight: Promise<void> | null } = {
      released: false,
      renewInFlight: null,
    };
    let lockLostNotified = false;

    const notifyLockLost = (reason: PlatformFault | Error | string): void => {
      if (lockLostNotified) {
        return;
      }
      lockLostNotified = true;
      if (!lockController.signal.aborted) {
        lockController.abort(reason);
      }
      if (onLockLost !== undefined) {
        try {
          onLockLost(reason);
        } catch {
          // Never allow user callbacks to cause unhandled rejections.
        }
      }
    };

    const notifyRenewError = (error: unknown): void => {
      if (onRenewError !== undefined) {
        try {
          onRenewError(error);
        } catch {
          // Never allow user callbacks to cause unhandled rejections.
        }
      }
    };

    const notifyReleaseError = (error: unknown): void => {
      if (onReleaseError !== undefined) {
        try {
          onReleaseError(error);
        } catch {
          // Never allow user callbacks to mask critical-section exceptions.
        }
      }
    };

    const timer = setInterval(() => {
      if (
        leaseState.released ||
        lockController.signal.aborted ||
        leaseState.renewInFlight !== null
      ) {
        return;
      }
      const currentRenew = (async (): Promise<void> => {
        try {
          const renewed = await handle.renew(ttlMs);
          if (leaseState.released) {
            return;
          }
          if (!renewed.ok) {
            clearInterval(timer);
            notifyRenewError(renewed.error);
            notifyLockLost(renewed.error);
            return;
          }
          if (!renewed.value) {
            clearInterval(timer);
            notifyLockLost(`Distributed lock lease lost for "${effectiveKey}".`);
          }
        } catch (error: unknown) {
          if (leaseState.released) {
            return;
          }
          clearInterval(timer);
          notifyRenewError(error);
          notifyLockLost(error instanceof Error ? error : String(error));
        } finally {
          leaseState.renewInFlight = null;
        }
      })();
      leaseState.renewInFlight = currentRenew;
    }, renewIntervalMs);
    timer.unref();

    const scopedHandle: LockHandle & { readonly signal: AbortSignal } = {
      resourceKey: handle.resourceKey,
      ownerId: handle.ownerId,
      fencingToken: handle.fencingToken,
      get expiresAtMonotonicMs(): number {
        return handle.expiresAtMonotonicMs;
      },
      renew: async (overrideTtlMs?: number) => handle.renew(overrideTtlMs),
      release: async () => handle.release(),
      signal: lockController.signal,
    };

    const invokeCriticalSection = async (): Promise<Result<TValue, TError>> =>
      fn(scopedHandle, lockController.signal);

    try {
      if (effectiveKey !== resourceKey) {
        return await this.#ambientContext.withFencingToken(
          effectiveKey,
          handle.fencingToken,
          async () =>
            this.#ambientContext.withFencingToken(
              resourceKey,
              handle.fencingToken,
              invokeCriticalSection,
            ),
        );
      }
      return await this.#ambientContext.withFencingToken(
        effectiveKey,
        handle.fencingToken,
        invokeCriticalSection,
      );
    } finally {
      leaseState.released = true;
      clearInterval(timer);
      const pendingRenew = leaseState.renewInFlight;
      if (pendingRenew !== null) {
        try {
          await pendingRenew;
        } catch {
          // Renewal errors are already handled inside the renewal task.
        }
      }
      try {
        const releaseResult = await handle.release();
        if (!releaseResult.ok) {
          notifyReleaseError(releaseResult.error);
        }
      } catch (releaseError: unknown) {
        notifyReleaseError(releaseError);
      }
    }
  }

  async #acquireWithRetry(input: {
    readonly resourceKey: string;
    readonly ownerId: string;
    readonly ttlMs: number;
    readonly deadlineMs: number;
    readonly retryDelayMs: number;
    readonly retryBackoffMultiplier: number;
    readonly maxRetryDelayMs: number;
    readonly jitter: boolean;
    readonly random: () => number;
    readonly contextSignal: AbortSignal | undefined;
    readonly optionSignal: AbortSignal | undefined;
    readonly correlationId: string | undefined;
  }): Promise<Result<LockHandle, PlatformFault>> {
    const acquireSignal = DistributedLockManager.#combineSignals(
      input.contextSignal,
      input.optionSignal,
    );

    const attempts: AsyncIterable<Result<LockHandle, PlatformFault> | null> = {
      [Symbol.asyncIterator]: () => {
        let currentDelayMs = input.retryDelayMs;
        let done = false;
        let isFirstAttempt = true;

        return {
          next: async (): Promise<IteratorResult<Result<LockHandle, PlatformFault> | null>> => {
            if (done) {
              return { done: true, value: undefined };
            }

            if (!isFirstAttempt) {
              const remainingMs = input.deadlineMs - this.#clock.monotonicMs();
              if (remainingMs <= 0) {
                done = true;
                return {
                  done: false,
                  value: err(
                    transientFault(
                      "LOCK_CONTENTION_TIMEOUT",
                      `Could not acquire distributed lock for "${input.resourceKey}" within deadline.`,
                      Math.min(currentDelayMs, input.maxRetryDelayMs),
                      input.correlationId,
                    ),
                  ),
                };
              }

              const boundedDelay = Math.min(currentDelayMs, input.maxRetryDelayMs);
              const jitterFactor = input.jitter
                ? DistributedLockManager.#clampUnit(input.random())
                : 1;
              const sleepMs = Math.max(0, Math.min(boundedDelay * jitterFactor, remainingMs));

              const abortedDuringSleep = await DistributedLockManager.#sleep(
                sleepMs,
                acquireSignal,
              );
              if (abortedDuringSleep) {
                done = true;
                return {
                  done: false,
                  value: err(
                    DistributedLockManager.#buildAbortFault(
                      input.contextSignal,
                      input.resourceKey,
                      input.correlationId,
                    ),
                  ),
                };
              }

              currentDelayMs = Math.min(
                currentDelayMs * input.retryBackoffMultiplier,
                input.maxRetryDelayMs,
              );
            }
            isFirstAttempt = false;

            if (DistributedLockManager.#isAborted(acquireSignal)) {
              done = true;
              return {
                done: false,
                value: err(
                  DistributedLockManager.#buildAbortFault(
                    input.contextSignal,
                    input.resourceKey,
                    input.correlationId,
                  ),
                ),
              };
            }

            const attempt = await this.#lockPort.acquire(input.resourceKey, {
              ownerId: input.ownerId,
              ttlMs: input.ttlMs,
              ...(acquireSignal === undefined ? {} : { signal: acquireSignal }),
            });
            if (!attempt.ok) {
              done = true;
              return { done: false, value: err(attempt.error) };
            }
            if (attempt.value !== null) {
              done = true;
              return { done: false, value: ok(attempt.value) };
            }
            if (DistributedLockManager.#isAborted(acquireSignal)) {
              done = true;
              return {
                done: false,
                value: err(
                  DistributedLockManager.#buildAbortFault(
                    input.contextSignal,
                    input.resourceKey,
                    input.correlationId,
                  ),
                ),
              };
            }
            return { done: false, value: null };
          },
        };
      },
    };

    for await (const outcome of attempts) {
      if (outcome !== null) {
        return outcome;
      }
    }

    return err(
      transientFault(
        "LOCK_CONTENTION_TIMEOUT",
        `Could not acquire distributed lock for "${input.resourceKey}" within deadline.`,
        input.retryDelayMs,
        input.correlationId,
      ),
    );
  }

  static #isAborted(signal: AbortSignal | undefined): boolean {
    return signal?.aborted === true;
  }

  static #combineSignals(
    contextSignal: AbortSignal | undefined,
    optionSignal: AbortSignal | undefined,
  ): AbortSignal | undefined {
    if (contextSignal !== undefined && optionSignal !== undefined) {
      return AbortSignal.any([contextSignal, optionSignal]);
    }
    return contextSignal ?? optionSignal;
  }

  static #buildAbortFault(
    contextSignal: AbortSignal | undefined,
    resourceKey: string,
    correlationId: string | undefined,
  ): PlatformFault<"DEADLINE_EXCEEDED" | "LOCK_ACQUIRE_ABORTED"> {
    if (contextSignal?.aborted === true) {
      return transientFault(
        "DEADLINE_EXCEEDED",
        `Ambient execution deadline exceeded while acquiring distributed lock for "${resourceKey}".`,
        undefined,
        correlationId,
      );
    }
    return transientFault(
      "LOCK_ACQUIRE_ABORTED",
      `Distributed lock acquisition aborted for "${resourceKey}".`,
      undefined,
      correlationId,
    );
  }

  static #clampUnit(value: number): number {
    if (!Number.isFinite(value)) {
      return 0.5;
    }
    return Math.min(1, Math.max(0, value));
  }

  static async #sleep(delayMs: number, signal: AbortSignal | undefined): Promise<boolean> {
    if (signal?.aborted === true) {
      return true;
    }
    return new Promise<boolean>((resolve) => {
      let settled = false;
      let waitTimer: ReturnType<typeof setTimeout> | undefined;
      const onAbort = (): void => {
        if (settled) {
          return;
        }
        settled = true;
        if (waitTimer !== undefined) {
          clearTimeout(waitTimer);
          waitTimer = undefined;
        }
        resolve(true);
      };
      waitTimer = setTimeout(() => {
        if (settled) {
          return;
        }
        settled = true;
        waitTimer = undefined;
        signal?.removeEventListener("abort", onAbort);
        resolve(false);
      }, delayMs);
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}
