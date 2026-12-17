import type { ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FormFieldValidationMode } from "./form_field_validation_mode.js";
import type { FormFieldValidityState } from "./form_field_validity_state.js";
import type { StandardSchemaLike } from "./standard_schema_like.js";

export interface FormFieldProps {
  readonly fieldId?: string | undefined;
  readonly label?: string | undefined;
  readonly required?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
  readonly serverError?: string | undefined;
  readonly value?: unknown;
  readonly text?: string | undefined;
  readonly schema?: StandardSchemaLike | undefined;
  readonly validate?:
    | ((value: unknown) => string | null | undefined | Promise<string | null | undefined>)
    | undefined;
  readonly validationMode?: FormFieldValidationMode | undefined;
  readonly onValidityChange?: ((validity: FormFieldValidityState) => void) | undefined;
  readonly characterCount?: number | undefined;
  readonly maxCharacters?: number | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly children?: ReactNode | undefined;
}
