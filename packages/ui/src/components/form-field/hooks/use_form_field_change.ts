import { useCallback, useContext } from "react";

import { FormFieldContext } from "../context/form_field_context.js";

/**
 * For a control: replaces its change callback. The returned function calls the one of the app and
 * tells the field around the control that the visitor changed the value.
 */
export function useFormFieldChange<TArguments extends readonly unknown[]>(
  onChange: ((...args: TArguments) => void) | undefined,
): (...args: TArguments) => void {
  const notifyChange = useContext(FormFieldContext)?.notifyChange;

  return useCallback(
    (...args: TArguments): void => {
      onChange?.(...args);
      notifyChange?.(args[0]);
    },
    [notifyChange, onChange],
  );
}
