import { useMemo } from "react";

import { useReducedMotion } from "@voloux/motion";
import { Box, TextPrimitive } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { clampProgressValue } from "../utils/clamp-progress-value.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { ProgressBarProps } from "../types/progress-bar-props.js";

function resolveTrackHeight(size: "sm" | "md" | "lg"): number {
  if (size === "sm") {
    return 4;
  }
  if (size === "lg") {
    return 12;
  }
  return 8;
}

export function ProgressBar(props: ProgressBarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const tone = props.tone ?? "brand";
  const size = props.size ?? "md";
  const indeterminate = props.indeterminate === true;
  const clampedValue = clampProgressValue(props.value);
  const clampedBuffer =
    props.bufferValue !== undefined ? clampProgressValue(props.bufferValue) : undefined;
  const segmentCount =
    props.segments !== undefined && props.segments > 1 ? Math.floor(props.segments) : 1;

  const ramp = schemeTokens.ramps[tone];
  const trackHeight = resolveTrackHeight(size);

  const segmentDescriptors = useMemo(() => {
    const items: Array<{ readonly key: string; readonly fillPercent: number }> = [];
    if (segmentCount <= 1) {
      return items;
    }
    const step = 100 / segmentCount;
    for (let index = 0; index < segmentCount; index += 1) {
      const start = index * step;
      const localFill = Math.min(100, Math.max(0, ((clampedValue - start) / step) * 100));
      items.push({ key: `segment-${String(index + 1)}`, fillPercent: localFill });
    }
    return items;
  }, [segmentCount, clampedValue]);

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: 6,
      width: "100%",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  const labelText =
    props.label ?? (indeterminate ? "Loading" : `${String(Math.round(clampedValue))}%`);

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Progress"}
      ariaValueMax={100}
      ariaValueMin={0}
      ariaValueNow={indeterminate ? undefined : Math.round(clampedValue)}
      ariaValueText={props.ariaValueText}
      id={props.id}
      role="progressbar"
      style={wrapperStyle}
      testId={props.testId}
    >
      {props.showLabel === true ? (
        <Box style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.sans.join(", "),
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              color: schemeTokens.foregroundMuted,
              fontWeight: resolveFontWeight(config.typography.weights.medium),
            }}
            testId={props.testId !== undefined ? `${props.testId}-label` : undefined}
          >
            {labelText}
          </TextPrimitive>
        </Box>
      ) : null}

      {segmentCount > 1 ? (
        <Box style={{ display: "flex", flexDirection: "row", gap: 4, width: "100%" }}>
          {segmentDescriptors.map((segment) => (
            <Box
              key={segment.key}
              style={{
                flex: 1,
                height: trackHeight,
                borderRadius: tokens.radii.full,
                backgroundColor: ramp.step4,
                overflow: "hidden",
              }}
            >
              <Box
                style={{
                  width: indeterminate ? "40%" : "100%",
                  height: "100%",
                  borderRadius: tokens.radii.full,
                  backgroundColor: ramp.step9,
                  transformOrigin: "left center",
                  transform: indeterminate
                    ? undefined
                    : `scaleX(${String(segment.fillPercent / 100)})`,
                  animation:
                    indeterminate && !isMotionReduced
                      ? "vx-indeterminate 1.4s ease-in-out infinite"
                      : undefined,
                  transition:
                    !indeterminate && !isMotionReduced
                      ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                      : undefined,
                }}
              />
            </Box>
          ))}
        </Box>
      ) : (
        <Box
          style={{
            position: "relative",
            width: "100%",
            height: trackHeight,
            borderRadius: tokens.radii.full,
            backgroundColor: ramp.step4,
            overflow: "hidden",
          }}
        >
          {clampedBuffer !== undefined && !indeterminate ? (
            <Box
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                bottom: 0,
                width: "100%",
                transformOrigin: "left center",
                transform: `scaleX(${String(clampedBuffer / 100)})`,
                borderRadius: tokens.radii.full,
                backgroundColor: ramp.step6,
                transition: !isMotionReduced
                  ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                  : undefined,
              }}
              testId={props.testId !== undefined ? `${props.testId}-buffer` : undefined}
            />
          ) : null}
          <Box
            style={{
              position: "relative",
              overflow: "hidden",
              width: indeterminate ? "35%" : "100%",
              height: "100%",
              borderRadius: tokens.radii.full,
              backgroundColor: ramp.step9,
              transformOrigin: "left center",
              transform: indeterminate ? undefined : `scaleX(${String(clampedValue / 100)})`,
              animation:
                indeterminate && !isMotionReduced
                  ? "vx-indeterminate 1.4s ease-in-out infinite"
                  : undefined,
              transition:
                !indeterminate && !isMotionReduced
                  ? "transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                  : undefined,
            }}
            testId={props.testId !== undefined ? `${props.testId}-fill` : undefined}
          >
            {!indeterminate && clampedValue > 0 && clampedValue < 100 && !isMotionReduced ? (
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundImage:
                    "linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.28) 50%, transparent 100%)",
                  backgroundSize: "200% 100%",
                  animation: "vx-shimmer 1.8s ease-in-out infinite",
                  pointerEvents: "none",
                }}
              />
            ) : null}
            {!indeterminate && clampedValue >= 100 && !isMotionReduced ? (
              <Box
                ariaHidden
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundImage:
                    "linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.4) 50%, transparent 100%)",
                  animation: "vx-glint 900ms var(--vx-motion-ease-standard) 1 forwards",
                  pointerEvents: "none",
                }}
              />
            ) : null}
          </Box>
        </Box>
      )}
    </Box>
  );
}
