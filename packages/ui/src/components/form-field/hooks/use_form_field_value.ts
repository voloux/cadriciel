import { useContext, useEffect } from "react";

import { FormFieldContext } from "../context/form_field_context.js";

/**
 * For a control: tells the field around it which value it shows. It is unfinished while the visitor
 * is still entering it, for example while a text input has the focus or a thumb is dragged.
 */
export function useFormFieldValue(value: unknown, isUnfinished = false): void {
  const registerValue = useContext(FormFieldContext)?.registerValue;

  useEffect(() => {
    registerValue?.(value, isUnfinished);
  }, [isUnfinished, registerValue, value]);
}
