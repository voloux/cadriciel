import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { TextProps } from "../types/text-props.js";

function resolveDefaultSize(
  variant: NonNullable<TextProps["variant"]>,
): NonNullable<TextProps["size"]> {
  if (variant === "label") {
    return "sm";
  }
  if (variant === "caption" || variant === "overline") {
    return "xs";
  }
  return "md";
}

function resolveDefaultWeight(
  variant: NonNullable<TextProps["variant"]>,
): NonNullable<TextProps["weight"]> {
  if (variant === "label" || variant === "overline") {
    return "medium";
  }
  return "regular";
}

function resolveTextColor(
  tokens: CompiledTokenSet,
  scheme: "light" | "dark",
  tone: SemanticTone | undefined,
  muted: boolean,
): string {
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  if (tone !== undefined) {
    return schemeTokens.ramps[tone].step11;
  }
  if (muted) {
    return schemeTokens.foregroundMuted;
  }
  return schemeTokens.foreground;
}

function toFontWeight(value: number): NonNullable<PrimitiveStyle["fontWeight"]> {
  if (value <= 100) {
    return 100;
  }
  if (value <= 200) {
    return 200;
  }
  if (value <= 300) {
    return 300;
  }
  if (value <= 400) {
    return 400;
  }
  if (value <= 500) {
    return 500;
  }
  if (value <= 600) {
    return 600;
  }
  if (value <= 700) {
    return 700;
  }
  if (value <= 800) {
    return 800;
  }
  return 900;
}

export function resolveTextStyle(
  tokens: CompiledTokenSet,
  config: ResolvedVolouxConfig,
  scheme: "light" | "dark",
  options: {
    readonly variant: NonNullable<TextProps["variant"]>;
    readonly size?: TextProps["size"];
    readonly weight?: TextProps["weight"];
    readonly tone?: SemanticTone | undefined;
    readonly muted?: boolean | undefined;
    readonly align?: TextProps["align"];
    readonly tabularNumerals?: boolean | undefined;
    readonly style?: PrimitiveStyle | undefined;
  },
): PrimitiveStyle {
  const resolvedSize = options.size ?? resolveDefaultSize(options.variant);
  const resolvedWeight = options.weight ?? resolveDefaultWeight(options.variant);
  const scale = tokens.typography[resolvedSize];
  const color = resolveTextColor(tokens, scheme, options.tone, options.muted === true);
  const useTabular = options.tabularNumerals ?? config.typography.tabularNumerals;
  const letterSpacing =
    options.variant === "overline" ? scale.letterSpacing + 0.08 : scale.letterSpacing;
  const fontFamily = config.typography.fontFamily[config.typography.roles.body].join(", ");

  const baseStyle: PrimitiveStyle = {
    margin: 0,
    fontFamily,
    fontSize: scale.fontSize,
    lineHeight: `${String(scale.lineHeight)}px`,
    letterSpacing: `${String(letterSpacing)}em`,
    fontWeight: toFontWeight(config.typography.weights[resolvedWeight]),
    fontVariantNumeric: useTabular ? "tabular-nums" : undefined,
    color,
    textAlign: options.align,
    textTransform: options.variant === "overline" ? "uppercase" : undefined,
  };

  if (options.style === undefined) {
    return baseStyle;
  }

  return { ...baseStyle, ...options.style };
}
