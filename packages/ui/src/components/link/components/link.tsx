import { useCallback, useMemo, useState } from "react";

import { useReducedMotion } from "@voloux/motion";
import { Box, PressablePrimitive, StructuralIcon, TextPrimitive } from "@voloux/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

import type { LinkProps } from "../types/link-props.js";

export function Link(props: LinkProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const reducedMotion = useReducedMotion();

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const tone = props.tone ?? "brand";
  const underline = props.underline ?? "hover";
  const isExternal = props.external === true;
  const isDisabled = props.disabled === true;

  const { onPress } = props;

  const handlePress = useCallback((): void => {
    if (isDisabled) {
      return;
    }
    if (onPress !== undefined) {
      onPress();
    }
  }, [isDisabled, onPress]);

  const handleHoverIn = useCallback((): void => {
    if (!isDisabled) {
      setHovered(true);
    }
  }, [isDisabled]);

  const handleHoverOut = useCallback((): void => {
    setHovered(false);
  }, []);

  const handleFocus = useCallback((): void => {
    setFocused(true);
  }, []);

  const handleBlur = useCallback((): void => {
    setFocused(false);
  }, []);

  const showUnderline = underline === "always" || (underline === "hover" && (hovered || focused));
  const linkColor = hovered ? schemeTokens.ramps[tone].step12 : schemeTokens.ramps[tone].step11;

  const computedStyle: PrimitiveStyle = useMemo(() => {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      gap: tokens.spacing["1"] ?? 4,
      color: linkColor,
      fontFamily: config.typography.fontFamily.sans.join(", "),
      fontWeight: resolveFontWeight(config.typography.weights.medium),
      textDecoration: "none",
      opacity: isDisabled ? 0.5 : 1,
      borderRadius: tokens.radii.xs,
      outline: focused
        ? `${config.interaction.focusRing.width}px solid ${schemeTokens.focusRing}`
        : "none",
      outlineOffset: focused ? config.interaction.focusRing.offset : undefined,
      backgroundColor: "transparent",
      borderWidth: 0,
      padding: 0,
      transition: reducedMotion
        ? undefined
        : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };

    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [
    tokens.spacing,
    tokens.radii.xs,
    linkColor,
    config.typography.fontFamily.sans,
    config.typography.weights.medium,
    config.interaction.focusRing.width,
    config.interaction.focusRing.offset,
    reducedMotion,
    isDisabled,
    focused,
    schemeTokens.focusRing,
    props.style,
  ]);

  return (
    <PressablePrimitive
      ariaCurrent={props.ariaCurrent}
      ariaLabel={props.ariaLabel}
      disabled={isDisabled}
      href={props.href}
      id={props.id}
      onBlur={handleBlur}
      onFocus={handleFocus}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPress={handlePress}
      ref={props.ref}
      rel={isExternal ? "noopener noreferrer" : undefined}
      style={computedStyle}
      target={isExternal ? "_blank" : undefined}
      testId={props.testId}
      type={props.href === undefined ? "button" : undefined}
    >
      <TextPrimitive
        as="span"
        style={{
          color: linkColor,
          transition: reducedMotion
            ? undefined
            : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
      >
        {props.children}
      </TextPrimitive>
      {isExternal ? (
        <Box
          ariaHidden
          style={{
            display: "inline-flex",
            alignItems: "center",
            transform:
              hovered && !isDisabled && !reducedMotion
                ? "translate(2px, -2px)"
                : "translate(0px, 0px)",
            transition: reducedMotion
              ? undefined
              : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
          }}
        >
          <StructuralIcon color={linkColor} name="external-link" size={14} />
        </Box>
      ) : null}
      {underline !== "none" ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: 1.5,
            backgroundColor: linkColor,
            transformOrigin: "left center",
            transform: showUnderline ? "scaleX(1)" : "scaleX(0)",
            transition: reducedMotion
              ? undefined
              : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            pointerEvents: "none",
          }}
        />
      ) : null}
    </PressablePrimitive>
  );
}
