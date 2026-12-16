import { useCallback, useContext, useId, useMemo, useRef, useState } from "react";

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
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { renderTextSlot } from "../../../utils/render-text-slot.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { mergeDescribedBy } from "../../form-field/utils/merge-described-by.js";
import { resolveTextFieldMetrics } from "../styles/resolve-text-field-metrics.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { TextFieldProps } from "../types/text-field-props.js";

function deriveInputState(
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

function resolveCounterToneColor(
  length: number,
  maxLength: number,
  mutedColor: string,
  warningColor: string,
  dangerColor: string,
): string {
  if (maxLength <= 0) {
    return mutedColor;
  }
  const ratio = length / maxLength;
  if (ratio >= 1) {
    return dangerColor;
  }
  if (ratio >= 0.85) {
    return warningColor;
  }
  return mutedColor;
}

export function TextField(props: TextFieldProps): ReactElement {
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
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [clearHovered, setClearHovered] = useState(false);
  const [clearFocused, setClearFocused] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const currentValue = isControlled ? (props.value ?? "") : uncontrolledValue;
  const size = props.size ?? "md";
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isRequired = props.required === true || formField?.required === true;
  const inputId = props.id ?? formField?.fieldId ?? `vx-text-field-${generatedId}`;
  const describedBy = mergeDescribedBy(props.ariaDescribedBy, formField?.describedBy);
  const labelMode = props.labelMode ?? "static";
  const hasLabel = props.label !== undefined && props.label.length > 0;
  const isFloating = labelMode === "floating" && hasLabel;
  const isFloated =
    focused ||
    currentValue.length > 0 ||
    (props.placeholder !== undefined && props.placeholder.length > 0);

  const metrics = useMemo(
    () =>
      resolveTextFieldMetrics(
        tokens,
        size,
        config.typography.baseSize,
        config.defaults.input.shape,
      ),
    [tokens, size, config.typography.baseSize, config.defaults.input.shape],
  );
  const surfaceState = deriveInputState(isDisabled, isInvalid, focused, hovered);
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const floatingLabelTransition = reducedMotion
    ? undefined
    : "top var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), font-size var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const { onChange, onClear, onFocus, onBlur, onSubmit } = props;

  const handleChangeText = useCallback(
    (nextValue: string): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      if (onChange !== undefined) {
        onChange(nextValue);
      }
    },
    [isDisabled, isReadOnly, isControlled, onChange],
  );

  const inputNodeRef = useRef<unknown>(null);
  const { ref: forwardedRef } = props;
  const assignInputRef = useCallback(
    (node: unknown): void => {
      inputNodeRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const handleClear = useCallback((): void => {
    if (isDisabled || isReadOnly) {
      return;
    }
    if (!isControlled) {
      setUncontrolledValue("");
    }
    if (onChange !== undefined) {
      onChange("");
    }
    if (onClear !== undefined) {
      onClear();
    }
    // The clear button unmounts once the value is empty; without this, keyboard focus
    // would fall back to <body>.
    focusDomElement(inputNodeRef.current);
  }, [isDisabled, isReadOnly, isControlled, onChange, onClear]);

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

  const showClearButton =
    props.clearable === true && currentValue.length > 0 && !isDisabled && !isReadOnly;
  const maxLength = props.maxLength;
  const showCounter = maxLength !== undefined && props.showCharacterCount !== false;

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

  const inputStyle = useMemo<PrimitiveStyle>(
    () => ({
      flexGrow: 1,
      width: "100%",
      minWidth: 0,
      borderWidth: 0,
      outline: "none",
      backgroundColor: "transparent",
      color: schemeTokens.foreground,
      fontFamily,
      fontSize: metrics.fontSize,
      lineHeight: `${String(metrics.lineHeight)}px`,
      paddingTop: isFloating ? 16 : 0,
      paddingBottom: isFloating ? 4 : 0,
      paddingInline: 0,
      boxSizing: "border-box",
    }),
    [schemeTokens.foreground, fontFamily, metrics.fontSize, metrics.lineHeight, isFloating],
  );

  return (
    <Box
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={rootStyle}
      testId={props.testId !== undefined ? `${props.testId}-root` : undefined}
    >
      {hasLabel && !isFloating ? (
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
        radius={metrics.radius}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          position: "relative",
          minHeight: isFloating ? Math.max(48, metrics.height + 8) : metrics.height,
          paddingInline: metrics.paddingInline,
          gap: metrics.gap,
          width: "100%",
          boxSizing: "border-box",
          borderWidth: isBorderless ? 0 : undefined,
          animation: shakeAnimation,
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        {props.prefix !== undefined ? (
          <Box
            style={{
              display: "inline-flex",
              alignItems: "center",
              flexShrink: 0,
              color: schemeTokens.foregroundMuted,
            }}
          >
            {renderTextSlot(props.prefix, { color: schemeTokens.foregroundMuted })}
          </Box>
        ) : null}

        <Box
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            flexGrow: 1,
            minWidth: 0,
          }}
        >
          {isFloating ? (
            <TextPrimitive
              as="label"
              htmlFor={inputId}
              style={{
                position: "absolute",
                insetInlineStart: 0,
                top: isFloated ? 2 : "50%",
                transform: isFloated ? "translateY(0)" : "translateY(-50%)",
                fontFamily,
                fontSize: isFloated ? tokens.typography.xs.fontSize : metrics.fontSize,
                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                fontWeight: resolveFontWeight(config.typography.weights.medium),
                color: isInvalid ? schemeTokens.ramps.danger.step11 : schemeTokens.foregroundMuted,
                pointerEvents: "none",
                transition: floatingLabelTransition,
              }}
            >
              {props.label}
            </TextPrimitive>
          ) : null}

          <TextInputPrimitive
            ariaDescribedBy={describedBy}
            ariaInvalid={isInvalid ? true : undefined}
            ariaLabel={props.ariaLabel}
            ariaRequired={isRequired ? true : undefined}
            autoComplete={props.autoComplete}
            disabled={isDisabled}
            id={inputId}
            inputMode={props.inputMode}
            inputType={props.inputType ?? "text"}
            maxLength={props.maxLength}
            name={props.name}
            onBlur={handleBlur}
            onChangeText={handleChangeText}
            onFocus={handleFocus}
            onSubmit={onSubmit}
            placeholder={props.placeholder}
            readOnly={isReadOnly}
            ref={assignInputRef}
            style={inputStyle}
            testId={props.testId}
            value={currentValue}
          />
        </Box>

        {showClearButton ? (
          <PressablePrimitive
            ariaLabel={props.clearLabel ?? "Clear input"}
            onBlur={() => {
              setClearFocused(false);
            }}
            onFocus={() => {
              setClearFocused(shouldShowFocusRing());
            }}
            onHoverIn={() => {
              setClearHovered(true);
            }}
            onHoverOut={() => {
              setClearHovered(false);
            }}
            onPress={handleClear}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 22,
              height: 22,
              flexShrink: 0,
              borderWidth: 0,
              borderRadius: tokens.radii.full,
              backgroundColor: clearHovered ? schemeTokens.ramps.neutral.step3 : "transparent",
              color:
                clearHovered || clearFocused
                  ? schemeTokens.foreground
                  : schemeTokens.foregroundMuted,
              boxShadow: clearFocused
                ? resolveFocusRingShadow(config.interaction.focusRing, schemeTokens)
                : undefined,
              outline: "none",
              cursor: "pointer",
              padding: 0,
              animation: reducedMotion
                ? undefined
                : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              transition: reducedMotion
                ? undefined
                : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            }}
            suppressDefaultFocusRing
            testId={props.testId !== undefined ? `${props.testId}-clear` : undefined}
            type="button"
          >
            <Icon name="x-lg" size={12} />
          </PressablePrimitive>
        ) : null}

        {props.suffix !== undefined ? (
          <Box
            style={{
              display: "inline-flex",
              alignItems: "center",
              flexShrink: 0,
              color: schemeTokens.foregroundMuted,
            }}
          >
            {renderTextSlot(props.suffix, { color: schemeTokens.foregroundMuted })}
          </Box>
        ) : null}
      </SurfaceFrame>

      {showCounter ? (
        <Box style={{ display: "flex", flexDirection: "row", justifyContent: "flex-end" }}>
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              fontVariantNumeric: "tabular-nums",
              color: resolveCounterToneColor(
                currentValue.length,
                maxLength,
                schemeTokens.foregroundMuted,
                schemeTokens.ramps.warning.step11,
                schemeTokens.ramps.danger.step11,
              ),
              transition: reducedMotion
                ? undefined
                : "color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
            }}
            testId={props.testId !== undefined ? `${props.testId}-counter` : undefined}
          >
            {`${String(currentValue.length)}/${String(maxLength)}`}
          </TextPrimitive>
        </Box>
      ) : null}
    </Box>
  );
}
