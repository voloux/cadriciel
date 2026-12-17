import { err, ok } from "../../result-pipeline/index.js";

import type { ClockPort, IdGeneratorPort } from "../../domain/index.js";
import type { PlatformFault, Result } from "../../result-pipeline/index.js";
import type { SagaStateRecord } from "../types/saga_state_record.js";
import type { SagaStep } from "../types/saga_step.js";

export class SagaCoordinator {
  readonly #clock: ClockPort;
  readonly #ids: IdGeneratorPort;
  readonly #records = new Map<string, SagaStateRecord>();

  constructor(options: { readonly clock: ClockPort; readonly ids: IdGeneratorPort }) {
    this.#clock = options.clock;
    this.#ids = options.ids;
  }

  async execute<TState>(
    name: string,
    initialState: TState,
    steps: ReadonlyArray<SagaStep<TState>>,
  ): Promise<Result<{ readonly sagaId: string; readonly state: TState }, PlatformFault>> {
    const sagaId = this.#ids.nextId();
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
        const stepResult = await step.execute(currentState);
        if (!stepResult.ok) {
          return stepResult.error;
        }
        currentState = stepResult.value;
        executedSteps.push(step);
        this.#saveState({
          sagaId,
          name,
          status: "running",
          completedSteps: executedSteps.map((item) => item.name),
          compensatedSteps: [],
          updatedAtIso: this.#clock.nowIso(),
        });
        return null;
      },
      Promise.resolve(null),
    );

    if (forwardFailure === null) {
      this.#saveState({
        sagaId,
        name,
        status: "completed",
        completedSteps: executedSteps.map((item) => item.name),
        compensatedSteps: [],
        updatedAtIso: this.#clock.nowIso(),
      });
      return ok({ sagaId, state: currentState });
    }

    const compensatedNames: string[] = [];
    this.#saveState({
      sagaId,
      name,
      status: "compensating",
      completedSteps: executedSteps.map((item) => item.name),
      compensatedSteps: [],
      updatedAtIso: this.#clock.nowIso(),
      failureReason: forwardFailure.message,
    });

    const reverseSteps = executedSteps.toReversed();
    await reverseSteps.reduce<Promise<void>>(async (chain, step) => {
      await chain;
      const compRes = await step.compensate(currentState);
      if (compRes.ok) {
        compensatedNames.push(step.name);
      }
    }, Promise.resolve());

    this.#saveState({
      sagaId,
      name,
      status: compensatedNames.length === executedSteps.length ? "compensated" : "failed",
      completedSteps: executedSteps.map((item) => item.name),
      compensatedSteps: compensatedNames,
      updatedAtIso: this.#clock.nowIso(),
      failureReason: forwardFailure.message,
    });

    return err(forwardFailure);
  }

  getState(sagaId: string): SagaStateRecord | undefined {
    return this.#records.get(sagaId);
  }

  #saveState(record: SagaStateRecord): void {
    this.#records.set(record.sagaId, Object.freeze(record));
  }
}
