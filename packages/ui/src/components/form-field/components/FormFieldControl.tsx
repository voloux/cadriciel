import { isValidElement, useCallback, useContext } from "react";

import { Box, SlotPrimitive } from "@voloux/ui/primitives";

import { FormFieldContext } from "../context/form_field_context.js";

import type { ReactElement } from "react";

import type { FormFieldControlProps } from "../types/form_field_control_props.js";

export function FormFieldControl(props: FormFieldControlProps): ReactElement {
  const field = useContext(FormFieldContext);

  const handleBlur = useCallback(
    (event: unknown): void => {
      if (field?.notifyBlur === undefined) {
        return;
      }
      const target: unknown =
        typeof event === "object" && event !== null ? Reflect.get(event, "target") : undefined;
      const value: unknown =
        typeof target === "object" && target !== null ? Reflect.get(target, "value") : undefined;
      field.notifyBlur(value, target);
    },
    [field],
  );

  const handleChange = useCallback(
    (event: unknown): void => {
      if (field?.notifyChange === undefined) {
        return;
      }
      const target: unknown =
        typeof event === "object" && event !== null ? Reflect.get(event, "target") : undefined;
      const value: unknown =
        typeof target === "object" && target !== null ? Reflect.get(target, "value") : undefined;
      field.notifyChange(value, target);
    },
    [field],
  );

  if (field === undefined || !isValidElement(props.children)) {
    return (
      <Box style={{ display: "flex", flexDirection: "column", width: "100%" }}>
        {props.children}
      </Box>
    );
  }

  return (
    <SlotPrimitive
      slotProps={{
        id: field.fieldId,
        "aria-describedby": field.describedBy,
        "aria-errormessage": field.errorId,
        "aria-invalid": field.invalid ? true : undefined,
        "aria-required": field.required ? true : undefined,
        disabled: field.disabled ? true : undefined,
        onBlur: handleBlur,
        onChange: handleChange,
      }}
    >
      {props.children}
    </SlotPrimitive>
  );
}
