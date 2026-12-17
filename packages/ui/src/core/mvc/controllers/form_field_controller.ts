import { BaseController } from "./base_controller.js";

import type { FormFieldModel } from "../models/form_field_model.js";
import type { FormFieldState } from "../types/form_field_state.js";

export class FormFieldController<
  TValue,
  TModel extends FormFieldModel<TValue> = FormFieldModel<TValue>,
> extends BaseController<FormFieldState<TValue>, TModel> {
  #onChange: ((value: TValue) => void) | undefined;

  syncOptions(options: {
    readonly controlled: boolean;
    readonly value?: TValue | undefined;
    readonly disabled?: boolean | undefined;
    readonly readOnly?: boolean | undefined;
    readonly invalid?: boolean | undefined;
    readonly onChange?: ((value: TValue) => void) | undefined;
  }): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  commitValue(nextValue: TValue): void {
    const state = this.model.getState();
    if (state.disabled || state.readOnly) {
      return;
    }
    this.model.setValue(nextValue);
    this.#onChange?.(nextValue);
  }

  handleFocus(): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    this.model.setFocused(true);
  }

  handleBlur(): void {
    this.model.setFocused(false);
  }

  handleHoverIn(): void {
    const state = this.model.getState();
    if (!state.disabled) {
      this.model.setHovered(true);
    }
  }

  handleHoverOut(): void {
    this.model.setHovered(false);
  }

  clear(emptyValue: TValue): void {
    this.commitValue(emptyValue);
  }
}
