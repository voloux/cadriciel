import { useCallback, useContext, useId, useMemo, useState } from "react";

import { useReducedMotion } from "@voloux/motion";
import { Box, TextInputPrimitive, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { countTextWords } from "../utils/count-text-words.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";
import type { SurfaceInteractionState } from "@voloux/surface";

import type { TextAreaProps } from "../types/text-area-props.js";

function deriveTextAreaState(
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

function resolveCounterColor(
  length: number,
  maxLength: number | undefined,
  mutedColor: string,
  warningColor: string,
  dangerColor: string,
): string {
  if (maxLength === undefined || maxLength <= 0) {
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

export function TextArea(props: TextAreaProps): ReactElement {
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

  const currentValue = isControlled ? (props.value ?? "") : uncontrolledValue;
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isRequired = props.required === true || formField?.required === true;
  const inputId = props.id ?? formField?.fieldId ?? `vx-text-area-${generatedId}`;
  const describedBy = props.ariaDescribedBy ?? formField?.describedBy;

  const baseRows = Math.max(1, props.rows ?? 3);
  const maxRows = Math.max(baseRows, props.maxRows ?? 10);
  const computedRows = useMemo(() => {
    if (props.autoGrow !== true) {
      return baseRows;
    }
    const lineCount = currentValue.split("\n").length;
    return Math.min(maxRows, Math.max(baseRows, lineCount));
  }, [props.autoGrow, baseRows, maxRows, currentValue]);

  const surfaceState = deriveTextAreaState(isDisabled, isInvalid, focused, hovered);
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const animateAutoGrow =
    props.autoGrow === true && config.motion.layoutTransitions && !reducedMotion;
  const fontFamily = config.typography.fontFamily.sans.join(", ");
  const typo = tokens.typography.md;

  const { onChange, onSubmitShortcut, onFocus, onBlur } = props;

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
      readonly metaKey: boolean;
      readonly ctrlKey: boolean;
      readonly preventDefault: () => void;
    }): void => {
      if (isDisabled) {
        return;
      }
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        if (onSubmitShortcut !== undefined) {
          event.preventDefault();
          onSubmitShortcut(currentValue);
        }
      }
    },
    [isDisabled, onSubmitShortcut, currentValue],
  );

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

  const showCounter = props.maxLength !== undefined || props.countMode !== undefined;
  const countMode = props.countMode ?? "characters";
  const wordCount = countTextWords(currentValue);
  const charCount = currentValue.length;

  const counterLabel = useMemo(() => {
    const charPart =
      props.maxLength !== undefined
        ? `${String(charCount)}/${String(props.maxLength)}`
        : `${String(charCount)} chars`;
    const wordPart = `${String(wordCount)} ${wordCount === 1 ? "word" : "words"}`;
    if (countMode === "words") {
      return wordPart;
    }
    if (countMode === "both") {
      return `${wordPart} · ${charPart}`;
    }
    return charPart;
  }, [countMode, charCount, props.maxLength, wordCount]);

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
        radius={tokens.radii.md}
        state={surfaceState}
        style={{
          display: "flex",
          flexDirection: "column",
          padding: tokens.spacing["2.5"] ?? 10,
          width: "100%",
          boxSizing: "border-box",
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
          disabled={isDisabled}
          id={inputId}
          maxLength={props.maxLength}
          multiline
          name={props.name}
          onBlur={handleBlur}
          onChangeText={handleChangeText}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={props.placeholder}
          readOnly={isReadOnly}
          ref={props.ref}
          rows={computedRows}
          style={{
            width: "100%",
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: schemeTokens.foreground,
            fontFamily,
            fontSize: typo.fontSize,
            lineHeight: `${String(typo.lineHeight)}px`,
            height: props.autoGrow === true ? computedRows * typo.lineHeight : undefined,
            transition: animateAutoGrow
              ? "height var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
              : undefined,
            padding: 0,
            boxSizing: "border-box",
          }}
          testId={props.testId}
          value={currentValue}
        />
      </SurfaceFrame>

      {showCounter ? (
        <Box style={{ display: "flex", flexDirection: "row", justifyContent: "flex-end" }}>
          <TextPrimitive
            as="span"
            style={{
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              color: resolveCounterColor(
                charCount,
                props.maxLength,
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
            {counterLabel}
          </TextPrimitive>
        </Box>
      ) : null}
    </Box>
  );
}
