import { useMemo, useRef } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useAnimationPaused, useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import {
  BackdropColorResolver,
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { FontWeightStyleResolver } from "../../../shared/index.js";
import { BadgeController } from "../controllers/badge_controller.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { BadgeProps } from "../types/badge_props.js";
import type { BadgeState } from "../types/badge_state.js";

export function Badge(props: BadgeProps): ReactElement | null {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const { locale } = useVolouxMessages();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const tone = props.tone ?? "brand";
  const max = props.max ?? 99;
  const isDot = props.dot === true;
  // A dot speaks through its color alone, so it stays filled where text badges are only outlined.
  const emphasis = props.emphasis ?? (isDot ? "solid" : config.defaults.badge.emphasis);
  const isPulse = props.pulse === true;
  const pulseRef = useRef<unknown>(null);
  const pulsePaused = useAnimationPaused(
    pulseRef,
    isDot && isPulse && config.motion.pauseOffscreenAnimations,
  );
  const effectiveTransform =
    config.defaults.badge.textTransform !== "none"
      ? config.defaults.badge.textTransform
      : config.typography.uiTransform;
  const isUppercase = effectiveTransform === "uppercase";

  const resolvedShape = props.shape ?? config.defaults.badge.shape;
  let badgeRadius = tokens.radii.full;
  if (!isDot) {
    if (resolvedShape === "rounded") {
      badgeRadius = tokens.radii.sm;
    } else if (resolvedShape === "sharp") {
      badgeRadius = 0;
    }
  }

  const isStandaloneTextChild =
    props.label === undefined &&
    props.count === undefined &&
    !isDot &&
    (typeof props.children === "string" || typeof props.children === "number");

  const [state] = useMvcController<BadgeState, BadgeController>(
    () => new BadgeController(props.count),
    (instance) => {
      instance.syncCount(props.count, isMotionReduced);
    },
  );

  const { isBumping } = state;

  const content = useMemo(
    (): string | null =>
      BadgeController.resolveContent({
        isDot,
        count: props.count,
        showZero: props.showZero === true,
        max,
        label: props.label,
        isStandaloneTextChild,
        children: props.children,
        locale,
      }),
    [
      isDot,
      props.count,
      props.showZero,
      max,
      props.label,
      isStandaloneTextChild,
      props.children,
      locale,
    ],
  );

  const isAnchored = props.children !== undefined && !isStandaloneTextChild;
  const ringColor = BackdropColorResolver.resolve(schemeTokens);

  const badgeStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = isDot
      ? {
          position: "relative",
          display: "inline-block",
          width: 8,
          height: 8,
          minWidth: 8,
          flexShrink: 0,
          padding: 0,
          boxSizing: "border-box",
          overflow: "visible",
        }
      : {
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "fit-content",
          minWidth: 20,
          // The element it is attached to may be narrower than the badge.
          maxWidth: isAnchored ? undefined : "100%",
          flexShrink: 0,
          height: 20,
          paddingInline: 6,
          boxSizing: "border-box",
          fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
          fontSize: tokens.typography.xs.fontSize,
          lineHeight: "16px",
          fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
          fontVariantNumeric: "tabular-nums",
          letterSpacing: isUppercase ? "0.04em" : undefined,
          textTransform: isUppercase ? "uppercase" : undefined,
          whiteSpace: "nowrap",
          animation:
            isBumping && !isMotionReduced
              ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)"
              : undefined,
        };

    // A count starts just inside the corner and grows outwards, so a long one never covers the text
    // of the element it is attached to.
    const corner: PrimitiveStyle = isDot
      ? { top: -2, insetInlineEnd: -2 }
      : {
          top: -8,
          insetInlineEnd: 12,
          transform: `translateX(${direction === "rtl" ? "-100%" : "100%"})`,
        };
    const anchored: PrimitiveStyle = isAnchored
      ? { ...base, ...corner, position: "absolute", boxShadow: `0 0 0 2px ${ringColor}` }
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
    direction,
    config.typography.fontFamily,
    config.typography.roles.ui,
    config.typography.weights.semibold,
    tokens.typography.xs.fontSize,
    ringColor,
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
        ariaLabel={props.ariaLabel}
        as="span"
        distinct
        // The ring around an anchored badge shows the surface behind it, not the badge's own color.
        emitContentVars={false}
        emphasis={emphasis}
        id={isAnchored ? undefined : props.id}
        radius={badgeRadius}
        role={props.ariaLabel === undefined ? undefined : "img"}
        style={badgeStyle}
        testID={indicatorTestId}
        tier="base"
        tone={tone}
      >
        {isDot && isPulse && !isMotionReduced ? (
          <Box
            ariaHidden
            as="span"
            ref={pulseRef}
            style={{
              position: "absolute",
              inset: -2,
              borderRadius: tokens.radii.full,
              borderWidth: 2,
              borderStyle: "solid",
              borderColor: schemeTokens.ramps[tone].step8,
              pointerEvents: "none",
              animation: "vx-pulse-ring 2s var(--vx-motion-ease-standard) infinite",
              animationPlayState: pulsePaused ? "paused" : "running",
            }}
          />
        ) : null}
        {!isDot ? (
          <TextPrimitive
            as="span"
            numberOfLines={1}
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
        id={props.id}
        style={{
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          width: "fit-content",
        }}
        testId={props.testId}
      >
        {props.children}
        {indicator}
      </Box>
    );
  }

  return indicator;
}
