import { resolveFontWeight } from "./resolve-font-weight.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";

interface ButtonTextStyle {
  readonly fontWeight: NonNullable<PrimitiveStyle["fontWeight"]>;
  readonly textTransform: "uppercase" | undefined;
  readonly letterSpacing: string;
}

/**
 * Label typography shared by every button-like control so they all follow
 * `config.defaults.button.fontWeight` / `textTransform` (falling back to
 * `config.typography.uiTransform`) exactly like `Button` does.
 */
export function resolveButtonTextStyle(
  config: ResolvedVolouxConfig,
  baseLetterSpacingEm: number,
): ButtonTextStyle {
  const transform =
    config.defaults.button.textTransform !== "none"
      ? config.defaults.button.textTransform
      : config.typography.uiTransform;
  const isUppercase = transform === "uppercase";
  const letterSpacing = isUppercase
    ? Math.round((baseLetterSpacingEm + 0.04) * 1000) / 1000
    : baseLetterSpacingEm;
  return {
    fontWeight: resolveFontWeight(config.typography.weights[config.defaults.button.fontWeight]),
    textTransform: isUppercase ? "uppercase" : undefined,
    letterSpacing: `${String(letterSpacing)}em`,
  };
}
