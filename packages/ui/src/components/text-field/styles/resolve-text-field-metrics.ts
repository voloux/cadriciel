import type { CompiledTokenSet } from "@voloux/tokens";

import type { TextFieldMetrics } from "../types/text-field-metrics.js";
import type { TextFieldSize } from "../types/text-field-size.js";

const PADDING_KEY: Record<TextFieldSize, string> = { sm: "2.5", md: "3", lg: "3.5" };
const PADDING_FALLBACK: Record<TextFieldSize, number> = { sm: 10, md: 12, lg: 14 };

const ICON_SIZE_BY_SIZE: Record<TextFieldSize, number> = { sm: 14, md: 16, lg: 18 };

export function resolveTextFieldMetrics(
  tokens: CompiledTokenSet,
  size: TextFieldSize,
): TextFieldMetrics {
  const typo = tokens.typography[size];
  const height = tokens.controlHeights[size];

  let radius = tokens.radii.md;
  if (size === "sm") {
    radius = tokens.radii.sm;
  } else if (size === "lg") {
    radius = tokens.radii.lg;
  }

  return {
    height,
    paddingInline: tokens.spacing[PADDING_KEY[size]] ?? PADDING_FALLBACK[size],
    fontSize: typo.fontSize,
    lineHeight: typo.lineHeight,
    radius,
    gap: tokens.spacing["2"] ?? 8,
    iconSize: ICON_SIZE_BY_SIZE[size],
  };
}
