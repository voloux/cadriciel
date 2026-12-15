import type { InteractionEvent } from "./interaction-event.js";
import type { InteractionState } from "./interaction-state.js";

export interface InteractionMachine {
  readonly getState: () => InteractionState;
  readonly send: (event: InteractionEvent) => InteractionState;
  readonly subscribe: (listener: (state: InteractionState) => void) => () => void;
}
