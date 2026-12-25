import type { FormFieldNativeFlags } from "./form_field_native_flags.js";

export interface FormFieldValidationState {
  readonly value: unknown;
  /** The visitor has been in the field and has left it. */
  readonly touched: boolean;
  readonly dirty: boolean;
  readonly submitted: boolean;
  /** From the first message on, every change is checked, so that a message never stays too long. */
  readonly hasShownError: boolean;
  readonly error: string | undefined;
  readonly nativeFlags: FormFieldNativeFlags;
}
