import { BaseModel } from "@voloux/ui/core";

import { readNativeValidity } from "../utils/read_native_validity.js";

import type { FormFieldNativeFlags } from "../types/form_field_native_flags.js";
import type { FormFieldValidationState } from "../types/form_field_validation_state.js";

export class FormFieldValidationModel extends BaseModel<FormFieldValidationState> {
  static readonly #UNTOUCHED: Omit<FormFieldValidationState, "value"> = {
    touched: false,
    dirty: false,
    submitted: false,
    hasShownError: false,
    error: undefined,
    nativeFlags: readNativeValidity(undefined).flags,
  };

  constructor() {
    super({ ...FormFieldValidationModel.#UNTOUCHED, value: undefined });
  }

  /** Flags that say the same stay the same object, so that nobody hears of a change. */
  static #keepFlags(
    previous: FormFieldNativeFlags,
    next: FormFieldNativeFlags,
  ): FormFieldNativeFlags {
    const known = new Map(Object.entries({ ...previous }));
    const isSame = Object.entries({ ...next }).every(
      ([reason, flag]) => known.get(reason) === flag,
    );
    return isSame ? previous : next;
  }

  /** Takes the value that is in the field now, and tells whether it is another one. */
  acceptValue(value: unknown): boolean {
    const before = this.getState();
    this.syncStateSilent((prev) => ({ ...prev, value }));
    return this.getState() !== before;
  }

  markChanged(): void {
    this.updateState((prev) => ({ ...prev, dirty: true }));
  }

  markTouched(): void {
    this.updateState((prev) => ({ ...prev, touched: true }));
  }

  markSubmitted(): void {
    this.updateState((prev) => ({ ...prev, submitted: true, touched: true }));
  }

  applyResult(error: string | undefined, nativeFlags: FormFieldNativeFlags): void {
    this.updateState((prev) => ({
      ...prev,
      error,
      hasShownError: prev.hasShownError || error !== undefined,
      nativeFlags: FormFieldValidationModel.#keepFlags(prev.nativeFlags, nativeFlags),
    }));
  }

  /** Forgets everything except the value. */
  startOver(): void {
    this.updateState((prev) => ({ ...FormFieldValidationModel.#UNTOUCHED, value: prev.value }));
  }
}
