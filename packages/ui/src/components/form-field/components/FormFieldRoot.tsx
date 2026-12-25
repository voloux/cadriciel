import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { Box } from "@voloux/ui/primitives";
import { useVolouxTokens } from "@voloux/ui/surface";

import { FormFieldContext } from "../context/form_field_context.js";
import { runFormFieldValidation } from "../utils/run_form_field_validation.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FormFieldContextValue } from "../types/form_field_context_value.js";
import type { FormFieldProps } from "../types/form_field_props.js";
import type { FormFieldValidityState } from "../types/form_field_validity_state.js";

export function FormFieldRoot(props: FormFieldProps): ReactElement {
  const tokens = useVolouxTokens();
  const generatedId = useId();
  const fieldId = props.fieldId ?? `vx-field-${generatedId}`;
  const labelId = `${fieldId}-label`;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;

  const validationMode = props.validationMode ?? "onBlurThenChange";
  const [touched, setTouched] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [hadVisibleError, setHadVisibleError] = useState(false);
  const [internalError, setInternalError] = useState<string | undefined>(undefined);
  const [nativeFlags, setNativeFlags] = useState({
    valueMissing: false,
    typeMismatch: false,
    patternMismatch: false,
    tooLong: false,
    tooShort: false,
    rangeUnderflow: false,
    rangeOverflow: false,
    stepMismatch: false,
    customError: false,
  });
  const [hasScrubHandler, setHasScrubHandler] = useState(false);
  const scrubHandlerRef = useRef<
    | ((deltaPx: number, multipliers: { readonly shift: boolean; readonly alt: boolean }) => void)
    | null
  >(null);
  const latestValueRef = useRef<unknown>(props.value);
  const validationSeqRef = useRef(0);

  useEffect(() => {
    latestValueRef.current = props.value;
  }, [props.value]);

  const { schema, validate, onValidityChange } = props;

  const extractNativeValidity = useCallback(
    (
      raw: unknown,
    ): { readonly message: string | undefined; readonly flags: typeof nativeFlags } => {
      const fallbackFlags = {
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
      if (typeof raw !== "object" || raw === null) {
        return { message: undefined, flags: fallbackFlags };
      }
      const messageVal: unknown = Reflect.get(raw, "validationMessage");
      const validityObj: unknown = "validity" in raw ? Reflect.get(raw, "validity") : raw;
      if (typeof validityObj !== "object" || validityObj === null) {
        return {
          message: typeof messageVal === "string" && messageVal.length > 0 ? messageVal : undefined,
          flags: fallbackFlags,
        };
      }
      const flags = {
        valueMissing: Reflect.get(validityObj, "valueMissing") === true,
        typeMismatch: Reflect.get(validityObj, "typeMismatch") === true,
        patternMismatch: Reflect.get(validityObj, "patternMismatch") === true,
        tooLong: Reflect.get(validityObj, "tooLong") === true,
        tooShort: Reflect.get(validityObj, "tooShort") === true,
        rangeUnderflow: Reflect.get(validityObj, "rangeUnderflow") === true,
        rangeOverflow: Reflect.get(validityObj, "rangeOverflow") === true,
        stepMismatch: Reflect.get(validityObj, "stepMismatch") === true,
        customError: Reflect.get(validityObj, "customError") === true,
      };
      return {
        message: typeof messageVal === "string" && messageVal.length > 0 ? messageVal : undefined,
        flags,
      };
    },
    [],
  );

  // A result that arrives after the field is gone no longer matters.
  useEffect(
    () => (): void => {
      validationSeqRef.current += 1;
    },
    [],
  );

  const executeValidation = useCallback(
    (nextValue: unknown, nativeValidity?: unknown): void => {
      const { message: nativeMessage, flags } = extractNativeValidity(nativeValidity);
      setNativeFlags(flags);
      const seq = validationSeqRef.current + 1;
      validationSeqRef.current = seq;
      const run = async (): Promise<void> => {
        const message = await runFormFieldValidation({
          value: nextValue,
          schema,
          validate,
          nativeValidationMessage: nativeMessage,
        });
        if (validationSeqRef.current === seq) {
          setInternalError(message);
          if (message !== undefined && message.length > 0) {
            setHadVisibleError(true);
          }
        }
      };
      void run();
    },
    [extractNativeValidity, schema, validate],
  );

  const notifyBlur = useCallback(
    (value?: unknown, nativeValidity?: unknown): void => {
      const resolvedValue = value !== undefined ? value : latestValueRef.current;
      setTouched(true);
      if (validationMode === "onBlurThenChange" || validationMode === "onChange" || submitted) {
        executeValidation(resolvedValue, nativeValidity);
      }
    },
    [executeValidation, submitted, validationMode],
  );

  const notifyChange = useCallback(
    (value?: unknown, nativeValidity?: unknown): void => {
      const resolvedValue = value !== undefined ? value : latestValueRef.current;
      latestValueRef.current = resolvedValue;
      setDirty(true);
      const shouldValidateOnChange =
        validationMode === "onChange" ||
        hadVisibleError ||
        (validationMode === "onBlurThenChange" && touched) ||
        (validationMode === "onSubmitThenChange" && submitted);
      if (shouldValidateOnChange) {
        executeValidation(resolvedValue, nativeValidity);
      }
    },
    [executeValidation, hadVisibleError, submitted, touched, validationMode],
  );

  const notifySubmit = useCallback(
    (value?: unknown): void => {
      const resolvedValue = value !== undefined ? value : latestValueRef.current;
      setSubmitted(true);
      setTouched(true);
      executeValidation(resolvedValue);
    },
    [executeValidation],
  );

  const registerScrubHandler = useCallback(
    (
      handler:
        | ((
            deltaPx: number,
            multipliers: { readonly shift: boolean; readonly alt: boolean },
          ) => void)
        | null,
    ): void => {
      scrubHandlerRef.current = handler;
      setHasScrubHandler(handler !== null);
    },
    [],
  );

  const triggerScrubDelta = useCallback(
    (deltaPx: number, multipliers: { readonly shift: boolean; readonly alt: boolean }): void => {
      scrubHandlerRef.current?.(deltaPx, multipliers);
    },
    [],
  );

  const activeError =
    (props.error !== undefined && props.error.length > 0 ? props.error : undefined) ??
    (props.serverError !== undefined && props.serverError.length > 0
      ? props.serverError
      : undefined) ??
    internalError;
  const isInvalid = activeError !== undefined && activeError.length > 0;
  const isDisabled = props.disabled === true;
  const isRequired = props.required === true;

  const validity = useMemo<FormFieldValidityState>(
    () => ({
      valid: !isInvalid,
      invalid: isInvalid,
      touched,
      dirty,
      error: activeError,
      ...nativeFlags,
      customError: nativeFlags.customError || isInvalid,
    }),
    [activeError, dirty, isInvalid, nativeFlags, touched],
  );

  useEffect(() => {
    onValidityChange?.(validity);
  }, [onValidityChange, validity]);

  const describedBy = isInvalid ? `${errorId} ${hintId}` : hintId;

  const contextValue = useMemo<FormFieldContextValue>(
    () => ({
      fieldId,
      labelId,
      hintId,
      errorId: isInvalid ? errorId : undefined,
      describedBy,
      error: activeError,
      invalid: isInvalid,
      required: isRequired,
      disabled: isDisabled,
      validity,
      notifyBlur,
      notifyChange,
      notifySubmit,
      registerScrubHandler,
      triggerScrubDelta,
      hasScrubHandler,
    }),
    [
      activeError,
      describedBy,
      errorId,
      fieldId,
      hasScrubHandler,
      hintId,
      isDisabled,
      isInvalid,
      isRequired,
      labelId,
      notifyBlur,
      notifyChange,
      notifySubmit,
      registerScrubHandler,
      triggerScrubDelta,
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
        role="group"
        style={rootStyle}
        testId={props.testId}
      >
        {props.children}
      </Box>
    </FormFieldContext>
  );
}
