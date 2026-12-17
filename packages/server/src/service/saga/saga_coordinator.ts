import {
  domainConflict,
  err,
  internalFault,
  isPlatformFault,
  ok,
  transientFault,
  validationFault,
} from "../../result-pipeline/index.js";

import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { SagaStateRecord } from "../types/saga_state_record.js";
import type { SagaStep } from "../types/saga_step.js";

export class SagaCoordinator {
  readonly #clock: ClockPort;
  readonly #ids: IdGeneratorPort;
  readonly #defaultStepTimeoutMs: number | undefined;
  readonly #maxCompensationRetries: number;
  readonly #maxInMemoryRecords: number;
  readonly #onCompensationFailed:
    | ((details: {
        readonly sagaId: string;
        readonly sagaName: string;
        readonly stepName: string;
        readonly reason: string;
        readonly attempts: number;
      }) => void)
    | undefined;
  readonly #records = new Map<string, SagaStateRecord>();
  readonly #completedStates = new Map<string, { readonly name: string; readonly state: unknown }>();

  constructor(options: {
    readonly clock: ClockPort;
    readonly ids: IdGeneratorPort;
    readonly defaultStepTimeoutMs?: number;
    readonly maxCompensationRetries?: number;
    readonly maxInMemoryRecords?: number;
    readonly onCompensationFailed?: (details: {
      readonly sagaId: string;
      readonly sagaName: string;
      readonly stepName: string;
      readonly reason: string;
      readonly attempts: number;
    }) => void;
  }) {
    this.#clock = options.clock;
    this.#ids = options.ids;
    this.#defaultStepTimeoutMs =
      options.defaultStepTimeoutMs !== undefined &&
      Number.isFinite(options.defaultStepTimeoutMs) &&
      options.defaultStepTimeoutMs > 0
        ? options.defaultStepTimeoutMs
        : undefined;
    const rawCompRetries = options.maxCompensationRetries ?? 0;
    this.#maxCompensationRetries =
      Number.isFinite(rawCompRetries) && rawCompRetries >= 0 ? Math.floor(rawCompRetries) : 0;
    const rawMaxRecords = options.maxInMemoryRecords ?? 10_000;
    this.#maxInMemoryRecords =
      Number.isFinite(rawMaxRecords) && rawMaxRecords >= 1 ? Math.floor(rawMaxRecords) : 10_000;
    this.#onCompensationFailed = options.onCompensationFailed;
  }

