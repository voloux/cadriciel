import { useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useAnimationPaused, useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { FontWeightStyleResolver, MinimumWidth, trimEllipsis } from "../../../shared/index.js";
import { ProgressBarController } from "../controllers/progress_bar_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ProgressBarProps } from "../types/progress_bar_props.js";
import type { ProgressBarState } from "../types/progress_bar_state.js";

export function ProgressBar(props: ProgressBarProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const isMotionReduced = reducedMotion || config.motion.reducedMotion === "instant";
  const rootRef = useRef<unknown>(null);
  const animationPaused = useAnimationPaused(rootRef, config.motion.pauseOffscreenAnimations);
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const tone = props.tone ?? "brand";
  const size = props.size ?? "md";
  const indeterminate = props.indeterminate === true;
  const isAnimated = props.animated === true;

  const [state] = useMvcController<ProgressBarState, ProgressBarController>(
    () =>
      new ProgressBarController({
        value: props.value,
        bufferValue: props.bufferValue,
        segments: props.segments,
        size,
        indeterminate,
      }),
    (instance) => {
      instance.syncOptions({
        value: props.value,
        bufferValue: props.bufferValue,
        segments: props.segments,
        size,
        indeterminate,
      });
    },
  );

  const { clampedValue, clampedBuffer, segmentCount, trackHeight } = state;

  const ramp = schemeTokens.ramps[tone];

  const segmentDescriptors = useMemo(
    () => ProgressBarController.buildSegmentDescriptors(segmentCount, clampedValue),
    [segmentCount, clampedValue],
  );

  const wrapperStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["1.5"] ?? 6,
      width: "100%",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style, tokens.spacing]);

  const percentText = `${String(Math.round(clampedValue))}%`;
  const hasExplicitLabel = props.label !== undefined && props.label.length > 0;
  const showHeader = props.showLabel === true || hasExplicitLabel;
  let primaryLabelText = percentText;
  if (hasExplicitLabel) {
    primaryLabelText = props.label ?? percentText;
  } else if (indeterminate) {
    primaryLabelText = trimEllipsis(messages.loading);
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
    fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
  };

  return (
    <Box
      ariaLabel={props.ariaLabel ?? (hasExplicitLabel ? props.label : "Progress")}
      ariaValueMax={100}
      ariaValueMin={0}
      ariaValueNow={indeterminate ? undefined : Math.round(clampedValue)}
      ariaValueText={props.ariaValueText}
      id={props.id}
      ref={rootRef}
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
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            gap: tokens.spacing["1"] ?? 4,
            width: "100%",
          }}
        >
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
                  animationPlayState:
                    indeterminate && !isMotionReduced && animationPaused ? "paused" : undefined,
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
              animationPlayState:
                indeterminate && !isMotionReduced && animationPaused ? "paused" : undefined,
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
                  animationPlayState: animationPaused ? "paused" : "running",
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
      <MinimumWidth gap={tokens.spacing["1.5"] ?? 6} width={160} />
    </Box>
  );
}
