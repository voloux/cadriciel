import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { TextFieldMetrics } from "../types/text-field-metrics.js";
import type { TextFieldSize } from "../types/text-field-size.js";

const PADDING_KEY: Record<TextFieldSize, string> = { sm: "2.5", md: "3", lg: "3.5" };
const PADDING_FALLBACK: Record<TextFieldSize, number> = { sm: 10, md: 12, lg: 14 };

const INPUT_FONT_SIZE_BY_SIZE: Record<TextFieldSize, number> = { sm: 13, md: 14, lg: 15 };
const ICON_SIZE_BY_SIZE: Record<TextFieldSize, number> = { sm: 14, md: 16, lg: 18 };

export function resolveTextFieldMetrics(
  tokens: CompiledTokenSet,
  size: TextFieldSize,
  baseSize = 16,
  shape: "rounded" | "pill" | "sharp" = "rounded",
): TextFieldMetrics {
  const height = tokens.controlHeights[size];
  const scale = baseSize / 16;
  const fontSize = Math.round(INPUT_FONT_SIZE_BY_SIZE[size] * scale * 100) / 100;
  const lineHeight = Math.round(fontSize * 1.4);

  let radius = tokens.radii.md;
  if (size === "sm") {
    radius = tokens.radii.sm;
  } else if (size === "lg") {
    radius = tokens.radii.lg;
  }

  if (shape === "pill") {
    radius = tokens.radii.full;
  } else if (shape === "sharp") {
    radius = 0;
  }

  return {
    height,
    paddingInline: tokens.spacing[PADDING_KEY[size]] ?? PADDING_FALLBACK[size],
    fontSize,
    lineHeight,
    radius,
    gap: tokens.spacing["2"] ?? 8,
    iconSize: ICON_SIZE_BY_SIZE[size],
  };
}
