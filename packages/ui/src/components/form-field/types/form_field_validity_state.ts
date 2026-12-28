import type { FormFieldNativeFlags } from "./form_field_native_flags.js";

export interface FormFieldValidityState extends FormFieldNativeFlags {
  readonly valid: boolean;
  readonly invalid: boolean;
  readonly touched: boolean;
  readonly dirty: boolean;
  readonly error: string | undefined;
}
