import { useId, useMemo } from "react";

import { Box } from "@voloux/ui/primitives";
import { useVolouxTokens } from "@voloux/ui/surface";

import { FormFieldContext } from "../context/form_field_context.js";
import { useFormFieldValidation } from "../hooks/use_form_field_validation.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FormFieldContextValue } from "../types/form_field_context_value.js";
import type { FormFieldProps } from "../types/form_field_props.js";

export function FormFieldRoot(props: FormFieldProps): ReactElement {
  const tokens = useVolouxTokens();
  const generatedId = useId();
  const fieldId = props.fieldId ?? `vx-field-${generatedId}`;
  const labelId = `${fieldId}-label`;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;

  const { actions, error, groupHandlers, groupRef, hasScrubHandler, validity } =
    useFormFieldValidation(props);
  const isInvalid = validity.invalid;
  const isDisabled = props.disabled === true;
  const isRequired = props.required === true;

  const describedBy = isInvalid ? `${errorId} ${hintId}` : hintId;

  const contextValue = useMemo<FormFieldContextValue>(
    () => ({
      ...actions,
      fieldId,
      labelId,
      hintId,
      errorId: isInvalid ? errorId : undefined,
      describedBy,
      error,
      invalid: isInvalid,
      required: isRequired,
      disabled: isDisabled,
      validity,
      hasScrubHandler,
    }),
    [
      actions,
      describedBy,
      error,
      errorId,
      fieldId,
      hasScrubHandler,
      hintId,
      isDisabled,
      isInvalid,
      isRequired,
      labelId,
      validity,
    ],
  );

  const rootStyle = useMemo<PrimitiveStyle>(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["1.5"] ?? 6,
      width: "100%",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style, tokens.spacing]);

  return (
    <FormFieldContext value={contextValue}>
      <Box
        ariaDescribedBy={describedBy}
        ariaLabelledBy={labelId}
        onBlur={groupHandlers.onBlur}
        onFocus={groupHandlers.onFocus}
        onMouseDown={groupHandlers.onMouseDown}
        ref={groupRef}
        role="group"
        style={rootStyle}
        testId={props.testId}
      >
        {props.children}
      </Box>
    </FormFieldContext>
  );
}
