import { normalizeNativeViewStyle } from "./normalize-native-view-style.js";

import type { PrimitiveStyle } from "../types/primitive-style.js";

export function normalizeNativeTextStyle(
  style: PrimitiveStyle | undefined,
  inherited?: Record<string, unknown> | null,
): Record<string, unknown> {
  const base: Record<string, unknown> =
    inherited !== null && inherited !== undefined ? { ...inherited } : {};

  if (style === undefined) {
    return base;
  }

  const inheritedFontSize = typeof base.fontSize === "number" ? base.fontSize : undefined;
  const effectiveStyle: PrimitiveStyle =
    style.fontSize === undefined && inheritedFontSize !== undefined
      ? { ...style, fontSize: inheritedFontSize }
      : style;

  const { viewStyle, extractedTextStyle } = normalizeNativeViewStyle(effectiveStyle);

  return { ...base, ...viewStyle, ...extractedTextStyle };
}
