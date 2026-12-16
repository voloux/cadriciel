import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, TextInputPrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useDoubleTap } from "../../../hooks/use-double-tap.js";
import { useResizeHandle } from "../../../hooks/use-resize-handle.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { FormFieldContext } from "../../form-field/context/form-field-context.js";
import { mergeDescribedBy } from "../../form-field/utils/merge-described-by.js";
import { countTextWords } from "../utils/count-text-words.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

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
  const [customHeight, setCustomHeight] = useState<number | null>(null);
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const tactile = useTactileFeedback();

  const currentValue = isControlled ? (props.value ?? "") : uncontrolledValue;
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  let inputRadius = tokens.radii.md;
  if (config.defaults.input.shape === "pill") {
    inputRadius = tokens.radii.xl;
  } else if (config.defaults.input.shape === "sharp") {
    inputRadius = 0;
  }
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isRequired = props.required === true || formField?.required === true;
  const inputId = props.id ?? formField?.fieldId ?? `vx-text-area-${generatedId}`;
  const describedBy = mergeDescribedBy(props.ariaDescribedBy, formField?.describedBy);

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
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const animateAutoGrow =
    props.autoGrow === true && config.motion.layoutTransitions && !reducedMotion;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.45);

  const { onChange, onSubmitShortcut, onFocus, onBlur } = props;
  const prevInvalidRef = useRef(isInvalid);

  useEffect(() => {
    if (isInvalid && !prevInvalidRef.current) {
      tactile.trigger("warningError");
    }
    prevInvalidRef.current = isInvalid;
  }, [isInvalid, tactile]);

  const resizable = props.resizable ?? "none";
  const canResize =
    props.autoGrow !== true &&
    resizable !== "none" &&
    !isDisabled &&
    config.interaction.resizing.enabled;
  const defaultHeight = Math.max(48, baseRows * inputLineHeight);
  const activeHeight = customHeight ?? defaultHeight;

  const verticalResize = useResizeHandle({
    orientation: "vertical",
    size: activeHeight,
    defaultSize: defaultHeight,
    minSize: Math.max(48, inputLineHeight * 2),
    maxSize: 640,
    enabled: canResize,
    onSizeChange: (nextSize) => {
      setCustomHeight(nextSize);
    },
  });

  const horizontalResize = useResizeHandle({
    orientation: "horizontal",
    size: customWidth ?? 320,
    defaultSize: 320,
    minSize: 160,
    maxSize: 960,
    enabled: canResize && resizable === "both",
    onSizeChange: (nextSize) => {
      setCustomWidth(nextSize);
    },
  });

  const resizeDoubleTap = useDoubleTap({
    enabled: canResize && config.interaction.resizing.doubleClickReset,
    onDoubleTap: () => {
      verticalResize.handlers.onDoubleClick();
      setCustomHeight(null);
      if (resizable === "both") {
        setCustomWidth(null);
      }
    },
  });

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

  const handleKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly metaKey: boolean;
      readonly ctrlKey: boolean;
      readonly preventDefault: () => void;
    }): void => {
      if (isDisabled || isReadOnly) {
        return;
      }
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        if (onSubmitShortcut !== undefined) {
          event.preventDefault();
          tactile.trigger("impactLight");
          onSubmitShortcut(currentValue);
        }
      }
    },
    [isDisabled, isReadOnly, onSubmitShortcut, currentValue, tactile],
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
        focused={focused}
        invalid={isInvalid}
        radius={inputRadius}
        state={surfaceState}
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          paddingBlock: tokens.spacing["2.5"] ?? 10,
          paddingInline: 12,
          width: customWidth !== null && resizable === "both" ? customWidth : "100%",
          maxWidth: "100%",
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
            fontSize: inputFontSize,
            lineHeight: `${String(inputLineHeight)}px`,
            height:
              props.autoGrow === true
                ? computedRows * inputLineHeight
                : (customHeight ?? undefined),
            resize: "none",
            transition: animateAutoGrow
              ? "height var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
              : undefined,
            padding: 0,
            boxSizing: "border-box",
          }}
          testId={props.testId}
          value={currentValue}
        />

        {canResize && (verticalResize.showHud || horizontalResize.showHud) ? (
          <Box
            ariaLive="polite"
            role="status"
            style={{
              position: "absolute",
              right: 8,
              bottom: 24,
              paddingBlock: 2,
              paddingInline: 6,
              borderRadius: tokens.radii.sm,
              backgroundColor: schemeTokens.ramps.neutral.step12,
              color: schemeTokens.ramps.neutral.step1,
              pointerEvents: "none",
            }}
            testId={props.testId !== undefined ? `${props.testId}-resize-hud` : undefined}
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily,
                fontSize: tokens.typography.xs.fontSize,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {resizable === "both"
                ? `${String(Math.round(customWidth ?? 320))} × ${String(Math.round(activeHeight))}px`
                : verticalResize.hudLabel}
            </TextPrimitive>
          </Box>
        ) : null}

        {canResize ? (
          <Box
            ariaLabel="Resize text area"
            ariaOrientation={resizable === "both" ? "vertical" : "horizontal"}
            onClick={(event) => {
              resizeDoubleTap.handleTap({
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }}
            onKeyDown={(event) => {
              if (
                resizable === "both" &&
                (event.key === "ArrowLeft" || event.key === "ArrowRight")
              ) {
                horizontalResize.handlers.onKeyDown(event);
                return;
              }
              verticalResize.handlers.onKeyDown(event);
            }}
            onLostPointerCapture={(event) => {
              const payload = {
                pointerId: event.pointerId ?? 1,
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              };
              verticalResize.handlers.onLostPointerCapture(payload);
              if (resizable === "both") {
                horizontalResize.handlers.onLostPointerCapture(payload);
              }
            }}
            onPointerCancel={(event) => {
              const payload = {
                pointerId: event.pointerId ?? 1,
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              };
              verticalResize.handlers.onPointerCancel(payload);
              if (resizable === "both") {
                horizontalResize.handlers.onPointerCancel(payload);
              }
            }}
            onPointerDown={(event) => {
              event.preventDefault();
              const payload = {
                pointerId: event.pointerId ?? 1,
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              };
              verticalResize.handlers.onPointerDown(payload);
              if (resizable === "both") {
                horizontalResize.handlers.onPointerDown(payload);
              }
            }}
            onPointerMove={(event) => {
              const payload = {
                pointerId: event.pointerId ?? 1,
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              };
              verticalResize.handlers.onPointerMove(payload);
              if (resizable === "both") {
                horizontalResize.handlers.onPointerMove(payload);
              }
            }}
            onPointerUp={(event) => {
              const payload = {
                pointerId: event.pointerId ?? 1,
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              };
              verticalResize.handlers.onPointerUp(payload);
              if (resizable === "both") {
                horizontalResize.handlers.onPointerUp(payload);
              }
            }}
            role="separator"
            style={{
              position: "absolute",
              right: 4,
              bottom: 4,
              width: Math.max(16, verticalResize.hitWidthPx),
              height: Math.max(16, verticalResize.hitWidthPx),
              display: "inline-flex",
              alignItems: "flex-end",
              justifyContent: "flex-end",
              cursor: resizable === "both" ? "move" : "ns-resize",
              touchAction: "none",
              userSelect: "none",
            }}
            tabIndex={0}
            testId={props.testId !== undefined ? `${props.testId}-resize-handle` : undefined}
          >
            <Box
              ariaHidden
              style={{
                width: 10,
                height: 3,
                borderRadius: 2,
                backgroundColor:
                  verticalResize.isResizing || horizontalResize.isResizing
                    ? schemeTokens.ramps.brand.step9
                    : schemeTokens.foregroundMuted,
                opacity: verticalResize.isResizing || horizontalResize.isResizing ? 1 : 0.55,
              }}
            />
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
