import { useCallback, useEffect, useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Icon, PressablePrimitive, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { BoxStyleResolver, ControlLabelStyleResolver } from "../../../shared/index.js";
import { ButtonMetricsStyleResolver, ButtonTextStyleResolver } from "../../button/index.js";
import { HoldToConfirmButtonController } from "../controllers/hold_to_confirm_button_controller.js";
import { useHoldProgress } from "../hooks/use_hold_progress.js";
import { buildRadialArcPath } from "../utils/build_radial_arc_path.js";

import type { ReactElement } from "react";

import type { InteractionState } from "@voloux/ui/core";
import type { PrimitiveStyle, VectorPathCommand } from "@voloux/ui/primitives";

import type { HoldKeyEvent } from "../types/hold_key_event.js";
import type { HoldToConfirmButtonProps } from "../types/hold_to_confirm_button_props.js";
import type { KeyUpTargetNode } from "../types/key_up_target_node.js";

export function HoldToConfirmButton(props: HoldToConfirmButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const buttonElementRef = useRef<KeyUpTargetNode | null>(null);

  const durationMs = props.durationMs ?? HoldToConfirmButtonController.DEFAULT_DURATION_MS;
  const progressStyle = props.progressStyle ?? "linear";
  const tone = props.tone ?? "danger";
  const emphasis = props.emphasis ?? config.defaults.button.emphasis;
  const size = props.size ?? "md";
  const isDisabled = props.disabled === true;
  const isRtl = useVolouxContext().direction === "rtl";

  const [interactionState, controller] = useMvcController<
    InteractionState,
    HoldToConfirmButtonController
  >(
    () => new HoldToConfirmButtonController({ disabled: isDisabled }),
    (instance) => {
      instance.syncDisabled(isDisabled);
    },
  );

  const metrics = useMemo(
    () =>
      ButtonMetricsStyleResolver.resolve({ tokens, size, baseSize: config.typography.baseSize }),
    [tokens, size, config.typography.baseSize],
  );
  const textStyle = useMemo(
    () => ButtonTextStyleResolver.resolve({ config, baseLetterSpacingEm: metrics.letterSpacing }),
    [config, metrics.letterSpacing],
  );

  const holdState = useHoldProgress({
    durationMs,
    disabled: isDisabled,
    haptics,
    onConfirm: props.onConfirm,
    onCancel: props.onCancel,
    onProgressChange: props.onProgressChange,
  });

  const pressMotion = usePressMotion({
    pressed: holdState.holding,
    hovered: interactionState.hovered,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });

  const handleHoverIn = useCallback((): void => {
    controller.handleHoverIn();
  }, [controller]);

  const { holding, startHold, cancelHold } = holdState;
  // Auto-repeat keeps firing keydown while the key stays down; without this guard a
  // key held past the duration would restart the hold and confirm again and again.
  const keyHeldRef = useRef(false);

  const handleHoverOut = useCallback((): void => {
    controller.handleHoverOut();
    cancelHold();
  }, [controller, cancelHold]);

  const { ref } = props;
  const assignButtonRef = useCallback(
    (node: unknown): void => {
      buttonElementRef.current = HoldToConfirmButtonController.isKeyUpTargetNode(node)
        ? node
        : null;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref !== null && ref !== undefined) {
        ref.current = node;
      }
    },
    [ref],
  );

  useEffect(() => {
    const element = buttonElementRef.current;
    if (element === null) {
      return undefined;
    }
    const handleKeyUp = (event: KeyboardEvent): void => {
      if (event.key === " " || event.key === "Enter") {
        keyHeldRef.current = false;
        cancelHold();
      }
    };
    element.addEventListener("keyup", handleKeyUp);
    return (): void => {
      element.removeEventListener("keyup", handleKeyUp);
    };
  }, [cancelHold]);

  const handleFocus = useCallback((): void => {
    controller.handleFocus(shouldShowFocusRing());
  }, [controller, shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    controller.handleBlur();
    keyHeldRef.current = false;
    cancelHold();
  }, [controller, cancelHold]);

  const handleKeyDown = useCallback(
    (event: HoldKeyEvent): void => {
      if (isDisabled) {
        return;
      }
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        if (keyHeldRef.current) {
          return;
        }
        keyHeldRef.current = true;
        startHold();
        return;
      }
      if (event.key === "Escape" && holding) {
        event.preventDefault();
        cancelHold();
      }
    },
    [isDisabled, holding, startHold, cancelHold],
  );

  const surfaceState = controller.resolveSurfaceState(holdState.holding);

  const resolvedTone = holdState.confirmed ? "success" : tone;
  const fillColor =
    emphasis === "solid"
      ? schemeTokens.ramps[resolvedTone].onSolid
      : schemeTokens.ramps[resolvedTone].step9;

  const clampedProgress = Math.max(0, Math.min(1, holdState.progress));
  const radialSize = metrics.iconSize + 4;
  const radialCenter = radialSize / 2;
  const radialRadius = Math.max(4, radialCenter - 2);
  const radialCircumference = 2 * Math.PI * radialRadius;
  const radialTrackPath = buildRadialArcPath(1, radialRadius, radialCenter);
  const radialPaths = useMemo((): readonly VectorPathCommand[] => {
    const dashOffset = radialCircumference * (1 - clampedProgress);
    return [
      {
        d: radialTrackPath,
        fill: "none",
        stroke: fillColor,
        strokeWidth: 2,
        strokeLinecap: "round",
        opacity: 0.25,
      },
      {
        d: radialTrackPath,
        fill: "none",
        stroke: fillColor,
        strokeWidth: 2,
        strokeLinecap: "round",
        strokeDasharray: radialCircumference,
        strokeDashoffset: dashOffset,
        transition: reducedMotion
          ? undefined
          : "stroke-dashoffset var(--vx-motion-duration-fast) linear",
        opacity: clampedProgress > 0 ? 1 : 0,
      },
    ];
  }, [radialTrackPath, radialCircumference, clampedProgress, fillColor, reducedMotion]);

  const effectiveScale =
    holdState.holding && !reducedMotion ? 1 + clampedProgress * 0.025 : pressMotion.scale;

  const box = useMemo(() => BoxStyleResolver.split(props.style), [props.style]);
  const surfaceStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      ...ControlLabelStyleResolver.WRAPPER,
      minHeight: metrics.height,
      paddingInline: metrics.paddingInline,
      gap: metrics.gap,
      overflow: "hidden",
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: metrics.fontSize,
      lineHeight: `${String(metrics.lineHeight)}px`,
      fontWeight: textStyle.fontWeight,
      whiteSpace: "nowrap",
    };

    return { ...base, ...box.fill, ...box.surface };
  }, [
    metrics,
    config.typography.fontFamily,
    config.typography.roles.ui,
    textStyle.fontWeight,
    box,
  ]);

  const displayContent =
    holdState.confirmed && props.confirmedLabel !== undefined
      ? props.confirmedLabel
      : props.children;

  return (
    <MotionView
      opacity={pressMotion.opacity}
      scale={effectiveScale}
      style={{ display: "inline-flex", ...ControlLabelStyleResolver.CONTROL, ...box.outer }}
      tier="micro"
      translateY={pressMotion.translateY}
    >
      <PressablePrimitive
        ariaLabel={props.ariaLabel}
        disabled={isDisabled}
        id={props.id}
        onBlur={handleBlur}
        onFocus={handleFocus}
        onHoverIn={handleHoverIn}
        onHoverOut={handleHoverOut}
        onKeyDown={handleKeyDown}
        onPressIn={holdState.startHold}
        onPressOut={holdState.cancelHold}
        ref={assignButtonRef}
        style={{
          display: "inline-flex",
          ...ControlLabelStyleResolver.WRAPPER,
          ...box.fill,
          padding: 0,
          margin: 0,
          borderWidth: 0,
          backgroundColor: "transparent",
        }}
        suppressDefaultFocusRing
        testId={props.testId}
        type="button"
      >
        <SurfaceFrame
          as="span"
          distinct
          emphasis={emphasis}
          radius={metrics.radius}
          state={surfaceState}
          style={surfaceStyle}
          suppressTransform
          tier="raised"
          tone={resolvedTone}
        >
          {progressStyle === "linear" ? (
            <TextPrimitive
              as="span"
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                insetInlineStart: 0,
                width: `${String(Math.round(clampedProgress * 10_000) / 100)}%`,
                transformOrigin: isRtl ? "right center" : "left center",
                pointerEvents: "none",
              }}
              testId={props.testId !== undefined ? `${props.testId}-progress` : undefined}
            >
              <TextPrimitive
                as="span"
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundColor: fillColor,
                  opacity: 0.22,
                }}
              />
              {clampedProgress > 0 && !holdState.confirmed ? (
                <TextPrimitive
                  as="span"
                  style={{
                    position: "absolute",
                    top: 0,
                    insetInlineEnd: 0,
                    bottom: 0,
                    width: 2,
                    backgroundColor: fillColor,
                    opacity: 0.9,
                    boxShadow: `0 0 8px 1px ${fillColor}`,
                  }}
                />
              ) : null}
            </TextPrimitive>
          ) : null}

          {progressStyle === "radial" ? (
            <TextPrimitive
              as="span"
              style={ControlLabelStyleResolver.ICON}
              testId={props.testId !== undefined ? `${props.testId}-progress` : undefined}
            >
              <VectorCanvas
                ariaHidden
                height={radialSize}
                paths={radialPaths}
                viewBox={`0 0 ${String(radialSize)} ${String(radialSize)}`}
                width={radialSize}
              />
            </TextPrimitive>
          ) : null}

          {holdState.confirmed ? (
            <TextPrimitive
              as="span"
              style={{
                position: "relative",
                ...ControlLabelStyleResolver.ICON,
                justifyContent: "center",
                animation: reducedMotion
                  ? undefined
                  : "vx-scale-in var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
              }}
            >
              {!reducedMotion ? (
                <TextPrimitive
                  as="span"
                  style={{
                    position: "absolute",
                    inset: -4,
                    borderRadius: tokens.radii.full,
                    borderWidth: 1.5,
                    borderStyle: "solid",
                    borderColor: "currentColor",
                    pointerEvents: "none",
                    animation:
                      "vx-burst var(--vx-motion-spring-expressive-duration) var(--vx-motion-ease-exit) forwards",
                  }}
                />
              ) : null}
              <Icon name="check-lg" size={metrics.iconSize} />
            </TextPrimitive>
          ) : null}

          <TextPrimitive
            as="span"
            numberOfLines={ControlLabelStyleResolver.resolveLineLimit(displayContent, props.style)}
            style={{
              position: "relative",
              fontSize: metrics.fontSize,
              lineHeight: `${String(metrics.lineHeight)}px`,
              fontWeight: textStyle.fontWeight,
              textTransform: textStyle.textTransform,
              letterSpacing: textStyle.letterSpacing,
            }}
          >
            {displayContent}
          </TextPrimitive>
        </SurfaceFrame>
      </PressablePrimitive>
    </MotionView>
  );
}
