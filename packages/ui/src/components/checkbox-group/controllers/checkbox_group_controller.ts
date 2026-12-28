import { BaseController, SelectionController } from "@voloux/ui/core";

import { CheckboxGroupModel } from "../models/checkbox_group_model.js";

import type { CheckboxGroupOptionDescriptor } from "../types/checkbox_group_option_descriptor.js";
import type { CheckboxGroupState } from "../types/checkbox_group_state.js";
import type { CheckboxGroupSyncOptions } from "../types/checkbox_group_sync_options.js";

export class CheckboxGroupController extends BaseController<
  CheckboxGroupState,
  CheckboxGroupModel
> {
  #onChange: ((values: readonly string[]) => void) | undefined;

  constructor(
    modelOrOptions:
      | CheckboxGroupModel
      | {
          readonly options: readonly CheckboxGroupOptionDescriptor[];
          readonly initialValues?: readonly string[] | undefined;
          readonly controlled?: boolean | undefined;
          readonly min?: number | undefined;
          readonly max?: number | undefined;
          readonly disabled?: boolean | undefined;
        },
  ) {
    super(
      modelOrOptions instanceof CheckboxGroupModel
        ? modelOrOptions
        : new CheckboxGroupModel(modelOrOptions),
    );
  }

  syncOptions(options: CheckboxGroupSyncOptions): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  toggleOption(optionValue: string): readonly string[] | null {
    if (this.model.getState().disabled) {
      return null;
    }
    const selection = new SelectionController(this.model.createSelectionModel());
    return this.#commitEnabledValues(selection.toggle(optionValue));
  }

  toggleSelectAll(): readonly string[] | null {
    if (this.model.getState().disabled) {
      return null;
    }
    const selection = new SelectionController(this.model.createSelectionModel());
    return this.#commitEnabledValues(
      selection.getSelectAllState() === "checked" ? selection.clearAll() : selection.selectAll(),
    );
  }

  #commitEnabledValues(nextEnabled: readonly string[]): readonly string[] {
    const nextValues = this.model.resolveNextValues(nextEnabled);
    // A press that `min` or `max` forbids changes nothing, so there is nothing to report.
    if (nextValues !== this.model.getState().values) {
      this.model.commitValues(nextValues);
      this.#onChange?.(nextValues);
    }
    return nextValues;
  }
}
