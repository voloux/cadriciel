import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { KbdProps } from "../types/kbd-props.js";

function resolveSizeMetrics(size: NonNullable<KbdProps["size"]>): {
  readonly padX: number;
  readonly padY: number;
  readonly minWidth: number;
} {
  if (size === "xs") {
    return { padX: 4, padY: 1, minWidth: 18 };
  }
  if (size === "md") {
    return { padX: 8, padY: 3, minWidth: 26 };
  }
  return { padX: 6, padY: 2, minWidth: 22 };
}

export function resolveKbdStyle(
  tokens: CompiledTokenSet,
  config: ResolvedVolouxConfig,
  scheme: "light" | "dark",
  options: { readonly size: NonNullable<KbdProps["size"]>; readonly pressed: boolean },
): { readonly keycapStyle: PrimitiveStyle; readonly textStyle: PrimitiveStyle } {
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const scale = tokens.typography[options.size];
  const { padX, padY, minWidth } = resolveSizeMetrics(options.size);
  const baseBorderWidth = Math.max(1, config.surface.border.width);
  const hasElevation = config.surface.elevation.model !== "none";

  const bevelShadow =
    scheme === "dark"
      ? `0 1px 0 ${schemeTokens.borderStrong}, inset 0 1px 0 rgba(255, 255, 255, 0.08)`
      : `0 1px 0 ${schemeTokens.borderStrong}, 0 1px 2px rgba(0, 0, 0, 0.06)`;

  const keycapStyle: PrimitiveStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth,
    paddingInline: padX,
    paddingBlock: padY,
    borderBottomWidth: baseBorderWidth,
    boxShadow: !hasElevation || options.pressed ? undefined : bevelShadow,
    transition:
      "box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
  };

  const textStyle: PrimitiveStyle = {
    fontFamily: config.typography.fontFamily.mono.join(", "),
    fontSize: scale.fontSize,
    lineHeight: `${String(scale.lineHeight)}px`,
    fontWeight: resolveFontWeight(config.typography.weights.medium),
    color: schemeTokens.foreground,
    textTransform: config.typography.uiTransform === "uppercase" ? "uppercase" : undefined,
    whiteSpace: "nowrap",
  };

  return { keycapStyle, textStyle };
}
