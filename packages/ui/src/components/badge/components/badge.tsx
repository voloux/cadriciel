import { useEffect, useMemo, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { formatBadgeCount } from "../utils/format-badge-count.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { BadgeProps } from "../types/badge-props.js";

export function Badge(props: BadgeProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const tone = props.tone ?? "brand";
  const emphasis = props.emphasis ?? config.defaults.badge.emphasis;
  const max = props.max ?? 99;
  const isDot = props.dot === true;
  const isPulse = props.pulse === true;
  const effectiveTransform =
    config.defaults.badge.textTransform !== "none"
      ? config.defaults.badge.textTransform
      : config.typography.uiTransform;
  const isUppercase = effectiveTransform === "uppercase";

  let badgeRadius = tokens.radii.full;
  if (!isDot) {
    if (config.defaults.badge.shape === "rounded") {
      badgeRadius = tokens.radii.sm;
    } else if (config.defaults.badge.shape === "sharp") {
      badgeRadius = 0;
    }
  }

  const isStandaloneTextChild =
    props.label === undefined &&
    props.count === undefined &&
    !isDot &&
    (typeof props.children === "string" || typeof props.children === "number");

  const [trackedCount, setTrackedCount] = useState<number | undefined>(props.count);
  const [isBumping, setIsBumping] = useState(false);

  if (props.count !== trackedCount) {
    setTrackedCount(props.count);
    if (!isMotionReduced) {
      setIsBumping(true);
    }
  }

  useEffect(() => {
    if (!isBumping) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setIsBumping(false);
    }, 260);
    return () => {
      clearTimeout(timer);
    };
  }, [isBumping]);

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
    if (isStandaloneTextChild) {
      const text = String(props.children);
      return text.length > 0 ? text : null;
    }
    return null;
  }, [isDot, props.count, props.showZero, max, props.label, isStandaloneTextChild, props.children]);

  const isAnchored = props.children !== undefined && !isStandaloneTextChild;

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
          fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
          fontSize: tokens.typography.xs.fontSize,
          lineHeight: "16px",
          fontWeight: resolveFontWeight(config.typography.weights.semibold),
          fontVariantNumeric: "tabular-nums",
          letterSpacing: isUppercase ? "0.04em" : undefined,
          textTransform: isUppercase ? "uppercase" : undefined,
          whiteSpace: "nowrap",
          animation:
            isBumping && !isMotionReduced
              ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
              : undefined,
        };

    const anchored: PrimitiveStyle = isAnchored
      ? {
          ...base,
          position: "absolute",
          top: isDot ? -2 : -6,
          insetInlineEnd: isDot ? -2 : -6,
          boxShadow: `0 0 0 2px ${schemeTokens.canvas}`,
        }
      : base;

    if (props.style !== undefined) {
      return { ...anchored, ...props.style };
    }
    return anchored;
  }, [
    isDot,
    isAnchored,
    isBumping,
    isUppercase,
    config.typography.fontFamily,
    config.typography.roles.ui,
    config.typography.weights.semibold,
    tokens.typography.xs.fontSize,
    schemeTokens.canvas,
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
        radius={badgeRadius}
        style={badgeStyle}
        testID={indicatorTestId}
        tier="base"
        tone={tone}
      >
        {isDot && isPulse && !isMotionReduced ? (
          <Box
            ariaHidden
            as="span"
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
        {!isDot ? (
          <TextPrimitive
            as="span"
            style={
              isUppercase ? { textTransform: "uppercase", letterSpacing: "0.04em" } : undefined
            }
          >
            {content}
          </TextPrimitive>
        ) : null}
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
