import { useMemo } from "react";

import { useAnimatedNumber, useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive, VectorCanvas } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { buildRingArcPath } from "../utils/build-ring-arc-path.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle, VectorPathCommand } from "@voloux/ui/primitives";

import type { ProgressRingProps } from "../types/progress-ring-props.js";

export function ProgressRing(props: ProgressRingProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const size = Math.max(16, props.size ?? 56);
  const strokeWidth = Math.max(1, props.strokeWidth ?? Math.max(2, Math.round(size / 14)));
  const tone = props.tone ?? "brand";
  const indeterminate = props.indeterminate === true;
  const clampedValue =
    props.value === undefined || !Number.isFinite(props.value)
      ? 0
      : Math.min(100, Math.max(0, props.value));

  const ramp = schemeTokens.ramps[tone];
  const center = size / 2;
  const radius = Math.max(2, (size - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;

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
      endAngleDeg: 359.99,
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
        { d: trackPath, stroke: ramp.step4, strokeWidth, strokeLinecap: lineCap },
        { d: indeterminateArc, stroke: ramp.step9, strokeWidth, strokeLinecap: lineCap },
      ];
    }

    const dashOffset = circumference * (1 - clampedValue / 100);
    return [
      { d: trackPath, stroke: ramp.step4, strokeWidth, strokeLinecap: lineCap },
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
    ramp.step4,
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
            fontWeight: resolveFontWeight(config.typography.weights.semibold),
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
