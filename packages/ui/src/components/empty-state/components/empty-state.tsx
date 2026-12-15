import { useMemo } from "react";

import { useReducedMotion } from "@voloux/motion";
import { Box, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { useStaggerDelay } from "../../../hooks/use-stagger-delay.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { EmptyStateProps } from "../types/empty-state-props.js";

interface EmptyStateStaggerSlotProps {
  readonly index: number;
  readonly reducedMotion: boolean;
  readonly durationScale: number;
  readonly children: ReactNode;
}

function EmptyStateStaggerSlot(props: EmptyStateStaggerSlotProps): ReactElement {
  const staggerDelay = useStaggerDelay(props.index, {
    stepMs: 60,
    maxMs: 240,
    durationScale: props.durationScale,
    reducedMotion: props.reducedMotion,
  });

  return (
    <Box
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        animation: props.reducedMotion
          ? undefined
          : "vx-slide-up var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)",
        animationDelay: staggerDelay,
        animationFillMode: staggerDelay !== undefined ? "both" : undefined,
      }}
    >
      {props.children}
    </Box>
  );
}

export function EmptyState(props: EmptyStateProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const compact = props.compact === true;
  const tone = props.tone ?? "neutral";
  const ramp = schemeTokens.ramps[tone];

  const frameStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      gap: compact ? (tokens.spacing["2"] ?? 8) : (tokens.spacing["3"] ?? 12),
      paddingInline: compact ? (tokens.spacing["4"] ?? 16) : (tokens.spacing["6"] ?? 24),
      paddingBlock: compact ? (tokens.spacing["5"] ?? 20) : (tokens.spacing["8"] ?? 32),
      width: "100%",
      boxSizing: "border-box",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [compact, tokens.spacing, props.style]);

  const hasActions = props.primaryAction !== undefined || props.secondaryAction !== undefined;

  return (
    <Box ariaLabel={props.ariaLabel} id={props.id} role="region" testId={props.testId}>
      <SurfaceFrame
        as="div"
        emphasis="ghost"
        radius={tokens.radii.lg}
        style={frameStyle}
        tier="base"
        tone={tone}
      >
        {props.icon !== undefined ? (
          <EmptyStateStaggerSlot
            durationScale={config.motion.durationScale}
            index={0}
            reducedMotion={isMotionReduced}
          >
            <Box
              ariaHidden
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: compact ? 36 : 48,
                height: compact ? 36 : 48,
                borderRadius: tokens.radii.full,
                backgroundColor: ramp.step3,
                color: ramp.step11,
              }}
            >
              {props.icon}
            </Box>
          </EmptyStateStaggerSlot>
        ) : null}

        <EmptyStateStaggerSlot
          durationScale={config.motion.durationScale}
          index={1}
          reducedMotion={isMotionReduced}
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily.sans.join(", "),
              fontSize: compact ? tokens.typography.md.fontSize : tokens.typography.lg.fontSize,
              lineHeight: `${String(compact ? tokens.typography.md.lineHeight : tokens.typography.lg.lineHeight)}px`,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: schemeTokens.foreground,
            }}
          >
            {props.title}
          </TextPrimitive>
        </EmptyStateStaggerSlot>

        {props.description !== undefined && props.description.length > 0 ? (
          <EmptyStateStaggerSlot
            durationScale={config.motion.durationScale}
            index={2}
            reducedMotion={isMotionReduced}
          >
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.sans.join(", "),
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
                color: schemeTokens.foregroundMuted,
                maxWidth: 420,
              }}
            >
              {props.description}
            </TextPrimitive>
          </EmptyStateStaggerSlot>
        ) : null}

        {hasActions ? (
          <EmptyStateStaggerSlot
            durationScale={config.motion.durationScale}
            index={3}
            reducedMotion={isMotionReduced}
          >
            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "center",
                gap: tokens.spacing["2"] ?? 8,
                marginTop: compact ? 4 : 8,
              }}
            >
              {props.primaryAction}
              {props.secondaryAction}
            </Box>
          </EmptyStateStaggerSlot>
        ) : null}
      </SurfaceFrame>
    </Box>
  );
}
