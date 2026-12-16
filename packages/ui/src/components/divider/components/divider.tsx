import { useMemo } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { buildDividerLineStyle } from "../styles/build-divider-line-style.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DividerProps } from "../types/divider-props.js";

export function Divider(props: DividerProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const orientation = props.orientation ?? "horizontal";
  const variant = props.variant ?? "hairline";
  const hasLabel = props.label !== undefined && props.label !== null;
  const isDecorative = props.decorative ?? !hasLabel;
  const animated = props.animated === true;

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const lineStyle = useMemo((): PrimitiveStyle => {
    const base = buildDividerLineStyle(orientation, variant, tokens, config, scheme);
    if (animated && orientation === "horizontal" && !reducedMotion) {
      return {
        ...base,
        transformOrigin: "center",
        animation:
          "vx-draw-x var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
      };
    }
    return base;
  }, [orientation, variant, tokens, config, scheme, animated, reducedMotion]);

  const labelWrapperStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: tokens.spacing["3"] ?? 12,
      width: "100%",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [tokens.spacing, props.style]);

  const segmentStyle = useMemo(
    (): PrimitiveStyle => ({ ...lineStyle, width: undefined, flex: 1 }),
    [lineStyle],
  );

  const labelTextStyle = useMemo(
    (): PrimitiveStyle => ({
      fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
      color: schemeTokens.foregroundMuted,
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${tokens.typography.xs.lineHeight}px`,
      letterSpacing: `${tokens.typography.xs.letterSpacing}em`,
      whiteSpace: "nowrap",
      transition: reducedMotion
        ? undefined
        : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
      animation:
        animated && !reducedMotion
          ? "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter) both"
          : undefined,
    }),
    [
      config.typography.fontFamily,
      config.typography.roles.body,
      schemeTokens.foregroundMuted,
      tokens.typography.xs,
      reducedMotion,
      animated,
    ],
  );

  const standaloneStyle = useMemo((): PrimitiveStyle => {
    if (props.style !== undefined) {
      return { ...lineStyle, ...props.style };
    }
    return lineStyle;
  }, [lineStyle, props.style]);

  // A separator's children are presentational, so a visible text label only reaches
  // assistive technology as the separator's name.
  const labelledName =
    props.ariaLabel ?? (typeof props.label === "string" ? props.label : undefined);

  if (hasLabel && orientation === "horizontal") {
    return (
      <Box
        ariaHidden={isDecorative ? true : undefined}
        ariaLabel={isDecorative ? props.ariaLabel : labelledName}
        ariaOrientation={isDecorative ? undefined : orientation}
        id={props.id}
        ref={props.ref}
        role={isDecorative ? "none" : "separator"}
        style={labelWrapperStyle}
        testId={props.testId}
      >
        <Box ariaHidden style={segmentStyle} />
        <TextPrimitive as="span" style={labelTextStyle}>
          {props.label}
        </TextPrimitive>
        <Box ariaHidden style={segmentStyle} />
      </Box>
    );
  }

  return (
    <Box
      ariaHidden={isDecorative ? true : undefined}
      ariaLabel={props.ariaLabel}
      ariaOrientation={isDecorative ? undefined : orientation}
      id={props.id}
      ref={props.ref}
      role={isDecorative ? "none" : "separator"}
      style={standaloneStyle}
      testId={props.testId}
    />
  );
}
