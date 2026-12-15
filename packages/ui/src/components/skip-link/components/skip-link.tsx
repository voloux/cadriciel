import { useCallback, useMemo, useState } from "react";

import { useReducedMotion } from "@voloux/motion";
import { PressablePrimitive, TextPrimitive } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { SkipLinkProps } from "../types/skip-link-props.js";

export function SkipLink(props: SkipLinkProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const systemReducedMotion = useReducedMotion();
  const isMotionReduced = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [focused, setFocused] = useState(false);

  const targetId = props.targetId ?? "main";
  const label = props.label ?? "Skip to main content";
  const fontFamily = config.typography.fontFamily.sans.join(", ");

  const handleFocus = useCallback((): void => {
    setFocused(true);
  }, []);

  const handleBlur = useCallback((): void => {
    setFocused(false);
  }, []);

  const linkStyle: PrimitiveStyle = useMemo(() => {
    const motionTransition = !isMotionReduced
      ? "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
      : undefined;

    if (!focused) {
      const hiddenStyle: PrimitiveStyle = {
        position: "fixed",
        top: 0,
        left: 0,
        width: 1,
        height: 1,
        padding: 0,
        margin: -1,
        overflow: "hidden",
        whiteSpace: "nowrap",
        borderWidth: 0,
        opacity: 0,
        transform: "translateY(-100%)",
        transition: motionTransition,
      };
      if (props.style !== undefined) {
        return { ...hiddenStyle, ...props.style };
      }
      return hiddenStyle;
    }

    const visibleStyle: PrimitiveStyle = {
      position: "fixed",
      top: tokens.spacing["3"] ?? 12,
      left: tokens.spacing["3"] ?? 12,
      zIndex: config.layout.zIndex.overlay + 10,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      paddingInline: tokens.spacing["4"] ?? 16,
      paddingBlock: tokens.spacing["2.5"] ?? 10,
      borderRadius: tokens.radii.md,
      backgroundColor: schemeTokens.ramps.brand.step9,
      color: schemeTokens.ramps.brand.onSolid,
      textDecoration: "none",
      fontFamily,
      fontSize: tokens.typography.sm.fontSize,
      lineHeight: `${tokens.typography.sm.lineHeight}px`,
      fontWeight: resolveFontWeight(config.typography.weights.semibold),
      outline: `${String(config.interaction.focusRing.width)}px solid ${schemeTokens.focusRing}`,
      outlineOffset: config.interaction.focusRing.offset,
      opacity: 1,
      transform: "translateY(0)",
      transition: motionTransition,
    };

    if (props.style !== undefined) {
      return { ...visibleStyle, ...props.style };
    }
    return visibleStyle;
  }, [
    focused,
    isMotionReduced,
    props.style,
    tokens.spacing,
    tokens.radii.md,
    tokens.typography.sm.fontSize,
    tokens.typography.sm.lineHeight,
    config.layout.zIndex.overlay,
    config.typography.weights.semibold,
    config.interaction.focusRing.width,
    config.interaction.focusRing.offset,
    schemeTokens.ramps.brand.step9,
    schemeTokens.ramps.brand.onSolid,
    schemeTokens.focusRing,
    fontFamily,
  ]);

  return (
    <PressablePrimitive
      href={`#${targetId}`}
      id={props.id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onPress={props.onPress}
      ref={props.ref}
      style={linkStyle}
      testId={props.testId}
    >
      <TextPrimitive as="span" style={{ fontFamily, color: "inherit" }}>
        {label}
      </TextPrimitive>
    </PressablePrimitive>
  );
}
