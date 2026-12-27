import { useCallback, useContext, useMemo, useRef } from "react";

import { NestedEventGuard, useMvcController } from "@voloux/ui/core";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, MeasuredView, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useDoubleTap } from "../../../hooks/use-double-tap/index.js";
import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import { FontWeightStyleResolver, MinimumWidth } from "../../../shared/index.js";
import { FormFieldContext, useFormFieldChange, useFormFieldValue } from "../../form-field/index.js";
import { SliderController } from "../controllers/slider_controller.js";
import { buildSliderTicks } from "../utils/build_slider_ticks.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { SliderKeyEvent } from "../types/slider_key_event.js";
import type { SliderPointerEvent } from "../types/slider_pointer_event.js";
import type { SliderProps } from "../types/slider_props.js";
import type { SliderState } from "../types/slider_state.js";

export function Slider(props: SliderProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const formField = useContext(FormFieldContext);
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const isRtl = direction === "rtl";
  const thumbRef = useRef<unknown>(null);

  const min = props.min ?? 0;
  const max = props.max ?? 100;
  const step = props.step !== undefined && props.step > 0 ? props.step : 1;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const tone = props.tone ?? "brand";
  const isControlled = props.value !== undefined;
  const resetTargetValue = props.defaultValue ?? min;

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<SliderState, SliderController>(
    () =>
      new SliderController({
        min,
        max,
        step,
        initialValue: props.value ?? props.defaultValue ?? min,
        controlled: isControlled,
        disabled: isDisabled,
      }),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        value: props.value,
        min,
        max,
        step,
        disabled: isDisabled,
        onChange,
      });
    },
  );

  const currentValue = state.value;
  const { percent, dragging, focused, thumbHovered } = state;
  useFormFieldValue(currentValue, dragging);

  const thumbDoubleTap = useDoubleTap({
    enabled: !isDisabled,
    onDoubleTap: () => {
      controller.resetToValue(resetTargetValue, tactile.trigger);
    },
  });

  const handleKeyDown = useCallback(
    (event: SliderKeyEvent): void => {
      // A key shows the ring of a thumb that a press has focused.
      if (!isDisabled && shouldShowFocusRing()) {
        controller.handleFocus(true);
      }
      controller.handleKeyDown(event, isRtl, tactile.trigger);
    },
    [controller, isDisabled, isRtl, shouldShowFocusRing, tactile.trigger],
  );

  const handleTrackPointerDown = useCallback(
    (event: SliderPointerEvent): void => {
      controller.handleTrackPointerDown(event, isRtl, tactile.trigger);
    },
    [controller, isRtl, tactile.trigger],
  );

  const handleTrackMouseDown = useCallback(
    (event: { readonly preventDefault: () => void }): void => {
      controller.handleTrackMouseDown(event, thumbRef.current);
    },
    [controller],
  );

  const handleTrackPointerMove = useCallback(
    (event: SliderPointerEvent): void => {
      controller.handleTrackPointerMove(event, isRtl, tactile.trigger);
    },
    [controller, isRtl, tactile.trigger],
  );

  const handleTrackPointerUp = useCallback(
    (event: SliderPointerEvent): void => {
      controller.handleTrackPointerUp(event);
    },
    [controller],
  );

  const handleMeasure = useCallback(
    (rect: BoundingRect): void => {
      controller.handleMeasure(rect);
    },
    [controller],
  );

  const handleFocus = useCallback((): void => {
    controller.handleFocus(shouldShowFocusRing());
  }, [controller, shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
    formField?.notifyBlur();
  }, [controller, formField]);

  const ticks = useMemo(() => {
    if (props.showTicks !== true) {
      return [];
    }
    return buildSliderTicks(min, max, step);
  }, [props.showTicks, min, max, step]);

  const formattedValue =
    props.formatValue !== undefined ? props.formatValue(currentValue) : String(currentValue);
  const ramp = schemeTokens.ramps[tone];
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const thumbActive = (thumbHovered || dragging) && !isDisabled;
  const trackTransition =
    !dragging && !reducedMotion
      ? "width var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
      : "none";

  let thumbTransition: string | undefined;
  if (!reducedMotion) {
    thumbTransition = dragging
      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
      : "left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
  }

  const visualPercent = isRtl ? 100 - percent : percent;
  const thumbSurfaceState = controller.deriveThumbSurfaceState();

  let thumbCursor: "grab" | "grabbing" | "not-allowed" = "grab";
  if (isDisabled) {
    thumbCursor = "not-allowed";
  } else if (dragging) {
    thumbCursor = "grabbing";
  }

  const tooltipRoom = Math.max(
    28,
    tokens.typography.xs.lineHeight + 2 * (tokens.spacing["1"] ?? 4) + 4,
  );

  return (
    <Box
      id={props.id}
      ref={props.ref}
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        paddingTop: props.showValueTooltip === true ? tooltipRoom : 8,
        paddingBottom: props.showTicks === true ? 12 : 8,
        opacity: isDisabled ? config.interaction.disabledOpacity : 1,
        fontFamily,
        userSelect: "none",
        ...props.style,
      }}
      testId={props.testId}
    >
      <MeasuredView onMeasure={handleMeasure} style={{ position: "relative", width: "100%" }}>
        <Box
          dataAttributes={NestedEventGuard.PRESS_AREA}
          onLostPointerCapture={handleTrackPointerUp}
          onMouseDown={handleTrackMouseDown}
          onPointerCancel={handleTrackPointerUp}
          onPointerDown={handleTrackPointerDown}
          onPointerMove={handleTrackPointerMove}
          onPointerUp={handleTrackPointerUp}
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            height: 24,
            width: "100%",
            touchAction: "pan-y",
            cursor: isDisabled ? "not-allowed" : "pointer",
          }}
          testId={props.testId !== undefined ? `${props.testId}-track` : undefined}
        >
          <SurfaceFrame
            emphasis="soft"
            radius={tokens.radii.full}
            style={{
              position: "relative",
              width: "100%",
              height: 6,
              overflow: "hidden",
              boxSizing: "border-box",
              borderWidth: 0,
              backgroundColor: TonalFillResolver.resolve(schemeTokens, "medium"),
            }}
            suppressTransform
            tier="recessed"
            tone="neutral"
          >
            <Box
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                insetInlineStart: 0,
                width: `${String(percent)}%`,
                borderRadius: tokens.radii.full,
                backgroundColor: ramp.step9,
                transition: trackTransition,
              }}
            />
          </SurfaceFrame>

          <Box
            ariaDescribedBy={formField?.describedBy}
            ariaDisabled={isDisabled}
            ariaInvalid={formField?.invalid === true ? true : undefined}
            ariaLabel={props.ariaLabel ?? "Slider"}
            ariaLabelledBy={formField?.labelId}
            ariaRequired={formField?.required === true ? true : undefined}
            ariaValueMax={max}
            ariaValueMin={min}
            ariaValueNow={currentValue}
            ariaValueText={formattedValue}
            id={formField?.fieldId}
            onBlur={handleBlur}
            onClick={(event) => {
              event.stopPropagation();
              thumbDoubleTap.handleTap({
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }}
            onFocus={handleFocus}
            onKeyDown={handleKeyDown}
            onPointerEnter={() => {
              controller.handleThumbHoverIn();
            }}
            onPointerLeave={() => {
              controller.handleThumbHoverOut();
            }}
            ref={thumbRef}
            role="slider"
            style={{
              position: "absolute",
              left: `${String(visualPercent)}%`,
              top: "50%",
              width: 18,
              height: 18,
              transform:
                thumbActive && !reducedMotion
                  ? "translate(-50%, -50%) scale(1.18)"
                  : "translate(-50%, -50%)",
              outline: "none",
              cursor: thumbCursor,
              boxSizing: "border-box",
              transition: thumbTransition,
            }}
            tabIndex={isDisabled ? -1 : 0}
            testId={props.testId !== undefined ? `${props.testId}-thumb` : undefined}
          >
            <SurfaceFrame
              as="span"
              emphasis="outline"
              focused={focused}
              radius={tokens.radii.full}
              state={thumbSurfaceState}
              style={{
                display: "block",
                width: "100%",
                height: "100%",
                boxSizing: "border-box",
                pointerEvents: "none",
                // The whole slider is already faded when disabled.
                opacity: 1,
              }}
              suppressTransform
              tier="raised"
              tone={tone}
            />
          </Box>

          {/* Drawn after the thumb, so that no shadow of it falls on the value. */}
          {props.showValueTooltip === true ? (
            <Box
              style={{
                position: "absolute",
                left: `${String(visualPercent)}%`,
                bottom: 24,
                transform: "translateX(-50%)",
                display: "flex",
                paddingBlock: tokens.spacing["1"] ?? 4,
                paddingInline: tokens.spacing["1.5"] ?? 6,
                borderRadius: tokens.radii.sm,
                backgroundColor: schemeTokens.foreground,
                color: schemeTokens.canvas,
                pointerEvents: "none",
                transition:
                  !dragging && !reducedMotion
                    ? "left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                    : "none",
                animation: reducedMotion
                  ? undefined
                  : "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              }}
              testId={props.testId !== undefined ? `${props.testId}-tooltip` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                  fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
                  fontVariantNumeric: "tabular-nums",
                  color: schemeTokens.canvas,
                  whiteSpace: "nowrap",
                }}
              >
                {formattedValue}
              </TextPrimitive>
            </Box>
          ) : null}
        </Box>

        {ticks.length > 0 ? (
          <Box
            style={{
              position: "relative",
              width: "100%",
              height: 8,
              marginTop: 2,
              fontVariantNumeric: "tabular-nums",
            }}
            testId={props.testId !== undefined ? `${props.testId}-ticks` : undefined}
          >
            {ticks.map((tick) => {
              const span = max - min;
              const tickPercent = span === 0 ? 0 : ((tick - min) / span) * 100;
              const visualTickPercent = isRtl ? 100 - tickPercent : tickPercent;
              return (
                <Box
                  key={`tick-${String(tick)}`}
                  style={{
                    position: "absolute",
                    left: `${String(visualTickPercent)}%`,
                    top: 0,
                    width: 2,
                    height: 6,
                    transform: "translateX(-50%)",
                    borderRadius: tokens.radii.full,
                    backgroundColor:
                      tick <= currentValue ? ramp.step9 : schemeTokens.ramps.neutral.step6,
                  }}
                />
              );
            })}
          </Box>
        ) : null}
      </MeasuredView>
      <MinimumWidth width={160} />
    </Box>
  );
}
