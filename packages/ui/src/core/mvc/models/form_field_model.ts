import { BaseModel } from "./base_model.js";

import type { FormFieldState } from "../types/form_field_state.js";

export class FormFieldModel<TValue> extends BaseModel<FormFieldState<TValue>> {
  constructor(initialValue: TValue, controlled = false) {
    super({
      value: initialValue,
      controlled,
      focused: false,
      hovered: false,
      dirty: false,
      touched: false,
      invalid: false,
      disabled: false,
      readOnly: false,
    });
  }

  syncExternal(options: {
    readonly controlled: boolean;
    readonly value?: TValue | undefined;
    readonly disabled?: boolean | undefined;
    readonly readOnly?: boolean | undefined;
    readonly invalid?: boolean | undefined;
  }): void {
    this.syncStateSilent((prev) => {
      const nextValue =
        options.controlled && options.value !== undefined ? options.value : prev.value;
      const nextDisabled = options.disabled === true;
      const nextReadOnly = options.readOnly === true;
      const nextInvalid = options.invalid === true;
      if (
        Object.is(prev.value, nextValue) &&
        prev.controlled === options.controlled &&
        prev.disabled === nextDisabled &&
        prev.readOnly === nextReadOnly &&
        prev.invalid === nextInvalid
      ) {
        return prev;
      }
      return {
        ...prev,
        value: nextValue,
        controlled: options.controlled,
        disabled: nextDisabled,
        readOnly: nextReadOnly,
        invalid: nextInvalid,
      };
    });
  }

  setValue(nextValue: TValue): void {
    this.updateState((prev) => {
      if (prev.disabled || prev.readOnly) {
        return prev;
      }
      if (prev.controlled) {
        return prev.dirty ? prev : { ...prev, dirty: true };
      }
      if (Object.is(prev.value, nextValue) && prev.dirty) {
        return prev;
      }
      return { ...prev, value: nextValue, dirty: true };
    });
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => {
      const touched = !focused ? true : prev.touched;
      if (prev.focused === focused && prev.touched === touched) {
        return prev;
      }
      return { ...prev, focused, touched };
    });
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => (prev.hovered === hovered ? prev : { ...prev, hovered }));
  }

  clear(emptyValue: TValue): void {
    this.setValue(emptyValue);
  }
}
