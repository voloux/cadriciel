import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";

import { isComposingKeyEvent, UnicodeTextHelper, useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, TextInputPrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useSurfaceContent,
  useVolouxConfig,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useDoubleTap } from "../../../hooks/use-double-tap/index.js";
import { useResizeHandle } from "../../../hooks/use-resize-handle/index.js";
import { useShakeOnInvalid } from "../../../hooks/use-shake-on-invalid/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { FontWeightStyleResolver, InputSurfaceStyleResolver } from "../../../shared/index.js";
import { FormFieldContext, mergeDescribedBy } from "../../form-field/index.js";
import { TextAreaController } from "../controllers/text_area_controller.js";

import type { ReactElement } from "react";

import type { FormFieldState } from "@voloux/ui/core";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { TextAreaProps } from "../types/text_area_props.js";

export function TextArea(props: TextAreaProps): ReactElement {
  const config = useVolouxConfig();
  const { messages } = useVolouxMessages();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const formField = useContext(FormFieldContext);
  const generatedId = useId();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const isControlled = props.value !== undefined;
  const isInvalid = props.invalid === true || formField?.invalid === true;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isReadOnly = props.readOnly === true;
  const isRequired = props.required === true || formField?.required === true;
  const [customHeight, setCustomHeight] = useState<number | null>(null);
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const [measuredAutoHeight, setMeasuredAutoHeight] = useState<number | null>(null);
  const textareaNodeRef = useRef<unknown>(null);
  const composingRef = useRef(false);
  const tactile = useTactileFeedback();

  const [fieldState, controller] = useMvcController<FormFieldState<string>, TextAreaController>(
    () => new TextAreaController(props.value ?? props.defaultValue ?? "", isControlled),
    (instance) => {
      instance.syncTextAreaOptions({
        controlled: isControlled,
        value: props.value,
        disabled: isDisabled,
        readOnly: isReadOnly,
        invalid: isInvalid,
        onChange: props.onChange,
        onSubmitShortcut: props.onSubmitShortcut,
        onFocus: props.onFocus,
        onBlur: props.onBlur,
      });
    },
  );

  const currentValue = fieldState.value;
  const { focused } = fieldState;
  const emphasis = props.emphasis ?? config.defaults.input.emphasis;
  const fieldFill = InputSurfaceStyleResolver.resolveFill(config, emphasis);
  const { activeTokens: fieldTokens } = useSurfaceContent({
    tier: "recessed",
    emphasis,
    tone: isInvalid ? "danger" : "neutral",
    fill: fieldFill,
  });
  const inputRadius = InputSurfaceStyleResolver.resolveRadius(
    tokens,
    props.shape ?? config.defaults.input.shape,
    true,
    props.shape !== undefined,
  );
  const inputId = props.id ?? formField?.fieldId ?? `vx-text-area-${generatedId}`;
  const describedBy = mergeDescribedBy(props.ariaDescribedBy, formField?.describedBy);

  const baseRows = Math.max(1, props.rows ?? 3);
  const maxRows = Math.max(baseRows, props.maxRows ?? 10);
  const computedRows = useMemo(
    () => TextAreaController.computeRows(currentValue, baseRows, maxRows, props.autoGrow === true),
    [props.autoGrow, baseRows, maxRows, currentValue],
  );

  const surfaceState = controller.deriveSurfaceState();
  const isBorderless = config.defaults.input.borderless && !isInvalid && !focused;
  const shakeAnimation = useShakeOnInvalid(isInvalid, reducedMotion, config.motion.durationScale);
  const animateAutoGrow =
    props.autoGrow === true && config.motion.layoutTransitions && !reducedMotion;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const inputFontSize = Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  const inputLineHeight = Math.round(inputFontSize * 1.45);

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

  const { ref: forwardedRef } = props;
  const assignTextareaRef = useCallback(
    (node: unknown): void => {
      textareaNodeRef.current = node;
      if (typeof forwardedRef === "function") {
        forwardedRef(node);
      } else if (forwardedRef !== null && forwardedRef !== undefined) {
        forwardedRef.current = node;
      }
    },
    [forwardedRef],
  );

  const measureAutoHeight = useCallback((): void => {
    if (props.autoGrow !== true) {
      return;
    }
    const node = textareaNodeRef.current;
    if (typeof node !== "object" || node === null) {
      return;
    }
    const rawScrollHeight: unknown = Reflect.get(node, "scrollHeight");
    if (typeof rawScrollHeight === "number" && rawScrollHeight > 0) {
      const minPx = baseRows * inputLineHeight;
      const maxPx = maxRows * inputLineHeight;
      const clamped = Math.max(minPx, Math.min(maxPx, rawScrollHeight));
      setMeasuredAutoHeight((prev) => (prev === clamped ? prev : clamped));
    }
  }, [baseRows, inputLineHeight, maxRows, props.autoGrow]);

  const handleChangeText = useCallback(
    (nextValue: string): void => {
      controller.commitValue(nextValue);
      formField?.notifyChange();
      measureAutoHeight();
    },
    [controller, formField, measureAutoHeight],
  );

  const handleKeyDown = useCallback(
    (event: {
      readonly key: string;
      readonly metaKey: boolean;
      readonly ctrlKey: boolean;
      readonly isComposing?: boolean | undefined;
      readonly preventDefault: () => void;
    }): void => {
      if (composingRef.current || isComposingKeyEvent(event)) {
        return;
      }
      if (controller.handleKeyDown(event)) {
        tactile.trigger("impactLight");
      }
    },
    [controller, tactile],
  );

  const handleFocus = useCallback((): void => {
    controller.handleFocus();
  }, [controller]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
    formField?.notifyBlur();
  }, [controller, formField]);

  const handlePointerEnter = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handlePointerLeave = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const showCounter = props.maxLength !== undefined || props.countMode !== undefined;
  const countMode = props.countMode ?? "characters";
  const charCount = UnicodeTextHelper.countGraphemes(currentValue);

  const counterLabel = useMemo(
    () => TextAreaController.formatCounterLabel(currentValue, countMode, props.maxLength),
    [countMode, currentValue, props.maxLength],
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
            fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
            color: isInvalid ? schemeTokens.ramps.danger.step11 : schemeTokens.foreground,
          }}
        >
          {props.label}
        </TextPrimitive>
      ) : null}

      <SurfaceFrame
        emphasis={emphasis}
        fill={fieldFill}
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
          ...InputSurfaceStyleResolver.resolveSurfaceStyle(config, schemeTokens, {
            emphasis,
            state: surfaceState,
            invalid: isInvalid,
            borderless: isBorderless,
          }),
        }}
        tier="recessed"
        tone={isInvalid ? "danger" : "neutral"}
      >
        <TextInputPrimitive
          ariaDescribedBy={describedBy}
          ariaErrorMessage={isInvalid ? formField?.errorId : undefined}
          ariaInvalid={isInvalid ? true : undefined}
          ariaLabel={props.ariaLabel}
          ariaRequired={isRequired ? true : undefined}
          dataAttributes={props.autoGrow === true ? { "data-vx-autogrow": "true" } : undefined}
          disabled={isDisabled}
          id={inputId}
          maxLength={props.maxLength}
          multiline
          name={props.name}
          onBlur={handleBlur}
          onChangeText={handleChangeText}
          onCompositionEnd={() => {
            composingRef.current = false;
          }}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={props.placeholder}
          readOnly={isReadOnly}
          ref={assignTextareaRef}
          rows={computedRows}
          style={{
            width: "100%",
            borderWidth: 0,
            outline: "none",
            backgroundColor: "transparent",
            color: fieldTokens.foreground,
            fontFamily,
            fontSize: inputFontSize,
            lineHeight: `${String(inputLineHeight)}px`,
            minHeight: props.autoGrow === true ? baseRows * inputLineHeight : undefined,
            maxHeight: props.autoGrow === true ? maxRows * inputLineHeight : undefined,
            height:
              props.autoGrow === true
                ? (measuredAutoHeight ?? computedRows * inputLineHeight)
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
              backgroundColor: fieldTokens.ramps.neutral.step12,
              color: fieldTokens.ramps.neutral.step1,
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
            ariaLabel={messages.resizeTextArea}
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
                    ? fieldTokens.ramps.brand.step9
                    : fieldTokens.foregroundMuted,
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
              color: TextAreaController.resolveCounterColor(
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
