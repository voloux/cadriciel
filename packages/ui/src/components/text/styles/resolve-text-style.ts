import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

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
  // The provider root applies tabular numerals when the config enables them, so an explicit
  // `tabularNumerals={false}` has to reset the inherited value rather than just omit it.
  const explicitProportional = options.tabularNumerals === false ? "normal" : undefined;
  // Labels and overlines are UI chrome and follow the `ui` font role like form-field labels;
  // body and caption copy follow the `body` role.
  const fontRole =
    options.variant === "label" || options.variant === "overline"
      ? config.typography.roles.ui
      : config.typography.roles.body;
  const letterSpacing =
    options.variant === "overline" ? scale.letterSpacing + 0.08 : scale.letterSpacing;
  const fontFamily = config.typography.fontFamily[fontRole].join(", ");

  const baseStyle: PrimitiveStyle = {
    margin: 0,
    fontFamily,
    fontSize: scale.fontSize,
    lineHeight: `${String(scale.lineHeight)}px`,
    letterSpacing: `${String(letterSpacing)}em`,
    fontWeight: resolveFontWeight(config.typography.weights[resolvedWeight]),
    fontVariantNumeric: useTabular ? "tabular-nums" : explicitProportional,
    color,
    textAlign: options.align,
    textTransform: options.variant === "overline" ? "uppercase" : undefined,
  };

  if (options.style === undefined) {
    return baseStyle;
  }

  return { ...baseStyle, ...options.style };
}
