import { formatColorWithAlpha, parseColorToOklch } from "@voloux/ui/tokens";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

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
  const lineWidth = Math.max(1, config.surface.border.width);

  if (orientation === "vertical") {
    return {
      width: 0,
      minHeight: tokens.spacing["4"] ?? 16,
      alignSelf: "stretch",
      borderWidth: 0,
      borderInlineStartWidth: lineWidth,
      borderStyle,
      borderInlineStartColor: strokeColor,
      marginBlock: variant === "inset" ? insetSpace : undefined,
    };
  }

  return {
    height: 0,
    width: variant === "inset" ? "auto" : "100%",
    alignSelf: variant === "inset" ? "stretch" : undefined,
    borderWidth: 0,
    borderTopWidth: lineWidth,
    borderStyle,
    borderTopColor: strokeColor,
    marginInline: variant === "inset" ? insetSpace : undefined,
  };
}
