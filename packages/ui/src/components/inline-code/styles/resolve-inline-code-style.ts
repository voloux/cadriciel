import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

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
    lineHeight: `${String(scale.lineHeight)}px`,
    color,
    whiteSpace: "nowrap",
  };

  if (options.style === undefined) {
    return baseStyle;
  }

  return { ...baseStyle, ...options.style };
}
