import { formatColorWithAlpha, parseColorToOklch } from "@voloux/tokens";

import type { ResolvedVolouxConfig } from "@voloux/config";
import type { PrimitiveStyle } from "@voloux/primitives";
import type { CompiledTokenSet } from "@voloux/tokens";

function resolveStrokeColor(
  tokens: CompiledTokenSet,
  config: ResolvedVolouxConfig,
  scheme: "light" | "dark",
): string {
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const isGlassLike =
    config.color.darkModel === "glass-luminance" ||
    config.surface.material === "liquid-glass" ||
    config.surface.material === "frosted";

  if (isGlassLike) {
    const fgOklch = parseColorToOklch(schemeTokens.foreground);
    const alpha = scheme === "dark" ? 0.16 : 0.12;
    return formatColorWithAlpha(fgOklch, alpha);
  }
  return schemeTokens.borderSubtle;
}

export function buildDividerLineStyle(
  orientation: "horizontal" | "vertical",
  variant: "hairline" | "inset" | "dashed",
  tokens: CompiledTokenSet,
  config: ResolvedVolouxConfig,
  scheme: "light" | "dark",
): PrimitiveStyle {
  const strokeColor = resolveStrokeColor(tokens, config, scheme);
  const borderStyle = variant === "dashed" ? "dashed" : "solid";
  const insetSpace = tokens.spacing["4"] ?? 16;

  if (orientation === "vertical") {
    return {
      width: 0,
      minHeight: tokens.spacing["4"] ?? 16,
      alignSelf: "stretch",
      borderWidth: 0,
      borderLeftWidth: 1,
      borderStyle,
      borderLeftColor: strokeColor,
      marginBlock: variant === "inset" ? insetSpace : undefined,
    };
  }

  return {
    height: 0,
    width: "100%",
    borderWidth: 0,
    borderTopWidth: 1,
    borderStyle,
    borderTopColor: strokeColor,
    marginInline: variant === "inset" ? insetSpace : undefined,
  };
}
