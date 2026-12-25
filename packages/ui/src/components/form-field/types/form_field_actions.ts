import type { FormFieldContextValue } from "./form_field_context_value.js";

/** What the parts of a field can tell it. */
export type FormFieldActions = {
  readonly [
    TName in
      | "notifyBlur"
      | "notifyChange"
      | "notifySubmit"
      | "registerScrubHandler"
      | "registerValue"
      | "triggerScrubDelta"
  ]: NonNullable<FormFieldContextValue[TName]>;
};
