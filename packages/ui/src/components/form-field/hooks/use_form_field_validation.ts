import { useEffect, useMemo, useRef, useState } from "react";

import { UnicodeTextHelper, useMvcController } from "@voloux/ui/core";
import { useVolouxConfig } from "@voloux/ui/surface";

import { FormFieldValidationController } from "../controllers/form_field_validation_controller.js";

import type { FormFieldActions } from "../types/form_field_actions.js";
import type { FormFieldProps } from "../types/form_field_props.js";
import type { FormFieldScrubHandler } from "../types/form_field_scrub_handler.js";
import type { FormFieldValidationResult } from "../types/form_field_validation_result.js";
import type { FormFieldValidationState } from "../types/form_field_validation_state.js";
import type { FormFieldValidityState } from "../types/form_field_validity_state.js";

/** Everything that `FormField` and `FormField.Root` have in common except for what they draw. */
export function useFormFieldValidation(props: FormFieldProps): FormFieldValidationResult {
  const config = useVolouxConfig();
  const mode = props.validationMode ?? config.defaults.formField.validationMode;
  const { maxCharacters, onValidityChange, schema, validate, value } = props;
  const groupRef = useRef<unknown>(null);

  const options = { mode, schema, validate, value };
  const [state, controller] = useMvcController<
    FormFieldValidationState,
    FormFieldValidationController
  >(
    () => new FormFieldValidationController(options),
    (instance) => {
      instance.syncOptions(options);
    },
  );

  useEffect(() => {
    controller.settle();
  }, [controller, mode, schema, validate, value]);

  useEffect(() => controller.watchField(groupRef.current), [controller]);

  const scrubHandlerRef = useRef<FormFieldScrubHandler | null>(null);
  const [hasScrubHandler, setHasScrubHandler] = useState(false);

  const actions = useMemo<FormFieldActions>(
    () => ({
      notifyBlur: (nextValue, nativeValidity) => {
        controller.notifyBlur(nextValue, nativeValidity);
      },
      notifyChange: (nextValue, nativeValidity) => {
        controller.notifyChange(nextValue, nativeValidity);
      },
      notifySubmit: (nextValue) => {
        controller.notifySubmit(nextValue);
      },
      registerScrubHandler: (handler) => {
        scrubHandlerRef.current = handler;
        setHasScrubHandler(handler !== null);
      },
      registerValue: (nextValue, isUnfinished) => {
        controller.registerValue(nextValue, isUnfinished);
      },
      triggerScrubDelta: (deltaPx, multipliers) => {
        scrubHandlerRef.current?.(deltaPx, multipliers);
      },
    }),
    [controller],
  );

  const groupHandlers = useMemo<FormFieldValidationResult["groupHandlers"]>(
    () => ({
      onBlur: (event) => {
        controller.handleBlur(event);
      },
      onFocus: () => {
        controller.handleFocus();
      },
      onMouseDown: () => {
        controller.handlePress();
      },
    }),
    [controller],
  );

  const error =
    [props.error, props.serverError].find(
      (message) => message !== undefined && message.length > 0,
    ) ?? state.error;
  const isInvalid = error !== undefined;
  const characterCount =
    props.characterCount ??
    (props.text !== undefined ? UnicodeTextHelper.countGraphemes(props.text) : undefined);
  const isTooLong = maxCharacters !== undefined && (characterCount ?? 0) > maxCharacters;
  const { dirty, nativeFlags, touched } = state;

  const validity = useMemo<FormFieldValidityState>(
    () => ({
      ...nativeFlags,
      tooLong: nativeFlags.tooLong || isTooLong,
      customError: nativeFlags.customError || isInvalid,
      valid: !isInvalid,
      invalid: isInvalid,
      touched,
      dirty,
      error,
    }),
    [dirty, error, isInvalid, isTooLong, nativeFlags, touched],
  );

  useEffect(() => {
    onValidityChange?.(validity);
  }, [onValidityChange, validity]);

  return { actions, characterCount, error, groupHandlers, groupRef, hasScrubHandler, validity };
}
