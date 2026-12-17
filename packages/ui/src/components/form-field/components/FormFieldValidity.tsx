import { useContext } from "react";

import { FormFieldContext } from "../context/form_field_context.js";

import type { ReactNode } from "react";

import type { FormFieldValidityProps } from "../types/form_field_validity_props.js";
import type { FormFieldValidityState } from "../types/form_field_validity_state.js";

export function FormFieldValidity(props: FormFieldValidityProps): ReactNode {
  const field = useContext(FormFieldContext);
  const state: FormFieldValidityState = field?.validity ?? {
    valid: true,
    invalid: false,
    touched: false,
    dirty: false,
    error: undefined,
    valueMissing: false,
    typeMismatch: false,
    patternMismatch: false,
    tooLong: false,
    tooShort: false,
    rangeUnderflow: false,
    rangeOverflow: false,
    stepMismatch: false,
    customError: false,
  };
  return props.children(state);
}
