import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ButtonMetrics } from "../types/button-metrics.js";
import type { ButtonSize } from "../types/button-size.js";

const HORIZONTAL_PADDING_KEY: Record<ButtonSize, string> = {
  xs: "2",
  sm: "2.5",
  md: "3.5",
  lg: "4",
  xl: "5",
};

const HORIZONTAL_PADDING_FALLBACK: Record<ButtonSize, number> = {
  xs: 8,
  sm: 10,
  md: 14,
  lg: 16,
  xl: 20,
};

const CONTROL_FONT_SIZE_BY_SIZE: Record<ButtonSize, number> = {
  xs: 12,
  sm: 13,
  md: 14,
  lg: 15,
  xl: 16,
};

const ICON_SIZE_BY_SIZE: Record<ButtonSize, number> = { xs: 14, sm: 15, md: 16, lg: 18, xl: 20 };

const GAP_KEY: Record<ButtonSize, string> = { xs: "1", sm: "1.5", md: "2", lg: "2", xl: "2.5" };
const GAP_FALLBACK: Record<ButtonSize, number> = { xs: 4, sm: 6, md: 8, lg: 8, xl: 10 };

export function resolveButtonMetrics(
  tokens: CompiledTokenSet,
  size: ButtonSize,
  baseSize = 16,
  shape: "rounded" | "pill" | "sharp" = "rounded",
): ButtonMetrics {
  const typo = tokens.typography[size];
  const height = tokens.controlHeights[size];
  const scale = baseSize / 16;
  const fontSize = Math.round(CONTROL_FONT_SIZE_BY_SIZE[size] * scale * 100) / 100;
  const lineHeight = Math.round(fontSize * 1.4);

  let radius = tokens.radii.md;
  if (size === "xs" || size === "sm") {
    radius = tokens.radii.sm;
  } else if (size === "lg" || size === "xl") {
    radius = tokens.radii.lg;
  }

  if (shape === "pill") {
    radius = tokens.radii.full;
  } else if (shape === "sharp") {
    radius = 0;
  }

  return {
    height,
    paddingInline:
      tokens.spacing[HORIZONTAL_PADDING_KEY[size]] ?? HORIZONTAL_PADDING_FALLBACK[size],
    fontSize,
    lineHeight,
    letterSpacing: typo.letterSpacing,
    gap: tokens.spacing[GAP_KEY[size]] ?? GAP_FALLBACK[size],
    iconSize: ICON_SIZE_BY_SIZE[size],
    radius,
  };
}
