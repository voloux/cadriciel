import type { ResolvedVolouxConfig } from "@voloux/config";
import type { PrimitiveStyle } from "@voloux/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/tokens";

import type { InlineCodeProps } from "../types/inline-code-props.js";

export function resolveInlineCodeStyle(
  tokens: CompiledTokenSet,
  config: ResolvedVolouxConfig,
  scheme: "light" | "dark",
  options: {
    readonly size: NonNullable<InlineCodeProps["size"]>;
    readonly tone: SemanticTone;
    readonly style?: PrimitiveStyle | undefined;
  },
): PrimitiveStyle {
  const scale = tokens.typography[options.size];
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const color =
    options.tone === "neutral" ? schemeTokens.foreground : schemeTokens.ramps[options.tone].step11;

  const baseStyle: PrimitiveStyle = {
    fontFamily: config.typography.fontFamily.mono.join(", "),
    fontSize: scale.fontSize,
    lineHeight: scale.lineHeight,
    color,
    whiteSpace: "nowrap",
  };

  if (options.style === undefined) {
    return baseStyle;
  }

  return { ...baseStyle, ...options.style };
}
