import { useCallback, useContext, useId, useMemo } from "react";

import { useMvcController } from "@voloux/ui/core";
import { usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  FirstLineStyleResolver,
  FontWeightStyleResolver,
} from "../../../shared/index.js";
import {
  FormFieldContext,
  mergeDescribedBy,
  useFormFieldChange,
  useFormFieldValue,
} from "../../form-field/index.js";
import { SwitchController } from "../controllers/switch_controller.js";
import { SwitchMetricsStyleResolver } from "../styles/switch_metrics_style_resolver.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { SwitchPointerEvent } from "../types/switch_pointer_event.js";
import type { SwitchProps } from "../types/switch_props.js";
import type { SwitchState } from "../types/switch_state.js";

export function Switch(props: SwitchProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const formField = useContext(FormFieldContext);
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const tactile = useTactileFeedback();

  const generatedDescriptionId = useId();
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const isControlled = props.checked !== undefined;
  const isDisabled = props.disabled === true || formField?.disabled === true;
  const isInvalid = formField?.invalid === true;
  const isRequired = formField?.required === true;
  const isLoading = props.loading === true;
  const isEffectivelyDisabled = isDisabled || isLoading;
  const size = props.size ?? "md";
  const tone = props.tone ?? "brand";

  const onCheckedChange = useFormFieldChange(props.onCheckedChange);
  const [state, controller] = useMvcController<SwitchState, SwitchController>(
    () => new SwitchController(props.checked ?? props.defaultChecked === true, isControlled),
    (instance) => {
      instance.syncOptions({
        controlled: isControlled,
        checked: props.checked,
        disabled: isDisabled,
        loading: isLoading,
        onCheckedChange,
      });
    },
  );

  const isChecked = state.checked;
  useFormFieldValue(isChecked);
  const metrics = useMemo(
    () => SwitchMetricsStyleResolver.resolve({ tokens, size }),
    [tokens, size],
  );
  const pressMotion = usePressMotion({
    pressed: state.pressed,
    hovered: state.hovered,
    disabled: isEffectivelyDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: 0,
    reducedMotion,
  });

  const surfaceState = controller.deriveSurfaceState();
  const resolvedDir = direction;
  const isRtl = resolvedDir === "rtl";
  const translateSign = SwitchController.resolveTranslateSign(resolvedDir);
  const dragEnabled = !isEffectivelyDisabled && config.interaction.gestures.enabled;

  const triggerImpact = useCallback((): void => {
    tactile.trigger("impactLight");
  }, [tactile]);

  const handlePress = useCallback((): void => {
    controller.handlePress(triggerImpact);
  }, [controller, triggerImpact]);

  const handleTrackPointerDown = useCallback(
    (event: SwitchPointerEvent): void => {
      controller.handleTrackPointerDown(event, dragEnabled);
    },
    [controller, dragEnabled],
  );

  const handleTrackPointerMove = useCallback(
    (event: SwitchPointerEvent): void => {
      controller.handleTrackPointerMove(event, {
        dragEnabled,
        translateDistance: metrics.translateDistance,
        translateSign,
      });
    },
    [controller, dragEnabled, metrics.translateDistance, translateSign],
  );

  const handleTrackPointerEnd = useCallback(
    (event: SwitchPointerEvent): void => {
      controller.handleTrackPointerEnd(event, triggerImpact);
    },
    [controller, triggerImpact],
  );

  const handlePressIn = useCallback((): void => {
    controller.handlePressIn();
  }, [controller]);

  const handlePressOut = useCallback((): void => {
    controller.handlePressOut();
  }, [controller]);

  const handleHoverIn = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const handleHoverOut = useCallback((): void => {
    controller.handleHoverOut();
  }, [controller]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus(shouldShowFocusRing());
  }, [controller, shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
    formField?.notifyBlur();
  }, [controller, formField]);

  const rootStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: props.description !== undefined ? "flex-start" : "center",
      gap: tokens.spacing["2.5"] ?? 10,
      padding: 0,
      margin: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
      textAlign: "start",
      opacity: isDisabled ? config.interaction.disabledOpacity : 1,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    config.interaction.disabledOpacity,
    props.description,
    props.style,
    tokens.spacing,
    isDisabled,
  ]);

  const descriptionId = mergeDescribedBy(
    props.ariaDescribedBy ?? (props.description !== undefined ? generatedDescriptionId : undefined),
    formField?.describedBy,
  );
  const visualChecked = state.dragProgress !== null ? state.dragProgress >= 0.5 : isChecked;
  const effectiveProgress = state.dragProgress ?? (isChecked ? 1 : 0);
  const thumbTranslateX = effectiveProgress * metrics.translateDistance * translateSign;
  const thumbTransformOrigin = (visualChecked ? !isRtl : isRtl) ? "right center" : "left center";

  const uncheckedTrackBg = state.hovered
    ? TonalFillResolver.resolve(schemeTokens, "strong")
    : TonalFillResolver.resolve(schemeTokens, "medium");

  // The thumb is light in both schemes: a dark one would look like a hole in a dark track.
  const uncheckedThumb =
    scheme === "dark"
      ? { background: schemeTokens.foreground, icon: schemeTokens.ramps.neutral.step6 }
      : { background: schemeTokens.ramps.neutral.step1, icon: schemeTokens.foregroundMuted };

  const switchShape = props.shape ?? config.defaults.switch.shape;
  let trackRadius = tokens.radii.full;
  let thumbRadius = tokens.radii.full;
  if (switchShape === "rounded") {
    trackRadius = tokens.radii.sm;
    thumbRadius = Math.max(2, tokens.radii.xs);
  } else if (switchShape === "sharp") {
    trackRadius = 0;
    thumbRadius = 0;
  }

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const firstLineHeight =
    props.label === undefined ? tokens.typography.sm.lineHeight : metrics.lineHeight;

  return (
    <PressablePrimitive
      ariaChecked={isChecked}
      ariaDescribedBy={descriptionId}
      ariaErrorMessage={isInvalid ? formField.errorId : undefined}
      ariaInvalid={isInvalid ? true : undefined}
      ariaLabel={props.ariaLabel}
      ariaRequired={isRequired ? true : undefined}
      disabled={isEffectivelyDisabled}
      id={props.id ?? formField?.fieldId}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onKeyDown={() => {
        controller.clearPressSuppression();
      }}
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      ref={props.ref}
      role="switch"
      style={rootStyle}
      suppressDefaultFocusRing
      testId={props.testId}
      type="button"
    >
      <Box
        as="span"
        onLostPointerCapture={handleTrackPointerEnd}
        onPointerCancel={handleTrackPointerEnd}
        onPointerDown={handleTrackPointerDown}
        onPointerMove={handleTrackPointerMove}
        onPointerUp={handleTrackPointerEnd}
        style={{
          display: "inline-flex",
          flexShrink: 0,
          touchAction: dragEnabled ? "none" : undefined,
        }}
      >
        <SurfaceFrame
          as="span"
          emphasis={visualChecked ? "solid" : "soft"}
          focused={state.focused}
          padding={metrics.trackPadding}
          radius={trackRadius}
          state={surfaceState}
          style={{
            display: "inline-flex",
            alignItems: "center",
            width: metrics.trackWidth,
            height: metrics.trackHeight,
            boxSizing: "border-box",
            flexShrink: 0,
            ...(props.label !== undefined || props.description !== undefined
              ? FirstLineStyleResolver.resolveShape(firstLineHeight, metrics.trackHeight)
              : undefined),
            borderWidth: metrics.trackBorderWidth,
            borderStyle: "solid",
            borderColor: visualChecked
              ? BorderStyleResolver.resolveColor(tokens, schemeTokens, "transparent")
              : BorderStyleResolver.resolveControlColor(tokens, schemeTokens),
            backgroundColor: visualChecked ? undefined : uncheckedTrackBg,
            // The whole control is already faded when disabled.
            opacity: 1,
            transition: reducedMotion
              ? undefined
              : "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          }}
          suppressTransform
          tier={visualChecked ? "raised" : "recessed"}
          tone={visualChecked ? tone : "neutral"}
        >
          <Box
            as="span"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: metrics.thumbSize,
              height: metrics.thumbSize,
              borderRadius: thumbRadius,
              borderWidth: 0,
              boxSizing: "border-box",
              backgroundColor: visualChecked
                ? schemeTokens.ramps[tone].onSolid
                : uncheckedThumb.background,
              boxShadow:
                config.surface.elevation.model === "none" ||
                config.surface.elevation.model === "hover-lift"
                  ? undefined
                  : "0 1px 2px rgba(0, 0, 0, 0.2)",
              transformOrigin: thumbTransformOrigin,
              transform: `translate3d(${String(thumbTranslateX)}px, 0, 0) scale(${String(pressMotion.scale)}) scaleX(${String(state.pressed && state.dragProgress === null && !isEffectivelyDisabled && !reducedMotion ? 1.18 : 1)})`,
              transition:
                reducedMotion || state.dragProgress !== null
                  ? undefined
                  : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
            }}
          >
            {isLoading ? (
              <Box
                ariaHidden
                as="span"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  animation: reducedMotion ? undefined : "vx-spin 0.9s linear infinite",
                }}
              >
                <Icon
                  color={visualChecked ? schemeTokens.ramps[tone].step9 : uncheckedThumb.icon}
                  name="arrow-clockwise"
                  size={metrics.iconSize}
                />
              </Box>
            ) : null}
          </Box>
        </SurfaceFrame>
      </Box>

      {props.label !== undefined || props.description !== undefined ? (
        <Box
          as="span"
          style={{
            display: "flex",
            flexDirection: "column",
            flexShrink: 1,
            gap: tokens.spacing["0.5"] ?? 2,
          }}
        >
          {props.label !== undefined ? (
            <TextPrimitive
              as="span"
              style={{
                fontFamily,
                fontSize: metrics.fontSize,
                lineHeight: `${String(metrics.lineHeight)}px`,
                fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
                color: schemeTokens.foreground,
              }}
            >
              {props.label}
            </TextPrimitive>
          ) : null}
          {props.description !== undefined ? (
            <TextPrimitive
              as="span"
              id={generatedDescriptionId}
              style={{
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {props.description}
            </TextPrimitive>
          ) : null}
        </Box>
      ) : null}
    </PressablePrimitive>
  );
}
