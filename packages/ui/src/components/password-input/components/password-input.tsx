import { useCallback, useContext, useId, useMemo, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { mergeDescribedBy } from "../../form-field/utils/merge-described-by.js";
import { evaluatePasswordStrength } from "../utils/evaluate-password-strength.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { PasswordInputProps } from "../types/password-input-props.js";

const STRENGTH_SEGMENTS: ReadonlyArray<{ readonly id: string; readonly threshold: number }> = [
  { id: "segment-1", threshold: 1 },
  { id: "segment-2", threshold: 2 },
  { id: "segment-3", threshold: 3 },
  { id: "segment-4", threshold: 4 },
];

function derivePasswordState(
  disabled: boolean,
  invalid: boolean,
  focused: boolean,
  hovered: boolean,
): SurfaceInteractionState {
  if (disabled) {
    return "disabled";
  }
  if (focused) {
    return "focus";
  }
  if (invalid) {
    return "invalid";
  }
  if (hovered) {
    return "hover";
  }
  return "rest";
}

export function PasswordInput(props: PasswordInputProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const isControlled = props.value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(props.defaultValue ?? "");
  const [revealed, setRevealed] = useState(false);
  const [focused, setFocused] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const [hovered, setHovered] = useState(false);
  const [detectedCapsLock, setDetectedCapsLock] = useState(false);
  const [toggleHovered, setToggleHovered] = useState(false);
  const [toggleFocused, setToggleFocused] = useState(false);
  const [togglePressed, setTogglePressed] = useState(false);

  const currentValue = isControlled ? (props.value ?? "") : uncontrolledValue;
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  let inputRadius = tokens.radii.md;
  if (config.defaults.input.shape === "pill") {
    inputRadius = tokens.radii.full;
  } else if (config.defaults.input.shape === "sharp") {
    inputRadius = 0;
  }
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isRequired = props.required === true || formField?.required === true;
  const inputId = props.id ?? formField?.fieldId ?? `vx-password-input-${generatedId}`;
  const describedBy = mergeDescribedBy(props.ariaDescribedBy, formField?.describedBy);

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.4);

  const strength = useMemo(() => evaluatePasswordStrength(currentValue), [currentValue]);
  const surfaceState = derivePasswordState(isDisabled, isInvalid, focused, hovered);
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const showCapsLock =
    props.capsLockActive === true || (props.capsLockActive === undefined && detectedCapsLock);

  const { onChange, onSubmit, onFocus, onBlur } = props;

  const handleChangeText = useCallback(
    (nextValue: string): void => {
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      if (onChange !== undefined) {
        onChange(nextValue);
      }
    },
    [isControlled, onChange],
  );

  const handleKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly getModifierState?: ((key: string) => boolean) | undefined;
    }): void => {
      if (typeof event.getModifierState === "function") {
        setDetectedCapsLock(event.getModifierState("CapsLock"));
      }
    },
    [],
  );

  const handleToggleReveal = useCallback((): void => {
    if (!isDisabled) {
      setRevealed((prev) => !prev);
    }
  }, [isDisabled]);

  const handleFocus = useCallback((): void => {
    setFocused(true);
    if (onFocus !== undefined) {
      onFocus();
    }
  }, [onFocus]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    if (onBlur !== undefined) {
      onBlur();
    }
  }, [onBlur]);

  const handlePointerEnter = useCallback((): void => {
    if (!isDisabled) {
      setHovered(true);
    }
  }, [isDisabled]);

  const handlePointerLeave = useCallback((): void => {
    setHovered(false);
  }, []);

  const strengthFillColor = schemeTokens.ramps[strength.tone].step9;
  const strengthTextColor =
    strength.tone === "neutral"
      ? schemeTokens.foregroundMuted
      : schemeTokens.ramps[strength.tone].step11;

  const rootStyle = useMemo<PrimitiveStyle>(() => {
    const base: PrimitiveStyle = {
      position: "relative",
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

  const hasLabel = props.label !== undefined && props.label.length > 0;

  return (
    <Box
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={rootStyle}
      testId={props.testId !== undefined ? `${props.testId}-root` : undefined}
    >
      {hasLabel ? (
        <TextPrimitive
          as="label"
          htmlFor={inputId}
          style={{
            fontFamily,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
            fontWeight: resolveFontWeight(config.typography.weights.medium),
            color: isInvalid ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground,
          }}
        >
          {props.label}
        </TextPrimitive>
      ) : null}

      <SurfaceFrame
        emphasis={emphasis}
        focused={focused}
        invalid={isInvalid}
        radius={inputRadius}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.controlHeights.md,
          paddingInline: tokens.spacing["3"] ?? 12,
          gap: tokens.spacing["2"] ?? 8,
          width: "100%",
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
          animation: shakeAnimation,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <TextInputPrimitive
          ariaDescribedBy={describedBy}
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel}
          ariaRequired={isRequired ? true : undefined}
          autoComplete={props.autoComplete ?? "current-password"}
          disabled={isDisabled}
          id={inputId}
          inputType={revealed ? "text" : "password"}
          name={props.name}
          onBlur={handleBlur}
          onChangeText={handleChangeText}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          onSubmit={onSubmit}
          placeholder={props.placeholder}
          readOnly={isReadOnly}
          ref={props.ref}
          secureTextEntry={!revealed}
          style={{
            flexGrow: 1,
            width: "100%",
            minWidth: 0,
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: schemeTokens.foreground,
            fontFamily,
            fontSize: inputFontSize,
            lineHeight: `${String(inputLineHeight)}px`,
            padding: 0,
            boxSizing: "border-box",
          }}
          testId={props.testId}
          value={currentValue}
        />

        {showCapsLock ? (
          <TextPrimitive
            as="span"
            role="status"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              letterSpacing: "0.06em",
              color: schemeTokens.ramps.warning.step11,
              backgroundColor: schemeTokens.ramps.warning.step3,
              borderRadius: tokens.radii.full,
              paddingInline: tokens.spacing["2"] ?? 8,
              paddingBlock: 2,
              flexShrink: 0,
              animation: reducedMotion
                ? undefined
                : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-caps-lock` : undefined}
          >
            CAPS
          </TextPrimitive>
        ) : null}

        <PressablePrimitive
          ariaLabel="Show password"
          ariaPressed={revealed}
          disabled={isDisabled}
          onBlur={() => {
            setToggleFocused(false);
            setTogglePressed(false);
          }}
          onFocus={() => {
            setToggleFocused(shouldShowFocusRing());
          }}
          onHoverIn={() => {
            if (!isDisabled) {
              setToggleHovered(true);
            }
          }}
          onHoverOut={() => {
            setToggleHovered(false);
            setTogglePressed(false);
          }}
          onPress={handleToggleReveal}
          onPressIn={() => {
            if (!isDisabled) {
              setTogglePressed(true);
            }
          }}
          onPressOut={() => {
            setTogglePressed(false);
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 0,
            borderRadius: tokens.radii.sm,
            backgroundColor: toggleHovered ? schemeTokens.ramps.neutral.step3 : "transparent",
            color:
              toggleHovered || toggleFocused
                ? schemeTokens.foreground
                : schemeTokens.foregroundMuted,
            boxShadow: toggleFocused
              ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
              : undefined,
            outline: "none",
            cursor: isDisabled ? "not-allowed" : "pointer",
            padding: tokens.spacing["0.5"] ?? 2,
            flexShrink: 0,
            transform: togglePressed && !reducedMotion ? "scale(0.92)" : undefined,
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
          suppressDefaultFocusRing
          testId={props.testId !== undefined ? `${props.testId}-toggle` : undefined}
          type="button"
        >
          <Icon name={revealed ? "eye-slash" : "eye"} size={16} />
        </PressablePrimitive>
      </SurfaceFrame>

      {props.showStrengthMeter === true ? (
        <Box
          ariaLabel="Password strength"
          ariaValueMax={4}
          ariaValueMin={0}
          ariaValueNow={strength.score}
          ariaValueText={strength.label.length > 0 ? strength.label : "Empty"}
          role="meter"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["1"] ?? 4,
            width: "100%",
          }}
          testId={props.testId !== undefined ? `${props.testId}-strength` : undefined}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              gap: tokens.spacing["1"] ?? 4,
              width: "100%",
            }}
          >
            {STRENGTH_SEGMENTS.map((segment) => {
              const active = strength.score >= segment.threshold;
              return (
                <Box
                  key={segment.id}
                  style={{
                    flexGrow: 1,
                    height: 4,
                    borderRadius: tokens.radii.full,
                    backgroundColor: schemeTokens.borderSubtle,
                    overflow: "hidden",
                  }}
                >
                  <Box
                    style={{
                      width: active ? "100%" : "0%",
                      height: "100%",
                      borderRadius: tokens.radii.full,
                      backgroundColor: strengthFillColor,
                      transition: reducedMotion
                        ? undefined
                        : "width var(--vx-motion-duration-base) var(--vx-motion-ease-enter), background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
                    }}
                  />
                </Box>
              );
            })}
          </Box>
          {strength.label.length > 0 ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily,
                fontSize: tokens.typography.xs.fontSize,
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                color: strengthTextColor,
                transition: reducedMotion
                  ? undefined
                  : "color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
              }}
            >
              {strength.label}
            </TextPrimitive>
          ) : null}
        </Box>
      ) : null}
      {props.showStrengthMeter === true ? (
        // role="meter" is not a live region and its children are presentational, so the
        // rating a sighted user watches change needs its own polite announcement.
        <Box
          ariaLive="polite"
          role="status"
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            overflow: "hidden",
            opacity: 0,
            pointerEvents: "none",
          }}
          testId={props.testId !== undefined ? `${props.testId}-strength-live` : undefined}
        >
          <TextPrimitive as="span">
            {strength.label.length > 0 ? `Password strength: ${strength.label}` : ""}
          </TextPrimitive>
        </Box>
      ) : null}
    </Box>
  );
}
