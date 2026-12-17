import { BaseStyleResolver } from "@voloux/ui/core";

import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { HeadingProps } from "../types/heading_props.js";
import type { HeadingStyleInput } from "../types/heading_style_input.js";
import type { HeadingStyles } from "../types/heading_styles.js";

export class HeadingStyleResolver extends BaseStyleResolver<HeadingStyleInput, HeadingStyles> {
  static resolve(input: HeadingStyleInput): HeadingStyles {
    const {
      tokens,
      config,
      scheme,
      level,
      size,
      tone,
      align,
      style,
      anchorVisible,
      copied,
      reducedMotion,
    } = input;

    const scaleKey = HeadingStyleResolver.#resolveScaleKey(level, size);
    const scale = tokens.typography[scaleKey];
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const color = tone !== undefined ? schemeTokens.ramps[tone].step11 : schemeTokens.foreground;
    const fontFamily = config.typography.fontFamily[config.typography.roles.heading].join(", ");
    const weightValue =
      level <= 2 ? config.typography.weights.bold : config.typography.weights.semibold;
    const letterSpacingValue = config.typography.headingLetterSpacing ?? scale.letterSpacing;
    const textTransform =
      config.typography.headingTransform === "uppercase" ? "uppercase" : undefined;

    const baseHeadingStyle: PrimitiveStyle = {
      margin: 0,
      fontFamily,
      fontSize: scale.fontSize,
      lineHeight: `${String(scale.lineHeight)}px`,
      letterSpacing: `${String(letterSpacingValue)}em`,
      fontWeight: FontWeightStyleResolver.resolve(weightValue),
      color,
      textAlign: align,
      textTransform,
      textWrap: "balance",
    };

    const headingStyle: PrimitiveStyle =
      style === undefined ? baseHeadingStyle : { ...baseHeadingStyle, ...style };

    const anchorColor = copied ? schemeTokens.ramps.success.step11 : schemeTokens.foregroundMuted;
    const anchorTransition = reducedMotion
      ? undefined
      : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";

    const anchorRowStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: tokens.spacing["2"] ?? 8,
    };

    const anchorButtonStyle: PrimitiveStyle = {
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
    };

    const copiedTextStyle: PrimitiveStyle = {
      fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      color: anchorColor,
      animation: !reducedMotion
        ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both"
        : undefined,
    };

    return { headingStyle, anchorRowStyle, anchorButtonStyle, copiedTextStyle, anchorColor };
  }

  static #resolveScaleKey(
    level: NonNullable<HeadingProps["level"]>,
    size: HeadingProps["size"],
  ): NonNullable<HeadingProps["size"]> {
    if (size !== undefined) {
      return size;
    }
    switch (level) {
      case 1: {
        return "displayLg";
      }
      case 2: {
        return "displayMd";
      }
      case 3: {
        return "displaySm";
      }
      case 4: {
        return "xl";
      }
      case 5: {
        return "lg";
      }
      case 6: {
        return "md";
      }
    }
  }

  resolve(input: HeadingStyleInput): HeadingStyles {
    return HeadingStyleResolver.resolve(input);
  }
}
