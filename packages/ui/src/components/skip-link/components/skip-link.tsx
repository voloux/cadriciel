import { useCallback, useMemo, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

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
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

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
        insetInlineStart: 0,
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
      insetInlineStart: tokens.spacing["3"] ?? 12,
      zIndex: config.layout.zIndex.overlay + 10,
      display: "inline-flex",
      padding: 0,
      borderRadius: tokens.radii.md,
      textDecoration: "none",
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
    config.layout.zIndex.overlay,
    config.interaction.focusRing.width,
    config.interaction.focusRing.offset,
    schemeTokens.focusRing,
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
      <SurfaceFrame
        as="span"
        emphasis="solid"
        radius={tokens.radii.md}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          paddingInline: tokens.spacing["4"] ?? 16,
          paddingBlock: tokens.spacing["2.5"] ?? 10,
        }}
        tier="floating"
        tone="brand"
      >
        <TextPrimitive
          as="span"
          style={{
            fontFamily,
            fontSize: tokens.typography.sm.fontSize,
            lineHeight: `${tokens.typography.sm.lineHeight}px`,
            fontWeight: resolveFontWeight(config.typography.weights.semibold),
            color: "inherit",
          }}
        >
          {label}
        </TextPrimitive>
      </SurfaceFrame>
    </PressablePrimitive>
  );
}
