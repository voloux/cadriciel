import { BaseController } from "../../mvc/index.js";
import { RovingFocusModel } from "../models/roving_focus_model.js";

import type { RovingFocusKey } from "../types/roving_focus_key.js";
import type { RovingFocusOptions } from "../types/roving_focus_options.js";
import type { RovingFocusState } from "../types/roving_focus_state.js";

export class RovingFocusController extends BaseController<RovingFocusState, RovingFocusModel> {
  constructor(modelOrOptions: RovingFocusModel | RovingFocusOptions) {
    super(
      modelOrOptions instanceof RovingFocusModel
        ? modelOrOptions
        : new RovingFocusModel(modelOrOptions),
    );
  }

  getActiveIndex(): number {
    return this.model.getActiveIndex();
  }

  setActiveIndex(index: number): number {
    return this.model.setActiveIndex(index);
  }

  move(key: RovingFocusKey): number {
    return this.model.move(key);
  }

  setDisabledIndices(indices: readonly number[]): void {
    this.model.setDisabledIndices(indices);
  }

  setCount(count: number): void {
    this.model.setCount(count);
  }
}
