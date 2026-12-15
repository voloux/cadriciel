import { useId, useMemo } from "react";

import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../context/form-field-context.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { FormFieldContextValue } from "../types/form-field-context-value.js";
import type { FormFieldProps } from "../types/form-field-props.js";

function resolveCounterColor(
  characterCount: number,
  maxCharacters: number | undefined,
  mutedColor: string,
  warningColor: string,
  dangerColor: string,
): string {
  if (maxCharacters === undefined || maxCharacters <= 0) {
    return mutedColor;
  }
  const ratio = characterCount / maxCharacters;
  if (ratio >= 1) {
    return dangerColor;
  }
  if (ratio >= 0.85) {
    return warningColor;
  }
  return mutedColor;
}

export function FormField(props: FormFieldProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const fieldId = props.fieldId ?? `vx-field-${generatedId}`;
  const hasLabel = props.label !== undefined && props.label.length > 0;
  const hasHint = props.hint !== undefined && props.hint.length > 0;
  const hasError = props.error !== undefined && props.error.length > 0;
  const hasCounter = props.characterCount !== undefined || props.maxCharacters !== undefined;
  const isRequired = props.required === true;
  const isDisabled = props.disabled === true;
  const shakeAnimation = useShakeOnInvalid(hasError, reducedMotion, config.motion.durationScale);
  const errorCollapsible = useCollapsible({ open: hasError });
  const hintCollapsible = useCollapsible({ open: hasHint });

  const labelId = hasLabel ? `${fieldId}-label` : undefined;
  const hintId = hasHint ? `${fieldId}-hint` : undefined;
  const errorId = hasError ? `${fieldId}-error` : undefined;

  const describedBy = useMemo(() => {
    const ids: string[] = [];
    if (errorId !== undefined) {
      ids.push(errorId);
    }
    if (hintId !== undefined) {
      ids.push(hintId);
    }
    return ids.length > 0 ? ids.join(" ") : undefined;
  }, [errorId, hintId]);

  const contextValue = useMemo<FormFieldContextValue>(
    () => ({
      fieldId,
      labelId,
      describedBy,
      invalid: hasError,
      required: isRequired,
      disabled: isDisabled,
    }),
    [fieldId, labelId, describedBy, hasError, isRequired, isDisabled],
  );

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const rootStyle = useMemo<PrimitiveStyle>(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["1.5"] ?? 6,
      width: "100%",
      boxSizing: "border-box",
      opacity: isDisabled ? 0.6 : 1,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, isDisabled, props.style]);

  const count = props.characterCount ?? 0;
  const counterColor = resolveCounterColor(
    count,
    props.maxCharacters,
    schemeTokens.foregroundMuted,
    schemeTokens.ramps.warning.step11,
    schemeTokens.ramps.danger.step11,
  );
  const counterText =
    props.maxCharacters !== undefined
      ? `${String(count)}/${String(props.maxCharacters)}`
      : String(count);

  return (
    <FormFieldContext value={contextValue}>
      <Box
        ariaDescribedBy={describedBy}
        ariaLabelledBy={labelId}
        style={rootStyle}
        testId={props.testId}
      >
        {hasLabel ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: tokens.spacing["1"] ?? 4,
            }}
          >
            <TextPrimitive
              as="label"
              htmlFor={fieldId}
              id={labelId}
              style={{
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: hasError ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground,
                textTransform:
                  config.typography.uiTransform === "uppercase" ? "uppercase" : undefined,
                letterSpacing: config.typography.uiTransform === "uppercase" ? "0.04em" : undefined,
              }}
            >
              {props.label}
              {isRequired ? (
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
          ariaDescribedBy={describedBy}
          ariaLabelledBy={labelId}
          style={{
            display: "flex",
            flexDirection: "column",
            width: "100%",
            animation: shakeAnimation,
          }}
        >
          {props.children}
        </Box>

        {errorCollapsible.isMounted || hintCollapsible.isMounted || hasCounter ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: tokens.spacing["2"] ?? 8,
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
                      id={errorId}
                      role="alert"
                      style={{
                        margin: 0,
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                        color: schemeTokens.ramps.danger.step11,
                      }}
                    >
                      {props.error}
                    </TextPrimitive>
                  </Box>
                </Box>
              ) : null}
              {hintCollapsible.isMounted ? (
                <Box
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
                      id={hintId}
                      style={{
                        margin: 0,
                        fontFamily,
                        fontSize: tokens.typography.xs.fontSize,
                        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                        color: schemeTokens.foregroundMuted,
                      }}
                    >
                      {props.hint}
                    </TextPrimitive>
                  </Box>
                </Box>
              ) : null}
            </Box>
            {hasCounter ? (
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
