import type { FormFieldNativeFlags } from "./form_field_native_flags.js";

export interface FormFieldNativeValidity {
  readonly message: string | undefined;
  readonly flags: FormFieldNativeFlags;
}
