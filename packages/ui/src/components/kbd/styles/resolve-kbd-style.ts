import type { ResolvedVolouxConfig } from "@voloux/config";
import type { PrimitiveStyle } from "@voloux/primitives";
import type { CompiledTokenSet } from "@voloux/tokens";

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

  const keycapStyle: PrimitiveStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth,
    paddingInline: padX,
    paddingBlock: padY,
    borderWidth: 1,
    borderBottomWidth: options.pressed ? 1 : 2,
    borderStyle: "solid",
    borderColor: schemeTokens.borderStrong,
    boxShadow: options.pressed
      ? "0 0 0 transparent"
      : `0 2px 0 ${schemeTokens.borderStrong}, 0 3px 4px rgba(0, 0, 0, 0.08)`,
    transition:
      "box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-bottom-width var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
  };

  const textStyle: PrimitiveStyle = {
    fontFamily: config.typography.fontFamily.mono.join(", "),
    fontSize: scale.fontSize,
    lineHeight: scale.lineHeight,
    fontWeight: 500,
    color: schemeTokens.foreground,
    whiteSpace: "nowrap",
  };

  return { keycapStyle, textStyle };
}
