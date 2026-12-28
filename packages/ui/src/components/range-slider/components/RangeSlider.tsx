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
import { RangeSliderController } from "../controllers/range_slider_controller.js";

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { RangeBarPointerEvent } from "../types/range_bar_pointer_event.js";
import type { RangeKeyEvent } from "../types/range_key_event.js";
import type { RangePointerEvent } from "../types/range_pointer_event.js";
import type { RangeSliderProps } from "../types/range_slider_props.js";
import type { RangeSliderState } from "../types/range_slider_state.js";

export function RangeSlider(props: RangeSliderProps): ReactElement {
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
  const startThumbRef = useRef<unknown>(null);
  const endThumbRef = useRef<unknown>(null);

  const min = props.min ?? 0;
  const max = props.max ?? 100;
  const step = props.step !== undefined && props.step > 0 ? props.step : 1;
  const minGap = Math.max(0, props.minGap ?? 0);
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const tone = props.tone ?? "brand";
  const isControlled = props.value !== undefined;
  const defaultLow = props.defaultValue?.[0] ?? min;
  const defaultHigh = props.defaultValue?.[1] ?? max;

  const onChange = useFormFieldChange(props.onChange);
  const [state, controller] = useMvcController<RangeSliderState, RangeSliderController>(
    () =>
      new RangeSliderController({
        min,
        max,
        step,
        minGap,
        initialValue: props.value ?? props.defaultValue ?? [min, max],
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
        minGap,
        disabled: isDisabled,
        onChange,
      });
    },
  );

  const { low, high, lowPercent, highPercent, mergedTooltips } = state;
  const shownRange = useMemo(() => [low, high], [low, high]);
  useFormFieldValue(shownRange, state.activeThumb !== null || state.isPanning);

  const startThumbDoubleTap = useDoubleTap({
    enabled: !isDisabled,
    onDoubleTap: () => {
      controller.resetThumb(0, defaultLow, tactile.trigger);
    },
  });

  const endThumbDoubleTap = useDoubleTap({
    enabled: !isDisabled,
    onDoubleTap: () => {
      controller.resetThumb(1, defaultHigh, tactile.trigger);
    },
  });

  const handleRangeBarPointerDown = useCallback(
    (event: RangeBarPointerEvent): void => {
      controller.handleRangeBarPointerDown(event, tactile.trigger);
    },
    [controller, tactile.trigger],
  );

  const handleRangeBarPointerMove = useCallback(
    (event: RangeBarPointerEvent): void => {
      controller.handleRangeBarPointerMove(event, isRtl, tactile.trigger);
    },
    [controller, isRtl, tactile.trigger],
  );

  const handleRangeBarPointerEnd = useCallback(
    (event: RangeBarPointerEvent): void => {
      controller.handleRangeBarPointerEnd(event);
    },
    [controller],
  );

  const handleThumbKeyDown = useCallback(
    (thumbIndex: 0 | 1, event: RangeKeyEvent): void => {
      // A key shows the ring of a thumb that a press has focused.
      if (!isDisabled && shouldShowFocusRing()) {
        controller.handleThumbFocus(thumbIndex, true);
      }
      controller.handleThumbKeyDown(thumbIndex, event, isRtl, tactile.trigger);
    },
    [controller, isDisabled, isRtl, shouldShowFocusRing, tactile.trigger],
  );

  const handleTrackPointerDown = useCallback(
    (event: RangePointerEvent): void => {
      controller.handleTrackPointerDown(event, isRtl, tactile.trigger);
    },
    [controller, isRtl, tactile.trigger],
  );

  const handleTrackMouseDown = useCallback(
    (event: { readonly preventDefault: () => void }): void => {
      controller.handleTrackMouseDown(event, [startThumbRef.current, endThumbRef.current]);
    },
    [controller],
  );

  const handleTrackPointerMove = useCallback(
    (event: RangePointerEvent): void => {
      controller.handleTrackPointerMove(event, isRtl, tactile.trigger);
    },
    [controller, isRtl, tactile.trigger],
  );

  const handleTrackPointerUp = useCallback(
    (event: RangePointerEvent): void => {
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

  const formattedLow = props.formatValue !== undefined ? props.formatValue(low) : String(low);
  const formattedHigh = props.formatValue !== undefined ? props.formatValue(high) : String(high);
  const ramp = schemeTokens.ramps[tone];
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const showTooltips = props.showValueTooltip !== false;
  const tooltipWeight = FontWeightStyleResolver.resolve(config.typography.weights.semibold);
  const isDragging = state.activeThumb !== null || state.isPanning;
  const trackTransition =
    !isDragging && !reducedMotion
      ? "inset-inline-start var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), width var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
      : "none";
  const tooltipTransition =
    !isDragging && !reducedMotion
      ? "left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
      : "none";
  const tooltipAnimation = reducedMotion
    ? undefined
    : "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";
  const startActive = (state.hoveredThumb === 0 || state.activeThumb === 0) && !isDisabled;
  const endActive = (state.hoveredThumb === 1 || state.activeThumb === 1) && !isDisabled;

  let thumbTransition: string | undefined;
  if (!reducedMotion) {
    thumbTransition = isDragging
      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)"
      : "left var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
  }

  const visualLowPercent = isRtl ? 100 - lowPercent : lowPercent;
  const visualHighPercent = isRtl ? 100 - highPercent : highPercent;

  const startSurfaceState = controller.deriveThumbSurfaceState(0);
  const endSurfaceState = controller.deriveThumbSurfaceState(1);

  let startThumbCursor: "grab" | "grabbing" | "not-allowed" = "grab";
  if (isDisabled) {
    startThumbCursor = "not-allowed";
  } else if (state.activeThumb === 0) {
    startThumbCursor = "grabbing";
  }

  let endThumbCursor: "grab" | "grabbing" | "not-allowed" = "grab";
  if (isDisabled) {
    endThumbCursor = "not-allowed";
  } else if (state.activeThumb === 1) {
    endThumbCursor = "grabbing";
  }

  let rangeBarCursor: "grab" | "grabbing" | "not-allowed" = "grab";
  if (isDisabled) {
    rangeBarCursor = "not-allowed";
  } else if (state.isPanning) {
    rangeBarCursor = "grabbing";
  }

  const tooltipRoom = Math.max(
    28,
    tokens.typography.xs.lineHeight + 2 * (tokens.spacing["1"] ?? 4) + 4,
  );

  return (
    <Box
      ariaDescribedBy={formField?.describedBy}
      ariaInvalid={formField?.invalid === true ? true : undefined}
      ariaLabel={props.ariaLabel ?? "Range slider"}
      ariaLabelledBy={formField?.labelId}
      id={props.id ?? formField?.fieldId}
      ref={props.ref}
      role="group"
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        paddingTop: showTooltips ? tooltipRoom : 8,
        paddingBottom: 8,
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
              onLostPointerCapture={handleRangeBarPointerEnd}
              onPointerCancel={handleRangeBarPointerEnd}
              onPointerDown={handleRangeBarPointerDown}
              onPointerMove={handleRangeBarPointerMove}
              onPointerUp={handleRangeBarPointerEnd}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                insetInlineStart: `${String(lowPercent)}%`,
                width: `${String(Math.max(0, highPercent - lowPercent))}%`,
                borderRadius: tokens.radii.full,
                backgroundColor: ramp.step9,
                cursor: rangeBarCursor,
                touchAction: "none",
                transition: trackTransition,
              }}
              testId={props.testId !== undefined ? `${props.testId}-range-bar` : undefined}
            />
          </SurfaceFrame>

          <Box
            ariaDisabled={isDisabled}
            ariaLabel={props.ariaLabelStart ?? "Minimum value"}
            ariaValueMax={high - minGap}
            ariaValueMin={min}
            ariaValueNow={low}
            ariaValueText={formattedLow}
            onBlur={() => {
              controller.handleThumbBlur();
              formField?.notifyBlur();
            }}
            onClick={(event) => {
              event.stopPropagation();
              startThumbDoubleTap.handleTap({
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }}
            onFocus={() => {
              controller.handleThumbFocus(0, shouldShowFocusRing());
            }}
            onKeyDown={(event) => {
              handleThumbKeyDown(0, event);
            }}
            onPointerEnter={() => {
              controller.handleThumbHoverIn(0);
            }}
            onPointerLeave={() => {
              controller.handleThumbHoverOut(0);
            }}
            ref={startThumbRef}
            role="slider"
            style={{
              position: "absolute",
              left: `${String(visualLowPercent)}%`,
              top: "50%",
              width: 18,
              height: 18,
              transform:
                startActive && !reducedMotion
                  ? "translate(-50%, -50%) scale(1.18)"
                  : "translate(-50%, -50%)",
              outline: "none",
              cursor: startThumbCursor,
              boxSizing: "border-box",
              transition: thumbTransition,
            }}
            tabIndex={isDisabled ? -1 : 0}
            testId={props.testId !== undefined ? `${props.testId}-thumb-start` : undefined}
          >
            <SurfaceFrame
              as="span"
              emphasis="outline"
              focused={state.focusedThumb === 0}
              radius={tokens.radii.full}
              state={startSurfaceState}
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

          <Box
            ariaDisabled={isDisabled}
            ariaLabel={props.ariaLabelEnd ?? "Maximum value"}
            ariaValueMax={max}
            ariaValueMin={low + minGap}
            ariaValueNow={high}
            ariaValueText={formattedHigh}
            onBlur={() => {
              controller.handleThumbBlur();
              formField?.notifyBlur();
            }}
            onClick={(event) => {
              event.stopPropagation();
              endThumbDoubleTap.handleTap({
                clientX: event.clientX,
                clientY: event.clientY,
                currentTarget: event.currentTarget,
              });
            }}
            onFocus={() => {
              controller.handleThumbFocus(1, shouldShowFocusRing());
            }}
            onKeyDown={(event) => {
              handleThumbKeyDown(1, event);
            }}
            onPointerEnter={() => {
              controller.handleThumbHoverIn(1);
            }}
            onPointerLeave={() => {
              controller.handleThumbHoverOut(1);
            }}
            ref={endThumbRef}
            role="slider"
            style={{
              position: "absolute",
              left: `${String(visualHighPercent)}%`,
              top: "50%",
              width: 18,
              height: 18,
              transform:
                endActive && !reducedMotion
                  ? "translate(-50%, -50%) scale(1.18)"
                  : "translate(-50%, -50%)",
              outline: "none",
              cursor: endThumbCursor,
              boxSizing: "border-box",
              transition: thumbTransition,
            }}
            tabIndex={isDisabled ? -1 : 0}
            testId={props.testId !== undefined ? `${props.testId}-thumb-end` : undefined}
          >
            <SurfaceFrame
              as="span"
              emphasis="outline"
              focused={state.focusedThumb === 1}
              radius={tokens.radii.full}
              state={endSurfaceState}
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

          {/* Drawn after the thumbs, so that no shadow of theirs falls on the values. */}
          {showTooltips && mergedTooltips ? (
            <Box
              style={{
                position: "absolute",
                left: `${String((visualLowPercent + visualHighPercent) / 2)}%`,
                bottom: 24,
                transform: "translateX(-50%)",
                display: "flex",
                paddingBlock: tokens.spacing["1"] ?? 4,
                paddingInline: tokens.spacing["2"] ?? 8,
                borderRadius: tokens.radii.sm,
                backgroundColor: schemeTokens.foreground,
                color: schemeTokens.canvas,
                pointerEvents: "none",
                transition: tooltipTransition,
                animation: tooltipAnimation,
              }}
              testId={props.testId !== undefined ? `${props.testId}-merged-tooltip` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                  fontWeight: tooltipWeight,
                  fontVariantNumeric: "tabular-nums",
                  color: schemeTokens.canvas,
                  whiteSpace: "nowrap",
                }}
              >
                {`${formattedLow} – ${formattedHigh}`}
              </TextPrimitive>
            </Box>
          ) : null}

          {showTooltips && !mergedTooltips ? (
            <>
              <Box
                style={{
                  position: "absolute",
                  left: `${String(visualLowPercent)}%`,
                  bottom: 24,
                  transform: "translateX(-50%)",
                  display: "flex",
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  paddingInline: tokens.spacing["1.5"] ?? 6,
                  borderRadius: tokens.radii.sm,
                  backgroundColor: schemeTokens.foreground,
                  color: schemeTokens.canvas,
                  pointerEvents: "none",
                  transition: tooltipTransition,
                  animation: tooltipAnimation,
                }}
                testId={props.testId !== undefined ? `${props.testId}-tooltip-start` : undefined}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                    fontWeight: tooltipWeight,
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.canvas,
                    whiteSpace: "nowrap",
                  }}
                >
                  {formattedLow}
                </TextPrimitive>
              </Box>
              <Box
                style={{
                  position: "absolute",
                  left: `${String(visualHighPercent)}%`,
                  bottom: 24,
                  transform: "translateX(-50%)",
                  display: "flex",
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  paddingInline: tokens.spacing["1.5"] ?? 6,
                  borderRadius: tokens.radii.sm,
                  backgroundColor: schemeTokens.foreground,
                  color: schemeTokens.canvas,
                  pointerEvents: "none",
                  transition: tooltipTransition,
                  animation: tooltipAnimation,
                }}
                testId={props.testId !== undefined ? `${props.testId}-tooltip-end` : undefined}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                    fontWeight: tooltipWeight,
                    fontVariantNumeric: "tabular-nums",
                    color: schemeTokens.canvas,
                    whiteSpace: "nowrap",
                  }}
                >
                  {formattedHigh}
                </TextPrimitive>
              </Box>
            </>
          ) : null}
        </Box>
      </MeasuredView>
      <MinimumWidth width={160} />
    </Box>
  );
}
