import { BaseModel } from "./base_model.js";

import type { PresentationState } from "../types/presentation_state.js";

export class PresentationModel<
  TState extends PresentationState = PresentationState,
> extends BaseModel<TState> {
  markReady(ready: boolean): void {
    this.updateState((prev) => (prev.ready === ready ? prev : { ...prev, ready }));
  }
}
