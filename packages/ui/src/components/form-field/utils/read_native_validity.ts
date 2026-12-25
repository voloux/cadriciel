import { readProperty } from "./read_property.js";

import type { FormFieldNativeValidity } from "../types/form_field_native_validity.js";

/** Reads what a native control, or its `validity`, says about its value. */
export function readNativeValidity(source: unknown): FormFieldNativeValidity {
  const message = readProperty(source, "validationMessage");
  const validity = readProperty(source, "validity") ?? source;
  const has = (reason: string): boolean => readProperty(validity, reason) === true;

  return {
    message: typeof message === "string" && message.length > 0 ? message : undefined,
    flags: {
      valueMissing: has("valueMissing"),
      typeMismatch: has("typeMismatch"),
      patternMismatch: has("patternMismatch"),
      tooLong: has("tooLong"),
      tooShort: has("tooShort"),
      rangeUnderflow: has("rangeUnderflow"),
      rangeOverflow: has("rangeOverflow"),
      stepMismatch: has("stepMismatch"),
      customError: has("customError"),
    },
  };
}
