import { useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { clampProgressValue } from "../utils/clamp-progress-value.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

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
  const isAnimated = props.animated === true;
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

  const percentText = `${String(Math.round(clampedValue))}%`;
  const hasExplicitLabel = props.label !== undefined && props.label.length > 0;
  const showHeader = props.showLabel === true || hasExplicitLabel;
  let primaryLabelText = percentText;
  if (hasExplicitLabel) {
    primaryLabelText = props.label ?? percentText;
  } else if (indeterminate) {
    primaryLabelText = "Loading";
  }

  // The vx-indeterminate keyframes translate by the fill's own width and narrow it with scaleX,
  // so the fill has to span the whole track for the sweep to reach the far end. A static
  // (reduced-motion) fill stays partial so it does not read as "complete".
  const indeterminateFillWidth = isMotionReduced ? "35%" : "100%";

  const labelFontStyle: PrimitiveStyle = {
    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
    fontSize: tokens.typography.xs.fontSize,
    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
    color: schemeTokens.foregroundMuted,
    fontWeight: resolveFontWeight(config.typography.weights.medium),
  };

  return (
    <Box
      ariaLabel={props.ariaLabel ?? (hasExplicitLabel ? props.label : "Progress")}
      ariaValueMax={100}
      ariaValueMin={0}
      ariaValueNow={indeterminate ? undefined : Math.round(clampedValue)}
      ariaValueText={props.ariaValueText}
      id={props.id}
      role="progressbar"
      style={wrapperStyle}
      testId={props.testId}
    >
      {showHeader ? (
        <Box
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: tokens.spacing["2"],
          }}
        >
          <TextPrimitive
            as="span"
            style={
              hasExplicitLabel
                ? labelFontStyle
                : { ...labelFontStyle, fontVariantNumeric: "tabular-nums" }
            }
            testId={props.testId !== undefined ? `${props.testId}-label` : undefined}
          >
            {primaryLabelText}
          </TextPrimitive>
          {hasExplicitLabel && props.showLabel === true && !indeterminate ? (
            <TextPrimitive
              as="span"
              style={{ ...labelFontStyle, fontVariantNumeric: "tabular-nums" }}
              testId={props.testId !== undefined ? `${props.testId}-value` : undefined}
            >
              {percentText}
            </TextPrimitive>
          ) : null}
        </Box>
      ) : null}

      {segmentCount > 1 ? (
        <Box style={{ display: "flex", flexDirection: "row", gap: 4, width: "100%" }}>
          {segmentDescriptors.map((segment) => (
            <SurfaceFrame
              emphasis="soft"
              key={segment.key}
              padding={0}
              radius={tokens.radii.full}
              style={{ flex: 1, height: trackHeight, overflow: "hidden" }}
              tier="recessed"
              tone={tone}
            >
              <Box
                style={{
                  width: indeterminate ? indeterminateFillWidth : `${String(segment.fillPercent)}%`,
                  height: "100%",
                  borderRadius: tokens.radii.full,
                  backgroundColor: ramp.step9,
                  animation:
                    indeterminate && !isMotionReduced
                      ? "vx-indeterminate 1.4s ease-in-out infinite"
                      : undefined,
                  transition:
                    !indeterminate && !isMotionReduced
                      ? "width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                      : undefined,
                }}
              />
            </SurfaceFrame>
          ))}
        </Box>
      ) : (
        <SurfaceFrame
          emphasis="soft"
          padding={0}
          radius={tokens.radii.full}
          style={{ position: "relative", width: "100%", height: trackHeight, overflow: "hidden" }}
          tier="recessed"
          tone={tone}
        >
          {clampedBuffer !== undefined && !indeterminate ? (
            <Box
              style={{
                position: "absolute",
                top: 0,
                insetInlineStart: 0,
                bottom: 0,
                width: `${String(clampedBuffer)}%`,
                borderRadius: tokens.radii.full,
                backgroundColor: ramp.step6,
                transition: !isMotionReduced
                  ? "width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                  : undefined,
              }}
              testId={props.testId !== undefined ? `${props.testId}-buffer` : undefined}
            />
          ) : null}
          <Box
            style={{
              position: "relative",
              overflow: "hidden",
              width: indeterminate ? indeterminateFillWidth : `${String(clampedValue)}%`,
              height: "100%",
              borderRadius: tokens.radii.full,
              backgroundColor: ramp.step9,
              animation:
                indeterminate && !isMotionReduced
                  ? "vx-indeterminate 1.4s ease-in-out infinite"
                  : undefined,
              transition:
                !indeterminate && !isMotionReduced
                  ? "width var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)"
                  : undefined,
            }}
            testId={props.testId !== undefined ? `${props.testId}-fill` : undefined}
          >
            {isAnimated &&
            !indeterminate &&
            clampedValue > 0 &&
            clampedValue < 100 &&
            !isMotionReduced ? (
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
        </SurfaceFrame>
      )}
    </Box>
  );
}
