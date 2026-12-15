import { useCallback, useMemo, useState } from "react";

import { useHaptics, useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive, useClipboard } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { resolveHeadingStyle } from "../styles/resolve-heading-style.js";

import type { ReactElement } from "react";

import type { HeadingProps } from "../types/heading-props.js";

function resolveHeadingTag(
  level: NonNullable<HeadingProps["level"]>,
): "h1" | "h2" | "h3" | "h4" | "h5" | "h6" {
  switch (level) {
    case 1: {
      return "h1";
    }
    case 2: {
      return "h2";
    }
    case 3: {
      return "h3";
    }
    case 4: {
      return "h4";
    }
    case 5: {
      return "h5";
    }
    case 6: {
      return "h6";
    }
  }
}

export function Heading(props: HeadingProps): ReactElement {
  const tokens = useVolouxTokens();
  const config = useVolouxConfig();
  const scheme = useColorScheme();
  const systemReducedMotion = useReducedMotion();
  const { copied, copy } = useClipboard();
  const haptics = useHaptics({
    enabled: config.interaction.haptics.enabled,
    intensity: config.interaction.haptics.intensity,
  });

  const [headingHovered, setHeadingHovered] = useState(false);
  const [anchorFocused, setAnchorFocused] = useState(false);

  const reducedMotion =
    systemReducedMotion ||
    config.motion.reducedMotion === "instant" ||
    config.motion.durationScale <= 0;

  const level = props.level ?? 2;
  const tag = resolveHeadingTag(level);
  const resolvedId = props.anchorId ?? props.id;
  const hasAnchor = props.anchorId !== undefined && props.anchorId.length > 0;

  const headingStyle = useMemo(
    () =>
      resolveHeadingStyle(tokens, config, scheme, {
        level,
        size: props.size,
        tone: props.tone,
        align: props.align,
        style: props.style,
      }),
    [tokens, config, scheme, level, props.size, props.tone, props.align, props.style],
  );

  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

  const handleCopyAnchor = useCallback((): void => {
    if (props.anchorId === undefined || props.anchorId.length === 0) {
      return;
    }
    const targetHref = props.anchorHref ?? `#${props.anchorId}`;
    const runCopy = async (): Promise<void> => {
      const didCopy = await copy(targetHref);
      if (didCopy) {
        haptics.trigger("success");
      }
    };
    void runCopy();
  }, [props.anchorId, props.anchorHref, copy, haptics]);

  if (!hasAnchor) {
    return (
      <TextPrimitive
        ariaLabel={props.ariaLabel}
        as={tag}
        id={resolvedId}
        numberOfLines={props.numberOfLines}
        selectable={props.selectable}
        style={headingStyle}
        testId={props.testId}
      >
        {props.children}
      </TextPrimitive>
    );
  }

  const copyLabel = props.copyAnchorLabel ?? "Copy section link";
  const copiedLabel = props.copiedAnchorLabel ?? "Copied";
  const anchorColor = copied ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted;
  const anchorVisible = headingHovered || anchorFocused || copied;
  const anchorTransition = reducedMotion
    ? undefined
    : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";

  return (
    <Box
      onPointerEnter={() => {
        setHeadingHovered(true);
      }}
      onPointerLeave={() => {
        setHeadingHovered(false);
      }}
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["2"] ?? 8,
      }}
    >
      <TextPrimitive
        ariaLabel={props.ariaLabel}
        as={tag}
        id={resolvedId}
        numberOfLines={props.numberOfLines}
        selectable={props.selectable}
        style={headingStyle}
        testId={props.testId}
      >
        {props.children}
      </TextPrimitive>
      <PressablePrimitive
        ariaLabel={copied ? copiedLabel : copyLabel}
        onBlur={() => {
          setAnchorFocused(false);
        }}
        onFocus={() => {
          setAnchorFocused(true);
        }}
        onPress={handleCopyAnchor}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: tokens.spacing["1"] ?? 4,
          padding: tokens.spacing["1"] ?? 4,
          borderRadius: tokens.radii.sm,
          borderWidth: 0,
          backgroundColor: "transparent",
          color: anchorColor,
          cursor: "pointer",
          opacity: anchorVisible ? 1 : 0,
          transform: anchorVisible ? "translateX(0px)" : "translateX(-4px)",
          transition: anchorTransition,
          animation:
            copied && !reducedMotion
              ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both"
              : undefined,
        }}
        testId={props.testId !== undefined ? `${props.testId}-anchor` : undefined}
        type="button"
      >
        <Icon color={anchorColor} name={copied ? "check-lg" : "link-45deg"} size={14} />
        {copied ? (
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              color: anchorColor,
              animation: !reducedMotion
                ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both"
                : undefined,
            }}
          >
            {copiedLabel}
          </TextPrimitive>
        ) : null}
      </PressablePrimitive>
    </Box>
  );
}
