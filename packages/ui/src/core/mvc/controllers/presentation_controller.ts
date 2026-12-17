import { BaseController } from "./base_controller.js";

import type { PresentationModel } from "../models/presentation_model.js";
import type { PresentationState } from "../types/presentation_state.js";

export class PresentationController<
  TState extends PresentationState = PresentationState,
  TModel extends PresentationModel<TState> = PresentationModel<TState>,
> extends BaseController<TState, TModel> {
  setReady(ready: boolean): void {
    this.model.markReady(ready);
  }
}