  async execute<TState>(
    name: string,
    initialState: TState,
    steps: ReadonlyArray<SagaStep<TState>>,
    options: {
      readonly sagaId?: string;
      readonly signal?: AbortSignal;
      readonly stepTimeoutMs?: number;
      readonly maxCompensationRetries?: number;
      readonly onCompensationFailed?: (details: {
        readonly sagaId: string;
        readonly sagaName: string;
        readonly stepName: string;
        readonly reason: string;
        readonly attempts: number;
      }) => void;
    } = {},
  ): Promise<Result<{ readonly sagaId: string; readonly state: TState }, PlatformFault>> {
    const seenNames = new Set<string>();
    for (const step of steps) {
      if (step.name.trim().length === 0) {
        return err(
          validationFault(
            [
              {
                path: "steps",
                code: "INVALID_STEP_NAME",
                message: "Saga step name must be non-empty.",
              },
            ],
            `Saga "${name}" contains a step with an empty name.`,
          ),
        );
      }
      if (seenNames.has(step.name)) {
        return err(
          validationFault(
            [
              {
                path: `steps.${step.name}`,
                code: "DUPLICATE_STEP_NAME",
                message: `Duplicate saga step name "${step.name}".`,
              },
            ],
            `Saga "${name}" has duplicate step name "${step.name}".`,
          ),
        );
      }
      seenNames.add(step.name);
    }

    let sagaId: string;
    if (options.sagaId !== undefined) {
      const trimmedId = options.sagaId.trim();
      if (trimmedId.length === 0) {
        return err(
          validationFault(
            [
              {
                path: "sagaId",
                code: "INVALID_SAGA_ID",
                message: "Saga ID must be non-empty when provided.",
              },
            ],
            `Saga "${name}" received an empty sagaId.`,
          ),
        );
      }
      sagaId = trimmedId;
    } else {
      sagaId = this.#ids.nextId();
    }

    const existing = this.#records.get(sagaId);
    if (existing !== undefined) {
      if (existing.name !== name) {
        return err(
          domainConflict(
            "SAGA_ID_CONFLICT",
            `Saga "${sagaId}" already exists for "${existing.name}", not "${name}".`,
          ),
        );
      }
      if (existing.status === "completed") {
        const saved = this.#completedStates.get(sagaId);
        const isMatchingState = (_val: unknown): _val is TState => existing.name === name;
        if (saved !== undefined && isMatchingState(saved.state)) {
          this.#touchRecord(sagaId, existing);
          return ok({ sagaId, state: saved.state });
        }
      }
      if (existing.status === "running" || existing.status === "compensating") {
        return err(
          domainConflict("SAGA_ALREADY_IN_PROGRESS", `Saga "${sagaId}" is already in progress.`),
        );
      }
      return err(
        domainConflict(
          "SAGA_ALREADY_TERMINATED",
          `Saga "${sagaId}" already terminated with status "${existing.status}".`,
        ),
      );
    }

    const defaultStepTimeoutMs =
      options.stepTimeoutMs !== undefined &&
      Number.isFinite(options.stepTimeoutMs) &&
      options.stepTimeoutMs > 0
        ? options.stepTimeoutMs
        : this.#defaultStepTimeoutMs;
    const rawCompRetries = options.maxCompensationRetries ?? this.#maxCompensationRetries;
    const maxCompAttempts =
      1 + (Number.isFinite(rawCompRetries) && rawCompRetries >= 0 ? Math.floor(rawCompRetries) : 0);
    const onCompFailed = options.onCompensationFailed ?? this.#onCompensationFailed;

    const executedSteps: Array<SagaStep<TState>> = [];
    let currentState = initialState;

    this.#saveState({
      sagaId,
      name,
      status: "running",
      completedSteps: [],
      compensatedSteps: [],
      updatedAtIso: this.#clock.nowIso(),
    });

    const forwardFailure = await steps.reduce<Promise<PlatformFault | null>>(
      async (prevPromise, step) => {
        const existingError = await prevPromise;
        if (existingError !== null) {
          return existingError;
        }
        if (options.signal?.aborted === true) {
          return transientFault(
            "SAGA_ABORTED",
            `Saga "${name}" was aborted before step "${step.name}".`,
          );
        }
        const effectiveTimeout =
          step.timeoutMs !== undefined && Number.isFinite(step.timeoutMs) && step.timeoutMs > 0
            ? step.timeoutMs
            : defaultStepTimeoutMs;

        const stepResult = await this.#runStepWithTimeout(
          step.name,
          async (signal) => step.execute(currentState, signal),
          effectiveTimeout,
          options.signal,
        );
        if (!stepResult.ok) {
          return stepResult.error;
        }
        currentState = stepResult.value;
        executedSteps.push(step);
        this.#saveState({
          sagaId,
          name,
          status: "running",
          completedSteps: Object.freeze(executedSteps.map((item) => item.name)),
          compensatedSteps: Object.freeze([]),
          updatedAtIso: this.#clock.nowIso(),
        });
        return null;
      },
      Promise.resolve(null),
    );

    if (forwardFailure === null) {
      this.#completedStates.set(sagaId, { name, state: currentState });
      this.#saveState({
        sagaId,
        name,
        status: "completed",
        completedSteps: Object.freeze(executedSteps.map((item) => item.name)),
        compensatedSteps: Object.freeze([]),
        updatedAtIso: this.#clock.nowIso(),
      });
      return ok({ sagaId, state: currentState });
    }

    const compensatedNames: string[] = [];
    const failedCompensations: Array<{
      readonly stepName: string;
      readonly reason: string;
      readonly attempts: number;
    }> = [];

    this.#saveState({
      sagaId,
      name,
      status: "compensating",
      completedSteps: Object.freeze(executedSteps.map((item) => item.name)),
      compensatedSteps: Object.freeze([]),
      updatedAtIso: this.#clock.nowIso(),
      failureReason: forwardFailure.message,
    });

    const reverseSteps = executedSteps.toReversed();
    await reverseSteps.reduce<Promise<void>>(async (chain, step) => {
      await chain;
      const effectiveTimeout =
        step.timeoutMs !== undefined && Number.isFinite(step.timeoutMs) && step.timeoutMs > 0
          ? step.timeoutMs
          : defaultStepTimeoutMs;
      const compOutcome = await this.#compensateStep(
        step,
        currentState,
        effectiveTimeout,
        maxCompAttempts,
        1,
      );
      if (compOutcome.ok) {
        compensatedNames.push(step.name);
        return;
      }
      const entry = Object.freeze({
        stepName: step.name,
        reason: compOutcome.reason,
        attempts: compOutcome.attempts,
      });
      failedCompensations.push(entry);
      if (onCompFailed !== undefined) {
        try {
          onCompFailed({
            sagaId,
            sagaName: name,
            stepName: step.name,
            reason: compOutcome.reason,
            attempts: compOutcome.attempts,
          });
        } catch {
          // Never allow compensation failure observer to interrupt remaining compensations.
        }
      }
    }, Promise.resolve());

    this.#saveState({
      sagaId,
      name,
      status: failedCompensations.length === 0 ? "compensated" : "failed",
      completedSteps: Object.freeze(executedSteps.map((item) => item.name)),
      compensatedSteps: Object.freeze(compensatedNames),
      ...(failedCompensations.length === 0
        ? {}
        : { failedCompensations: Object.freeze(failedCompensations) }),
      updatedAtIso: this.#clock.nowIso(),
      failureReason: forwardFailure.message,
    });

    return err(forwardFailure);
  }

  getState(sagaId: string): SagaStateRecord | undefined {
    const existing = this.#records.get(sagaId);
    if (existing !== undefined) {
      this.#touchRecord(sagaId, existing);
    }
    return existing;
  }

  async #compensateStep<TState>(
    step: SagaStep<TState>,
    state: TState,
    timeoutMs: number | undefined,
    maxAttempts: number,
    attempt: number,
  ): Promise<
    | { readonly ok: true }
    | { readonly ok: false; readonly reason: string; readonly attempts: number }
  > {
    const compRes = await this.#runStepWithTimeout(
      step.name,
      async (signal) => step.compensate(state, signal),
      timeoutMs,
      undefined,
    );
    if (compRes.ok) {
      return { ok: true };
    }
    if (attempt >= maxAttempts) {
      return { ok: false, reason: compRes.error.message, attempts: attempt };
    }
    return this.#compensateStep(step, state, timeoutMs, maxAttempts, attempt + 1);
  }

  async #runStepWithTimeout<TValue>(
    stepName: string,
    action: (signal: AbortSignal) => Promise<Result<TValue, PlatformFault>>,
    timeoutMs: number | undefined,
    parentSignal: AbortSignal | undefined,
  ): Promise<Result<TValue, PlatformFault>> {
    if (parentSignal?.aborted === true) {
      return err(transientFault("SAGA_ABORTED", `Saga step "${stepName}" was aborted.`));
    }

    const controller = new AbortController();
    const racers: Array<Promise<Result<TValue, PlatformFault>>> = [];

    let onParentAbort: (() => void) | undefined;
    if (parentSignal !== undefined) {
      racers.push(
        new Promise<Result<TValue, PlatformFault>>((resolve) => {
          onParentAbort = (): void => {
            controller.abort(parentSignal.reason);
            resolve(err(transientFault("SAGA_ABORTED", `Saga step "${stepName}" was aborted.`)));
          };
          parentSignal.addEventListener("abort", onParentAbort, { once: true });
        }),
      );
    }

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    if (timeoutMs !== undefined) {
      racers.push(
        new Promise<Result<TValue, PlatformFault>>((resolve) => {
          timeoutHandle = setTimeout(() => {
            controller.abort(
              new DOMException(
                `Saga step "${stepName}" timed out after ${timeoutMs}ms.`,
                "TimeoutError",
              ),
            );
            resolve(
              err(
                transientFault(
                  "SAGA_STEP_TIMEOUT",
                  `Saga step "${stepName}" timed out after ${timeoutMs}ms.`,
                ),
              ),
            );
          }, timeoutMs);
        }),
      );
    }

    const invoke = async (): Promise<Result<TValue, PlatformFault>> => {
      try {
        return await action(controller.signal);
      } catch (error) {
        return err(SagaCoordinator.#toPlatformFault(stepName, error));
      }
    };

    const actionPromise = invoke();
    try {
      return await (racers.length === 0 ? actionPromise : Promise.race([actionPromise, ...racers]));
    } finally {
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
      }
      if (parentSignal !== undefined && onParentAbort !== undefined) {
        parentSignal.removeEventListener("abort", onParentAbort);
      }
    }
  }

  #saveState(record: SagaStateRecord): void {
    const frozen = Object.freeze(record);
    this.#records.delete(record.sagaId);
    this.#records.set(record.sagaId, frozen);
    while (this.#records.size > this.#maxInMemoryRecords) {
      const oldestKey = this.#records.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      this.#records.delete(oldestKey);
      this.#completedStates.delete(oldestKey);
    }
  }

  #touchRecord(sagaId: string, record: SagaStateRecord): void {
    this.#records.delete(sagaId);
    this.#records.set(sagaId, record);
  }

  static #toPlatformFault(stepName: string, thrown: unknown): PlatformFault {
    if (isPlatformFault(thrown)) {
      return thrown;
    }
    const detail = thrown instanceof Error ? thrown.message : String(thrown);
    return internalFault(undefined, `Saga step "${stepName}" threw an unexpected error: ${detail}`);
  }
}
