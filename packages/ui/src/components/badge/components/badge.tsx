import { useMemo } from "react";

import { useReducedMotion } from "@voloux/motion";
import { Box, TextPrimitive } from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { formatBadgeCount } from "../utils/format-badge-count.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { BadgeProps } from "../types/badge-props.js";

export function Badge(props: BadgeProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const tone = props.tone ?? "brand";
  const emphasis = props.emphasis ?? "solid";
  const max = props.max ?? 99;
  const isDot = props.dot === true;

  const content = useMemo((): string | null => {
    if (isDot) {
      return "";
    }
    if (props.count !== undefined) {
      if (props.count <= 0 && props.showZero !== true) {
        return null;
      }
      return formatBadgeCount(props.count, max);
    }
    if (props.label !== undefined && props.label.length > 0) {
      return props.label;
    }
    return null;
  }, [isDot, props.count, props.showZero, max, props.label]);

  const isAnchored = props.children !== undefined;

  const badgeStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = isDot
      ? {
          position: "relative",
          display: "inline-block",
          width: 8,
          height: 8,
          minWidth: 8,
          padding: 0,
          boxSizing: "border-box",
          overflow: "visible",
        }
      : {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          minWidth: 20,
          height: 20,
          paddingInline: 6,
          boxSizing: "border-box",
          fontFamily: config.typography.fontFamily.sans.join(", "),
          fontSize: tokens.typography.xs.fontSize,
          lineHeight: "16px",
          fontWeight: resolveFontWeight(config.typography.weights.semibold),
          whiteSpace: "nowrap",
          animation: !isMotionReduced
            ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
            : undefined,
        };

    const anchored: PrimitiveStyle = isAnchored
      ? { ...base, position: "absolute", top: isDot ? -2 : -6, insetInlineEnd: isDot ? -2 : -6 }
      : base;

    if (props.style !== undefined) {
      return { ...anchored, ...props.style };
    }
    return anchored;
  }, [
    isDot,
    isAnchored,
    config.typography.fontFamily.sans,
    config.typography.weights.semibold,
    tokens.typography.xs.fontSize,
    isMotionReduced,
    props.style,
  ]);

  let indicatorTestId: string | undefined = props.testId;
  if (isAnchored) {
    indicatorTestId = props.testId !== undefined ? `${props.testId}-indicator` : undefined;
  }

  const indicator =
    content === null ? null : (
      <SurfaceFrame
        as="span"
        emphasis={emphasis}
        id={isAnchored ? undefined : props.id}
        key={isDot ? "dot" : content}
        radius={tokens.radii.full}
        style={badgeStyle}
        testID={indicatorTestId}
        tier="raised"
        tone={tone}
      >
        {isDot && !isMotionReduced ? (
          <Box
            ariaHidden
            style={{
              position: "absolute",
              inset: -2,
              borderRadius: tokens.radii.full,
              borderWidth: 2,
              borderStyle: "solid",
              borderColor: schemeTokens.ramps[tone].step8,
              pointerEvents: "none",
              animation: "vx-pulse-ring 2s var(--vx-motion-ease-standard) infinite",
            }}
          />
        ) : null}
        {!isDot ? <TextPrimitive as="span">{content}</TextPrimitive> : null}
      </SurfaceFrame>
    );

  if (isAnchored) {
    return (
      <Box
        ariaLabel={props.ariaLabel}
        id={props.id}
        style={{ position: "relative", display: "inline-flex", alignItems: "center" }}
        testId={props.testId}
      >
        {props.children}
        {indicator}
      </Box>
    );
  }

  return indicator;
}
