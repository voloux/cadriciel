import { useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useAnimatedNumber, useAnimationPaused, useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { FontWeightStyleResolver } from "../../../shared/index.js";
import { ProgressRingController } from "../controllers/progress_ring_controller.js";
import { buildRingArcPath } from "../utils/build_ring_arc_path.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle, VectorPathCommand } from "@voloux/ui/primitives";

import type { ProgressRingProps } from "../types/progress_ring_props.js";
import type { ProgressRingState } from "../types/progress_ring_state.js";

export function ProgressRing(props: ProgressRingProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const rootRef = useRef<unknown>(null);
  const animationPaused = useAnimationPaused(rootRef, config.motion.pauseOffscreenAnimations);
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const tone = props.tone ?? "brand";
  const indeterminate = props.indeterminate === true;

  const [state] = useMvcController<ProgressRingState, ProgressRingController>(
    () =>
      new ProgressRingController({
        value: props.value,
        size: props.size,
        strokeWidth: props.strokeWidth,
        indeterminate,
      }),
    (instance) => {
      instance.syncOptions({
        value: props.value,
        size: props.size,
        strokeWidth: props.strokeWidth,
        indeterminate,
      });
    },
  );

  const { size, strokeWidth, center, radius, circumference, clampedValue } = state;

  const ramp = schemeTokens.ramps[tone];
  const trackColor = TonalFillResolver.resolve(schemeTokens, "medium", tone);

  const animatedValue = useAnimatedNumber(clampedValue, {
    disabled: indeterminate || isMotionReduced,
  });

  const lineCap = config.icons.lineCap;

  const paths = useMemo((): readonly VectorPathCommand[] => {
    const trackPath = buildRingArcPath({
      cx: center,
      cy: center,
      radius,
      startAngleDeg: 0,
      endAngleDeg: 360,
    });

    if (indeterminate) {
      const indeterminateArc = buildRingArcPath({
        cx: center,
        cy: center,
        radius,
        startAngleDeg: 0,
        endAngleDeg: 110,
      });
      return [
        { d: trackPath, stroke: trackColor, strokeWidth, strokeLinecap: lineCap },
        { d: indeterminateArc, stroke: ramp.step9, strokeWidth, strokeLinecap: lineCap },
      ];
    }

    const dashOffset = circumference * (1 - clampedValue / 100);
    return [
      { d: trackPath, stroke: trackColor, strokeWidth, strokeLinecap: lineCap },
      {
        d: trackPath,
        stroke: ramp.step9,
        strokeWidth,
        // Round and square caps are painted even for a zero-length dash, which leaves a filled
        // dot on an empty ring; a butt cap draws nothing at 0%.
        strokeLinecap: clampedValue <= 0 ? "butt" : lineCap,
        strokeDasharray: circumference,
        strokeDashoffset: dashOffset,
        transition: !isMotionReduced
          ? "stroke-dashoffset var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
          : undefined,
      },
    ];
  }, [
    center,
    radius,
    circumference,
    indeterminate,
    clampedValue,
    trackColor,
    ramp.step9,
    strokeWidth,
    lineCap,
    isMotionReduced,
  ]);

  const containerStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: size,
      height: size,
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [size, props.style]);

  const centerSlot = useMemo((): ReactNode => {
    if (props.label !== undefined) {
      return props.label;
    }
    if (props.showLabel === true && !indeterminate) {
      return (
        <TextPrimitive
          as="span"
          style={{
            fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
            fontSize: Math.max(10, Math.round(size * 0.22)),
            lineHeight: 1,
            fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
            fontVariantNumeric: "tabular-nums",
            color: schemeTokens.foreground,
          }}
        >
          {`${String(Math.round(animatedValue))}%`}
        </TextPrimitive>
      );
    }
    return null;
  }, [
    props.label,
    props.showLabel,
    indeterminate,
    config.typography.fontFamily,
    config.typography.roles.ui,
    config.typography.weights.semibold,
    size,
    schemeTokens.foreground,
    animatedValue,
  ]);

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Progress"}
      ariaValueMax={100}
      ariaValueMin={0}
      ariaValueNow={indeterminate ? undefined : Math.round(clampedValue)}
      ariaValueText={props.ariaValueText}
      id={props.id}
      ref={rootRef}
      role="progressbar"
      style={containerStyle}
      testId={props.testId}
    >
      <Box
        ariaHidden
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: size,
          height: size,
          animation: indeterminate && !isMotionReduced ? "vx-spin 1.1s linear infinite" : undefined,
          animationPlayState:
            indeterminate && !isMotionReduced && animationPaused ? "paused" : undefined,
          transition:
            !indeterminate && !isMotionReduced
              ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
              : undefined,
        }}
      >
        <VectorCanvas
          ariaHidden
          height={size}
          paths={paths}
          testId={props.testId !== undefined ? `${props.testId}-svg` : undefined}
          width={size}
        />
      </Box>
      {centerSlot !== null ? (
        <Box
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          testId={props.testId !== undefined ? `${props.testId}-label` : undefined}
        >
          {centerSlot}
        </Box>
      ) : null}
    </Box>
  );
}
