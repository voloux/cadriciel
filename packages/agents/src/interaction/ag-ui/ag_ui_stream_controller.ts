import { SystemClock } from "../../contracts/index.js";

import type { ClockPort } from "../../contracts/index.js";
import type { AgUiEvent } from "../types/ag_ui_event.js";
import type { AgUiUserAction } from "../types/ag_ui_user_action.js";

export class AgUiStreamController {
  readonly #events: AgUiEvent[] = [];
  readonly #eventListeners = new Set<(event: AgUiEvent) => void>();
  readonly #actionListeners = new Set<(action: AgUiUserAction) => void>();
  readonly #clock: ClockPort;

  constructor(clock: ClockPort = new SystemClock()) {
    this.#clock = clock;
  }

  emit(event: AgUiEvent): void {
    this.#events.push(event);
    for (const listener of this.#eventListeners) {
      listener(event);
    }
  }

  emitStateDelta(
    runId: string,
    operations: ReadonlyArray<{
      readonly op: "add" | "replace" | "remove";
      readonly path: string;
      readonly value?: unknown;
    }>,
  ): void {
    this.emit({ type: "STATE_DELTA", runId, operations, timestampMs: this.#clock.nowMs() });
  }

  dispatchUserAction(action: AgUiUserAction): void {
    for (const listener of this.#actionListeners) {
      listener(action);
    }
  }

  subscribeEvents(listener: (event: AgUiEvent) => void): () => void {
    this.#eventListeners.add(listener);
    return () => {
      this.#eventListeners.delete(listener);
    };
  }

  subscribeUserActions(listener: (action: AgUiUserAction) => void): () => void {
    this.#actionListeners.add(listener);
    return () => {
      this.#actionListeners.delete(listener);
    };
  }

  getEvents(runId?: string): readonly AgUiEvent[] {
    if (runId === undefined) {
      return [...this.#events];
    }
    return this.#events.filter((event) => event.runId === runId);
  }
}
