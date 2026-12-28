import type { FormFieldValidationOptions } from "./form_field_validation_options.js";

/** One run of the checks of a field. */
export interface FormFieldCheck extends Pick<FormFieldValidationOptions, "schema" | "validate"> {
  readonly value: unknown;
  readonly nativeMessage: string | undefined;
}
