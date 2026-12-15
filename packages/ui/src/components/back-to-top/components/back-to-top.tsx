import { useCallback, useMemo, useState } from "react";

import { MotionView, useHaptics, usePressMotion, useReducedMotion } from "@voloux/ui/motion";
import {
  PressablePrimitive,
  SafeAreaPrimitive,
  Icon,
  TextPrimitive,
  VectorCanvas,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { buildProgressRingPath } from "../utils/build-progress-ring-path.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle, VectorPathCommand } from "@voloux/ui/primitives";

import type { BackToTopProps } from "../types/back-to-top-props.js";

const BUTTON_SIZE_PX = 48;
const RING_CENTER = BUTTON_SIZE_PX / 2;
const RING_RADIUS = 21;
const RING_STROKE_WIDTH = 2.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function BackToTop(props: BackToTopProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const haptics = useHaptics(config.interaction.haptics);

  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);

  const isVisible = props.visible !== false;
  const isDisabled = props.disabled === true;

  const pressMotion = usePressMotion({
    pressed,
    hovered,
    disabled: isDisabled,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });

  const { onPress } = props;

  const handlePress = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    haptics.trigger("impactLight");
    if (onPress !== undefined) {
      onPress();
    }
  }, [isDisabled, haptics, onPress]);

  const handlePressIn = useCallback((): void => {
    if (!isDisabled) {
      setPressed(true);
    }
  }, [isDisabled]);

  const handlePressOut = useCallback((): void => {
    setPressed(false);
  }, []);

  const handleHoverIn = useCallback((): void => {
    if (!isDisabled) {
      setHovered(true);
    }
  }, [isDisabled]);

  const handleHoverOut = useCallback((): void => {
    setHovered(false);
    setPressed(false);
  }, []);

  const ringPaths = useMemo((): readonly VectorPathCommand[] => {
    if (props.progress === undefined) {
      return [];
    }
    const clampedProgress = Math.max(0, Math.min(1, props.progress));
    const circlePath = buildProgressRingPath(RING_CENTER, RING_CENTER, RING_RADIUS, 1);
    const dashOffset = RING_CIRCUMFERENCE * (1 - clampedProgress);
    return [
      {
        d: circlePath,
        stroke: schemeTokens.borderSubtle,
        strokeWidth: RING_STROKE_WIDTH,
        strokeLinecap: "round",
      },
      {
        d: circlePath,
        stroke: schemeTokens.ramps.brand.step9,
        strokeWidth: RING_STROKE_WIDTH,
        strokeLinecap: "round",
        strokeDasharray: RING_CIRCUMFERENCE,
        strokeDashoffset: dashOffset,
        transition: !isMotionReduced
          ? "stroke-dashoffset var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
          : undefined,
      },
    ];
  }, [props.progress, schemeTokens.borderSubtle, schemeTokens.ramps.brand.step9, isMotionReduced]);

  const offset = tokens.spacing["5"] ?? 20;
  const containerStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "fixed",
      bottom: offset,
      insetInlineEnd: offset,
      zIndex: config.layout.zIndex.overlay,
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [offset, config.layout.zIndex.overlay, props.style]);

  if (!isVisible) {
    return null;
  }

  let surfaceState: "disabled" | "hover" | "press" | "rest" = "rest";
  if (isDisabled) {
    surfaceState = "disabled";
  } else if (pressed) {
    surfaceState = "press";
  } else if (hovered) {
    surfaceState = "hover";
  }

  const safeAreaEdges: ReadonlyArray<"bottom"> =
    config.layout.safeArea === "none" ? [] : ["bottom"];

  return (
    <SafeAreaPrimitive edges={safeAreaEdges} style={containerStyle}>
      <PressablePrimitive
        ariaLabel={props.ariaLabel ?? "Back to top"}
        disabled={isDisabled}
        id={props.id}
        onHoverIn={handleHoverIn}
        onHoverOut={handleHoverOut}
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        ref={props.ref}
        style={{
          position: "relative",
          display: "inline-flex",
          padding: 0,
          margin: 0,
          borderWidth: 0,
          backgroundColor: "transparent",
          animation: !isMotionReduced
            ? "vx-pop var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
            : undefined,
        }}
        testId={props.testId}
        type="button"
      >
        <MotionView
          opacity={pressMotion.opacity}
          scale={pressMotion.scale}
          style={{ position: "relative", display: "inline-flex" }}
          tier="standard"
          translateY={pressMotion.translateY}
        >
          <SurfaceFrame
            as="span"
            emphasis="soft"
            radius={tokens.radii.full}
            state={surfaceState}
            style={{
              position: "relative",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: BUTTON_SIZE_PX,
              height: BUTTON_SIZE_PX,
              boxSizing: "border-box",
            }}
            suppressTransform
            tier="floating"
            tone="neutral"
          >
            {ringPaths.length > 0 ? (
              <TextPrimitive
                as="span"
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                }}
              >
                <VectorCanvas
                  ariaHidden
                  height={BUTTON_SIZE_PX}
                  paths={ringPaths}
                  testId={props.testId !== undefined ? `${props.testId}-progress` : undefined}
                  width={BUTTON_SIZE_PX}
                />
              </TextPrimitive>
            ) : null}
            <TextPrimitive
              as="span"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                transform: hovered && !isMotionReduced ? "translateY(-2px)" : "translateY(0)",
                transition: !isMotionReduced
                  ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
                  : undefined,
              }}
            >
              <Icon name="arrow-up" size={18} />
            </TextPrimitive>
          </SurfaceFrame>
        </MotionView>
      </PressablePrimitive>
    </SafeAreaPrimitive>
  );
}
