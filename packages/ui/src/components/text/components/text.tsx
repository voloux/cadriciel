import { useCallback, useMemo, useState } from "react";

import { useReducedMotion } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveTextStyle } from "../styles/resolve-text-style.js";

import type { ReactElement } from "react";

import type { TextProps } from "../types/text-props.js";

function resolveDefaultTag(
  variant: NonNullable<TextProps["variant"]>,
): NonNullable<TextProps["as"]> {
  if (variant === "body") {
    return "p";
  }
  if (variant === "label") {
    return "label";
  }
  return "span";
}

export function Text(props: TextProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(props.defaultExpanded === true);

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const variant = props.variant ?? "body";
  const tag = props.as ?? resolveDefaultTag(variant);
  const canExpand =
    props.expandable === true && props.numberOfLines !== undefined && props.numberOfLines > 0;
  const effectiveLines = canExpand && expanded ? undefined : props.numberOfLines;

  const textStyle = useMemo(
    () =>
      resolveTextStyle(tokens, config, scheme, {
        variant,
        size: props.size,
        weight: props.weight,
        tone: props.tone,
        muted: props.muted,
        align: props.align,
        tabularNumerals: props.tabularNumerals,
        style: props.style,
      }),
    [
      tokens,
      config,
      scheme,
      variant,
      props.size,
      props.weight,
      props.tone,
      props.muted,
      props.align,
      props.tabularNumerals,
      props.style,
    ],
  );

  const expandableTextStyle = useMemo(() => {
    const withPretty = tag === "p" ? { ...textStyle, textWrap: "pretty" as const } : textStyle;
    if (!canExpand || reducedMotion) {
      return withPretty;
    }
    return {
      ...withPretty,
      transition: "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      animation: expanded
        ? "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter) both"
        : undefined,
    };
  }, [tag, canExpand, expanded, reducedMotion, textStyle]);

  const toggleStyle = useMemo(() => {
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    return {
      marginTop: tokens.spacing["1"] ?? 4,
      padding: 0,
      backgroundColor: "transparent",
      borderWidth: 0,
      color: schemeTokens.ramps.brand.step11,
      fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
      fontSize: tokens.typography.sm.fontSize,
      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
      cursor: "pointer" as const,
      display: "inline-flex" as const,
      alignItems: "center" as const,
      transition: reducedMotion
        ? undefined
        : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };
  }, [tokens, config.typography.fontFamily, config.typography.roles.body, scheme, reducedMotion]);

  const handleToggle = useCallback((): void => {
    setExpanded((previous) => !previous);
  }, []);

  if (!canExpand) {
    return (
      <TextPrimitive
        ariaLabel={props.ariaLabel}
        as={tag}
        htmlFor={props.htmlFor}
        id={props.id}
        numberOfLines={effectiveLines}
        selectable={props.selectable}
        style={expandableTextStyle}
        testId={props.testId}
      >
        {props.children}
      </TextPrimitive>
    );
  }

  const expandLabel = props.expandLabel ?? "Show more";
  const collapseLabel = props.collapseLabel ?? "Show less";

  return (
    <Box style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
      <TextPrimitive
        ariaLabel={props.ariaLabel}
        as={tag}
        htmlFor={props.htmlFor}
        id={props.id}
        numberOfLines={effectiveLines}
        selectable={props.selectable}
        style={expandableTextStyle}
        testId={props.testId}
      >
        {props.children}
      </TextPrimitive>
      <PressablePrimitive
        ariaExpanded={expanded}
        onPress={handleToggle}
        style={toggleStyle}
        testId={props.testId !== undefined ? `${props.testId}-toggle` : undefined}
        type="button"
      >
        <TextPrimitive
          as="span"
          style={{
            color: toggleStyle.color,
            fontFamily: toggleStyle.fontFamily,
            fontSize: toggleStyle.fontSize,
            lineHeight: toggleStyle.lineHeight,
          }}
        >
          {expanded ? collapseLabel : expandLabel}
        </TextPrimitive>
      </PressablePrimitive>
    </Box>
  );
}
