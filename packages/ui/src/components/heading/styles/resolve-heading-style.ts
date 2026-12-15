import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { HeadingProps } from "../types/heading-props.js";

function resolveScaleKey(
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

function toFontWeight(value: number): NonNullable<PrimitiveStyle["fontWeight"]> {
  if (value <= 500) {
    return 500;
  }
  if (value <= 600) {
    return 600;
  }
  if (value <= 700) {
    return 700;
  }
  return 800;
}

export function resolveHeadingStyle(
  tokens: CompiledTokenSet,
  config: ResolvedVolouxConfig,
  scheme: "light" | "dark",
  options: {
    readonly level: NonNullable<HeadingProps["level"]>;
    readonly size?: HeadingProps["size"];
    readonly tone?: SemanticTone | undefined;
    readonly align?: HeadingProps["align"];
    readonly style?: PrimitiveStyle | undefined;
  },
): PrimitiveStyle {
  const scaleKey = resolveScaleKey(options.level, options.size);
  const scale = tokens.typography[scaleKey];
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const color =
    options.tone !== undefined ? schemeTokens.ramps[options.tone].step11 : schemeTokens.foreground;
  const fontFamily = config.typography.fontFamily[config.typography.roles.heading].join(", ");
  const weightValue =
    options.level <= 2 ? config.typography.weights.bold : config.typography.weights.semibold;
  const letterSpacingValue = config.typography.headingLetterSpacing ?? scale.letterSpacing;
  const textTransform =
    config.typography.headingTransform === "uppercase" ? "uppercase" : undefined;

  const baseStyle: PrimitiveStyle = {
    margin: 0,
    fontFamily,
    fontSize: scale.fontSize,
    lineHeight: `${String(scale.lineHeight)}px`,
    letterSpacing: `${String(letterSpacingValue)}em`,
    fontWeight: toFontWeight(weightValue),
    color,
    textAlign: options.align,
    textTransform,
    textWrap: "balance",
  };

  if (options.style === undefined) {
    return baseStyle;
  }

  return { ...baseStyle, ...options.style };
}
