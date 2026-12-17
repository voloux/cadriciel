import { BaseController } from "../../mvc/index.js";
import { SelectionModel } from "../models/selection_model.js";

import type { SelectionCheckState } from "../types/selection_check_state.js";
import type { SelectionOptions } from "../types/selection_options.js";
import type { SelectionState } from "../types/selection_state.js";

export class SelectionController extends BaseController<SelectionState, SelectionModel> {
  constructor(modelOrOptions: SelectionModel | SelectionOptions) {
    super(
      modelOrOptions instanceof SelectionModel
        ? modelOrOptions
        : new SelectionModel(modelOrOptions),
    );
  }

  getSelectedIds(): readonly string[] {
    return this.model.getSelectedIds();
  }

  getAnchorKey(): string | null {
    return this.model.getAnchorKey();
  }

  setAnchorKey(key: string | null): void {
    this.model.setAnchorKey(key);
  }

  getCheckState(id: string): SelectionCheckState {
    return this.model.getCheckState(id);
  }

  getSelectAllState(visibleKeys?: readonly string[]): SelectionCheckState {
    return this.model.getSelectAllState(visibleKeys);
  }

  select(id: string): readonly string[] {
    return this.model.select(id);
  }

  deselect(id: string): readonly string[] {
    return this.model.deselect(id);
  }

  toggle(id: string): readonly string[] {
    return this.model.toggle(id);
  }

  selectRange(toKey: string, visibleKeys?: readonly string[]): readonly string[] {
    return this.model.selectRange(toKey, visibleKeys);
  }

  setSelectedKeys(keys: readonly string[]): readonly string[] {
    return this.model.setSelectedKeys(keys);
  }

  selectAll(visibleKeys?: readonly string[]): readonly string[] {
    return this.model.selectAll(visibleKeys);
  }

  clearAll(): readonly string[] {
    return this.model.clearAll();
  }
}
