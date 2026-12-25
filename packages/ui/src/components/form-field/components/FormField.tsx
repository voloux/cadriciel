import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { UnicodeTextHelper, useMvcController } from "@voloux/ui/core";
import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import {
  DomInteractionController,
  FontWeightStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { FormFieldContext } from "../context/form_field_context.js";
import { FormFieldController } from "../controllers/form_field_controller.js";
import { runFormFieldValidation } from "../utils/run_form_field_validation.js";
import { FormFieldControl } from "./FormFieldControl.js";
import { FormFieldDescription } from "./FormFieldDescription.js";
import { FormFieldError } from "./FormFieldError.js";
import { FormFieldLabel } from "./FormFieldLabel.js";
import { FormFieldRoot } from "./FormFieldRoot.js";
import { FormFieldValidity } from "./FormFieldValidity.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FormFieldContextValue } from "../types/form_field_context_value.js";
import type { FormFieldProps } from "../types/form_field_props.js";
import type { FormFieldValidityState } from "../types/form_field_validity_state.js";
import type { FormFieldViewState } from "../types/form_field_view_state.js";

export function FormField(props: FormFieldProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const fieldId = props.fieldId ?? `vx-field-${generatedId}`;
  const rawValidationMode = props.validationMode ?? config.defaults.formField.validationMode;
  let validationMode: "onBlurThenChange" | "onSubmitThenChange" | "onChange" | "eager";
  if (rawValidationMode === "onBlur" || rawValidationMode === "onBlurThenChange") {
    validationMode = "onBlurThenChange";
  } else if (rawValidationMode === "onSubmit" || rawValidationMode === "onSubmitThenChange") {
    validationMode = "onSubmitThenChange";
  } else {
    validationMode = rawValidationMode;
  }

  const [touched, setTouched] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [hadVisibleError, setHadVisibleError] = useState(false);
  const [internalError, setInternalError] = useState<string | undefined>(undefined);
  const [hasScrubHandler, setHasScrubHandler] = useState(false);
  const scrubHandlerRef = useRef<
    | ((deltaPx: number, multipliers: { readonly shift: boolean; readonly alt: boolean }) => void)
    | null
  >(null);
  const labelScrubRef = useRef<{ readonly pointerId: number; lastX: number } | null>(null);
  const latestValueRef = useRef<unknown>(props.value);
  const validationSeqRef = useRef(0);

  useEffect(() => {
    latestValueRef.current = props.value;
  }, [props.value]);

  // A result that arrives after the field is gone no longer matters.
  useEffect(
    () => (): void => {
      validationSeqRef.current += 1;
    },
    [],
  );

  const { schema, validate, onValidityChange } = props;

  const executeValidation = useCallback(
    (nextValue: unknown, nativeValidity?: unknown): void => {
      const nativeMsgVal: unknown =
        typeof nativeValidity === "object" && nativeValidity !== null
          ? Reflect.get(nativeValidity, "validationMessage")
          : undefined;
      const nativeValidationMessage =
        typeof nativeMsgVal === "string" && nativeMsgVal.length > 0 ? nativeMsgVal : undefined;
      const seq = validationSeqRef.current + 1;
      validationSeqRef.current = seq;
      const run = async (): Promise<void> => {
        const message = await runFormFieldValidation({
          value: nextValue,
          schema,
          validate,
          nativeValidationMessage,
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
    [schema, validate],
  );

  useEffect(() => {
    if (validationMode === "eager" && (schema !== undefined || validate !== undefined)) {
      executeValidation(latestValueRef.current);
    }
  }, [executeValidation, props.value, schema, validate, validationMode]);

  const notifyBlur = useCallback(
    (value?: unknown, nativeValidity?: unknown): void => {
      const resolvedValue = value !== undefined ? value : latestValueRef.current;
      setTouched(true);
      if (
        validationMode === "onBlurThenChange" ||
        validationMode === "onChange" ||
        validationMode === "eager" ||
        submitted
      ) {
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
        validationMode === "eager" ||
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

  const resolvedError =
    (props.error !== undefined && props.error.length > 0 ? props.error : undefined) ??
    (props.serverError !== undefined && props.serverError.length > 0
      ? props.serverError
      : undefined) ??
    internalError;

  const resolvedCharacterCount =
    props.characterCount ??
    (props.text !== undefined ? UnicodeTextHelper.countGraphemes(props.text) : undefined);

  const [state, controller] = useMvcController<FormFieldViewState, FormFieldController>(
    () =>
      new FormFieldController({
        fieldId,
        label: props.label,
        hint: props.hint,
        error: resolvedError,
        required: props.required,
        disabled: props.disabled,
        characterCount: resolvedCharacterCount,
        maxCharacters: props.maxCharacters,
      }),
    (instance) => {
      instance.syncOptions({
        fieldId,
        label: props.label,
        hint: props.hint,
        error: resolvedError,
        required: props.required,
        disabled: props.disabled,
        characterCount: resolvedCharacterCount,
        maxCharacters: props.maxCharacters,
      });
    },
  );

  const shakeAnimation = useShakeOnInvalid(
    state.hasError,
    reducedMotion,
    config.motion.durationScale,
  );
  const errorCollapsible = useCollapsible({ open: state.hasError });
  const hintCollapsible = useCollapsible({ open: state.hasHint });

  const validity = useMemo<FormFieldValidityState>(
    () => ({
      valid: !state.hasError,
      invalid: state.hasError,
      touched,
      dirty,
      error: resolvedError,
      valueMissing: false,
      typeMismatch: false,
      patternMismatch: false,
      tooLong: state.maxCharacters !== undefined && state.characterCount > state.maxCharacters,
      tooShort: false,
      rangeUnderflow: false,
      rangeOverflow: false,
      stepMismatch: false,
      customError: state.hasError,
    }),
    [dirty, resolvedError, state.characterCount, state.hasError, state.maxCharacters, touched],
  );

  useEffect(() => {
    onValidityChange?.(validity);
  }, [onValidityChange, validity]);

  const contextValue = useMemo<FormFieldContextValue>(
    () => ({
      fieldId: state.fieldId,
      labelId: state.labelId,
      hintId: state.hintId,
      errorId: state.errorId,
      describedBy: state.describedBy,
      error: resolvedError,
      invalid: state.hasError,
      required: state.required,
      disabled: state.disabled,
      validity,
      notifyBlur,
      notifyChange,
      notifySubmit,
      registerScrubHandler,
      triggerScrubDelta,
      hasScrubHandler,
    }),
    [
      hasScrubHandler,
      notifyBlur,
      notifyChange,
      notifySubmit,
      registerScrubHandler,
      resolvedError,
      state.describedBy,
      state.disabled,
      state.errorId,
      state.fieldId,
      state.hasError,
      state.hintId,
      state.labelId,
      state.required,
      triggerScrubDelta,
      validity,
    ],
  );

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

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
  }, [tokens.spacing, props.style]);

  // Only the field's own text fades here: a disabled control already fades itself, and fading the
  // whole group on top of that would make it unreadable.
  const disabledOpacity = state.disabled ? config.interaction.disabledOpacity : undefined;

  const counterColor = FormFieldController.resolveCounterColor(
    state.characterCount,
    state.maxCharacters,
    schemeTokens.foregroundMuted,
    schemeTokens.ramps.warning.step11,
    schemeTokens.ramps.danger.step11,
  );
  const counterText = controller.formatCounterText();
  const canScrubLabel = hasScrubHandler && !state.disabled;

  return (
    <FormFieldContext value={contextValue}>
      <Box
        ariaDescribedBy={state.describedBy}
        ariaLabelledBy={state.labelId}
        role="group"
        style={rootStyle}
        testId={props.testId}
      >
        {state.hasLabel ? (
          <Box
            onLostPointerCapture={
              canScrubLabel
                ? (event) => {
                    const active = labelScrubRef.current;
                    if (active !== null) {
                      DomInteractionController.safeReleasePointerCapture(
                        event.currentTarget,
                        active.pointerId,
                      );
                      labelScrubRef.current = null;
                    }
                  }
                : undefined
            }
            onPointerCancel={
              canScrubLabel
                ? (event) => {
                    const active = labelScrubRef.current;
                    if (active !== null) {
                      DomInteractionController.safeReleasePointerCapture(
                        event.currentTarget,
                        active.pointerId,
                      );
                      labelScrubRef.current = null;
                    }
                  }
                : undefined
            }
            onPointerDown={
              canScrubLabel
                ? (event) => {
                    event.preventDefault();
                    const pointerId = event.pointerId ?? 1;
                    labelScrubRef.current = { pointerId, lastX: event.clientX };
                    DomInteractionController.safeSetPointerCapture(event.currentTarget, pointerId);
                  }
                : undefined
            }
            onPointerMove={
              canScrubLabel
                ? (event) => {
                    const active = labelScrubRef.current;
                    if (active === null) {
                      return;
                    }
                    const deltaPx = event.clientX - active.lastX;
                    if (deltaPx !== 0) {
                      active.lastX = event.clientX;
                      triggerScrubDelta(deltaPx, {
                        shift: "shiftKey" in event && event.shiftKey === true,
                        alt: "altKey" in event && event.altKey === true,
                      });
                    }
                  }
                : undefined
            }
            onPointerUp={
              canScrubLabel
                ? (event) => {
                    const active = labelScrubRef.current;
                    if (active !== null) {
                      DomInteractionController.safeReleasePointerCapture(
                        event.currentTarget,
                        active.pointerId,
                      );
                      labelScrubRef.current = null;
                    }
                  }
                : undefined
            }
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: tokens.spacing["1"] ?? 4,
              opacity: disabledOpacity,
              cursor: canScrubLabel ? "ew-resize" : undefined,
              touchAction: canScrubLabel ? "none" : undefined,
              userSelect: canScrubLabel ? "none" : undefined,
            }}
          >
            <TextPrimitive
              as="label"
              htmlFor={state.fieldId}
              id={state.labelId}
              style={{
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                color: state.hasError ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground,
                ...UiLabelStyleResolver.resolve(config),
              }}
            >
              {props.label}
              {state.required ? (
                <TextPrimitive
                  as="span"
                  ariaLabel="required"
                  style={{ color: schemeTokens.ramps.danger.step11, marginInlineStart: 2 }}
                >
                  *
                </TextPrimitive>
              ) : null}
            </TextPrimitive>
          </Box>
        ) : null}

        <Box
          style={{
            display: "flex",
            flexDirection: "column",
            width: "100%",
            animation: shakeAnimation,
          }}
        >
          {props.children}
        </Box>

        {errorCollapsible.isMounted || hintCollapsible.isMounted || state.hasCounter ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: tokens.spacing["2"] ?? 8,
              opacity: disabledOpacity,
            }}
          >
            <Box
              style={{
                display: "flex",
                flexDirection: "column",
                gap: tokens.spacing["0.5"] ?? 2,
                flexGrow: 1,
              }}
            >
              {errorCollapsible.isMounted ? (
                <Box
                  dataAttributes={errorCollapsible.dataAttributes}
                  style={{
                    display: "grid",
                    gridTemplateRows: errorCollapsible.isExpanded ? "1fr" : "0fr",
                    opacity: errorCollapsible.isExpanded ? 1 : 0,
                    transition: reducedMotion
                      ? "none"
                      : "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                  }}
                >
                  <Box style={{ overflow: "hidden", minHeight: 0 }}>
                    <TextPrimitive
                      as="p"
                      id={state.errorId}
                      role="alert"
                      style={{
                        margin: 0,
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                        color: schemeTokens.ramps.danger.step11,
                        textWrap: config.typography.textWrapBody,
                      }}
                    >
                      {resolvedError}
                    </TextPrimitive>
                  </Box>
                </Box>
              ) : null}
              {hintCollapsible.isMounted ? (
                <Box
                  dataAttributes={hintCollapsible.dataAttributes}
                  style={{
                    display: "grid",
                    gridTemplateRows: hintCollapsible.isExpanded ? "1fr" : "0fr",
                    opacity: hintCollapsible.isExpanded ? 1 : 0,
                    transition: reducedMotion
                      ? "none"
                      : "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                  }}
                >
                  <Box style={{ overflow: "hidden", minHeight: 0 }}>
                    <TextPrimitive
                      as="p"
                      id={state.hintId}
                      style={{
                        margin: 0,
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                        color: schemeTokens.foregroundMuted,
                        textWrap: config.typography.textWrapBody,
                      }}
                    >
                      {props.hint}
                    </TextPrimitive>
                  </Box>
                </Box>
              ) : null}
            </Box>
            {state.hasCounter ? (
              <TextPrimitive
                as="span"
                style={{
                  fontFamily,
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                  fontVariantNumeric: "tabular-nums",
                  color: counterColor,
                  transition: reducedMotion
                    ? undefined
                    : "color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                  whiteSpace: "nowrap",
                }}
                testId={props.testId !== undefined ? `${props.testId}-counter` : undefined}
              >
                {counterText}
              </TextPrimitive>
            ) : null}
          </Box>
        ) : null}
      </Box>
    </FormFieldContext>
  );
}

FormField.Root = FormFieldRoot;
FormField.Label = FormFieldLabel;
FormField.Control = FormFieldControl;
FormField.Description = FormFieldDescription;
FormField.Error = FormFieldError;
FormField.Validity = FormFieldValidity;
