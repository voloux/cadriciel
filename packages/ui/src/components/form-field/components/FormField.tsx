import { useId, useMemo, useRef } from "react";

import { NestedEventGuard, useMvcController } from "@voloux/ui/core";
import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, DragOwnershipController, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import {
  DomInteractionController,
  FoldStyleResolver,
  FontWeightStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { FormFieldContext } from "../context/form_field_context.js";
import { FormFieldController } from "../controllers/form_field_controller.js";
import { useFormFieldValidation } from "../hooks/use_form_field_validation.js";
import { useLastContent } from "../hooks/use_last_content.js";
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
  const labelScrubRef = useRef<{ readonly pointerId: number; lastX: number } | null>(null);
  const { actions, characterCount, error, groupHandlers, groupRef, hasScrubHandler, validity } =
    useFormFieldValidation(props);
  const { triggerScrubDelta } = actions;

  const [state, controller] = useMvcController<FormFieldViewState, FormFieldController>(
    () =>
      new FormFieldController({
        fieldId,
        label: props.label,
        hint: props.hint,
        error,
        required: props.required,
        disabled: props.disabled,
        characterCount,
        maxCharacters: props.maxCharacters,
      }),
    (instance) => {
      instance.syncOptions({
        fieldId,
        label: props.label,
        hint: props.hint,
        error,
        required: props.required,
        disabled: props.disabled,
        characterCount,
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

  const shownError = useLastContent(error);

  const contextValue = useMemo<FormFieldContextValue>(
    () => ({
      ...actions,
      fieldId: state.fieldId,
      labelId: state.labelId,
      hintId: state.hintId,
      errorId: state.errorId,
      describedBy: state.describedBy,
      error,
      invalid: state.hasError,
      required: state.required,
      disabled: state.disabled,
      validity,
      hasScrubHandler,
    }),
    [
      actions,
      error,
      hasScrubHandler,
      state.describedBy,
      state.disabled,
      state.errorId,
      state.fieldId,
      state.hasError,
      state.hintId,
      state.labelId,
      state.required,
      validity,
    ],
  );

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const gap = tokens.spacing["1.5"] ?? 6;
  // The space around the message folds away together with it, so that nothing jumps at the end.
  const hasLastingText = hintCollapsible.isMounted || state.hasCounter;

  const rootStyle = useMemo<PrimitiveStyle>(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap,
      width: "100%",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [gap, props.style]);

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
        onBlur={groupHandlers.onBlur}
        onFocus={groupHandlers.onFocus}
        onMouseDown={groupHandlers.onMouseDown}
        ref={groupRef}
        role="group"
        style={rootStyle}
        testId={props.testId}
      >
        {state.hasLabel ? (
          <Box
            dataAttributes={canScrubLabel ? NestedEventGuard.PRESS_AREA : undefined}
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
                    if (DragOwnershipController.isSecondaryPress(event)) {
                      return;
                    }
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

        {errorCollapsible.isMounted || hasLastingText ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: tokens.spacing["2"] ?? 8,
              marginBlockStart: hasLastingText ? undefined : -gap,
              opacity: disabledOpacity,
            }}
          >
            <Box style={{ display: "flex", flexDirection: "column", flexGrow: 1 }}>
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
                  <Box style={FoldStyleResolver.resolveInner(errorCollapsible.isSettled)}>
                    <TextPrimitive
                      as="p"
                      id={state.errorId}
                      role="alert"
                      style={{
                        margin: 0,
                        paddingBlockStart: hasLastingText ? undefined : gap,
                        paddingBlockEnd: hintCollapsible.isMounted
                          ? (tokens.spacing["0.5"] ?? 2)
                          : undefined,
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                        color: schemeTokens.ramps.danger.step11,
                        textWrap: config.typography.textWrapBody,
                      }}
                    >
                      {shownError}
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
                  <Box style={FoldStyleResolver.resolveInner(hintCollapsible.isSettled)}>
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
