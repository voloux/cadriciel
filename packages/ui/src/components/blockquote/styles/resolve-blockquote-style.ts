import type { ResolvedVolouxConfig } from "@voloux/config";
import type { PrimitiveStyle } from "@voloux/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/tokens";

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
  const accentColor = schemeTokens.ramps[options.tone].step9;
  const padInline = tokens.spacing["4"] ?? 16;
  const padBlock = tokens.spacing["3"] ?? 12;

  const baseContainerStyle: PrimitiveStyle = {
    margin: 0,
    paddingInline: padInline,
    paddingBlock: padBlock,
    borderWidth: 0,
    borderInlineStartWidth: 3,
    borderStyle: "solid",
    borderInlineStartColor: accentColor,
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
    lineHeight: tokens.typography.md.lineHeight,
    fontStyle: "italic",
    color: schemeTokens.foreground,
  };

  const footerStyle: PrimitiveStyle = {
    display: "flex",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: tokens.spacing["1"] ?? 4,
    fontFamily: config.typography.fontFamily.sans.join(", "),
    fontSize: tokens.typography.sm.fontSize,
    lineHeight: tokens.typography.sm.lineHeight,
    color: schemeTokens.foregroundMuted,
  };

  return { containerStyle, bodyStyle, footerStyle, accentColor };
}
