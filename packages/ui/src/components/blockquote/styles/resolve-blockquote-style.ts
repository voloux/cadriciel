import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

export function resolveBlockquoteStyle(
  tokens: CompiledTokenSet,
  config: ResolvedVolouxConfig,
  scheme: "light" | "dark",
  options: { readonly tone: SemanticTone; readonly style?: PrimitiveStyle | undefined },
): {
  readonly containerStyle: PrimitiveStyle;
  readonly bodyStyle: PrimitiveStyle;
  readonly footerStyle: PrimitiveStyle;
  readonly accentColor: string;
} {
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const accentColor =
    options.tone === "neutral"
      ? schemeTokens.ramps.neutral.step7
      : schemeTokens.ramps[options.tone].step8;
  const padInlineStart = tokens.spacing["4"] ?? 16;
  const padBlock = tokens.spacing["1"] ?? 4;
  const accentBorderWidth = 3;

  const baseContainerStyle: PrimitiveStyle = {
    margin: 0,
    paddingInlineStart: padInlineStart,
    paddingInlineEnd: tokens.spacing["2"] ?? 8,
    paddingBlock: padBlock,
    borderWidth: 0,
    borderInlineStartWidth: accentBorderWidth,
    borderInlineStartStyle: "solid",
    borderInlineStartColor: accentColor,
    backgroundColor: "transparent",
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacing["2"] ?? 8,
  };

  const containerStyle: PrimitiveStyle =
    options.style === undefined ? baseContainerStyle : { ...baseContainerStyle, ...options.style };

  const bodyStyle: PrimitiveStyle = {
    margin: 0,
    fontFamily: config.typography.fontFamily.serif.join(", "),
    fontSize: tokens.typography.md.fontSize,
    lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
    letterSpacing: `${String(tokens.typography.md.letterSpacing)}em`,
    fontStyle: "italic",
    color: schemeTokens.foreground,
  };

  const footerStyle: PrimitiveStyle = {
    display: "flex",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: tokens.spacing["1"] ?? 4,
    fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
    fontSize: tokens.typography.sm.fontSize,
    lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
    color: schemeTokens.foregroundMuted,
  };

  return { containerStyle, bodyStyle, footerStyle, accentColor };
}
