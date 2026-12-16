import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import { Icon, PressablePrimitive, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { resolveButtonMetrics } from "../../button/styles/resolve-button-metrics.js";
import { resolveButtonTextStyle } from "../../button/styles/resolve-button-text-style.js";
import { useHoldProgress } from "../hooks/use-hold-progress.js";
import { buildRadialArcPath } from "../utils/build-radial-arc-path.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { HoldToConfirmButtonProps } from "../types/hold-to-confirm-button-props.js";

const DEFAULT_DURATION_MS = 1200;

interface HoldKeyEvent {
  readonly key: string;
  readonly preventDefault: () => void;
  readonly stopPropagation: () => void;
}

interface KeyUpTargetNode {
  readonly addEventListener: (type: "keyup", listener: (event: KeyboardEvent) => void) => void;
  readonly removeEventListener: (type: "keyup", listener: (event: KeyboardEvent) => void) => void;
}

function isKeyUpTargetNode(node: unknown): node is KeyUpTargetNode {
  return (
    node !== null &&
    typeof node === "object" &&
    "addEventListener" in node &&
    typeof node.addEventListener === "function" &&
    "removeEventListener" in node &&
    typeof node.removeEventListener === "function"
  );
}

export function HoldToConfirmButton(props: HoldToConfirmButtonProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const haptics = useHaptics(config.interaction.haptics);

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const { shouldShowFocusRing } = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const buttonElementRef = useRef<KeyUpTargetNode | null>(null);

  const durationMs = props.durationMs ?? DEFAULT_DURATION_MS;
  const progressStyle = props.progressStyle ?? "linear";
  const tone = props.tone ?? "danger";
  const emphasis = props.emphasis ?? config.defaults.button.emphasis;
  const size = props.size ?? "md";
  const isDisabled = props.disabled === true;
  const isRtl = config.layout.direction === "rtl";

  const metrics = useMemo(
    () =>
      resolveButtonMetrics(tokens, size, config.typography.baseSize, config.defaults.button.shape),
    [tokens, size, config.typography.baseSize, config.defaults.button.shape],
  );
  const textStyle = resolveButtonTextStyle(config, metrics.letterSpacing);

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
    hovered,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });

  const handleHoverIn = useCallback((): void => {
    if (!isDisabled) {
      setHovered(true);
    }
  }, [isDisabled]);

  const { startHold, cancelHold } = holdState;
  // Auto-repeat keeps firing keydown while the key stays down; without this guard a
  // key held past the duration would restart the hold and confirm again and again.
  const keyHeldRef = useRef(false);

  const handleHoverOut = useCallback((): void => {
    setHovered(false);
    cancelHold();
  }, [cancelHold]);

  const { ref } = props;
  const assignButtonRef = useCallback(
    (node: unknown): void => {
      buttonElementRef.current = isKeyUpTargetNode(node) ? node : null;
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
    setFocused(shouldShowFocusRing());
  }, [shouldShowFocusRing]);

  const handleBlur = useCallback((): void => {
    setFocused(false);
    keyHeldRef.current = false;
    cancelHold();
  }, [cancelHold]);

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
      if (event.key === "Escape") {
        event.preventDefault();
        cancelHold();
      }
    },
    [isDisabled, startHold, cancelHold],
  );

  let surfaceState: SurfaceInteractionState = "rest";
  if (isDisabled) {
    surfaceState = "disabled";
  } else if (holdState.holding) {
    surfaceState = "press";
  } else if (focused) {
    surfaceState = "focus";
  } else if (hovered) {
    surfaceState = "hover";
  }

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
  const radialPaths = useMemo(() => {
    const dashOffset = radialCircumference * (1 - clampedProgress);
    const list: Array<{
      readonly d: string;
      readonly fill: string;
      readonly stroke: string;
      readonly strokeWidth: number;
      readonly strokeLinecap: "round";
      readonly strokeDasharray?: number | undefined;
      readonly strokeDashoffset?: number | undefined;
      readonly transition?: string | undefined;
      readonly opacity?: number | undefined;
    }> = [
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
    return list;
  }, [radialTrackPath, radialCircumference, clampedProgress, fillColor, reducedMotion]);

  const effectiveScale =
    holdState.holding && !reducedMotion ? 1 + clampedProgress * 0.025 : pressMotion.scale;

  const surfaceStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      minHeight: metrics.height,
      paddingInline: metrics.paddingInline,
      gap: metrics.gap,
      overflow: "hidden",
      boxSizing: "border-box",
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: metrics.fontSize,
      lineHeight: `${metrics.lineHeight}px`,
      fontWeight: textStyle.fontWeight,
      whiteSpace: "nowrap",
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    metrics,
    config.typography.fontFamily,
    config.typography.roles.ui,
    textStyle.fontWeight,
    props.style,
  ]);

  const displayContent =
    holdState.confirmed && props.confirmedLabel !== undefined
      ? props.confirmedLabel
      : props.children;

  return (
    <MotionView
      opacity={pressMotion.opacity}
      scale={effectiveScale}
      style={{ display: "inline-flex" }}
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
              style={{ display: "inline-flex", alignItems: "center" }}
              testId={props.testId !== undefined ? `${props.testId}-progress` : undefined}
            >
              <VectorCanvas
                ariaHidden
                height={radialSize}
                paths={radialPaths}
                viewBox={`0 0 ${radialSize} ${radialSize}`}
                width={radialSize}
              />
            </TextPrimitive>
          ) : null}

          {holdState.confirmed ? (
            <TextPrimitive
              as="span"
              style={{
                position: "relative",
                display: "inline-flex",
                alignItems: "center",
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
            style={{
              position: "relative",
              fontSize: metrics.fontSize,
              lineHeight: `${metrics.lineHeight}px`,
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
