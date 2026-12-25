import type { FormFieldProps } from "./form_field_props.js";
import type { FormFieldValidationMode } from "./form_field_validation_mode.js";
import type { StandardSchemaLike } from "./standard_schema_like.js";

export interface FormFieldValidationOptions {
  readonly mode: FormFieldValidationMode;
  /** The `value` of the field. Without it, the value its control shows is checked. */
  readonly value: unknown;
  readonly schema: StandardSchemaLike | undefined;
  readonly validate: FormFieldProps["validate"];
}
