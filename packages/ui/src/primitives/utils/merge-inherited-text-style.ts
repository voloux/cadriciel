import type { InheritedTextStyle } from "@voloux/ui/surface";

export function mergeInheritedTextStyle(
  parent: InheritedTextStyle | null,
  extracted: Record<string, unknown>,
): InheritedTextStyle {
  return {
    color: typeof extracted.color === "string" ? extracted.color : parent?.color,
    fontFamily:
      typeof extracted.fontFamily === "string" ? extracted.fontFamily : parent?.fontFamily,
    fontSize: typeof extracted.fontSize === "number" ? extracted.fontSize : parent?.fontSize,
    fontWeight:
      typeof extracted.fontWeight === "string" || typeof extracted.fontWeight === "number"
        ? extracted.fontWeight
        : parent?.fontWeight,
    lineHeight:
      typeof extracted.lineHeight === "number" ? extracted.lineHeight : parent?.lineHeight,
    letterSpacing:
      typeof extracted.letterSpacing === "number" ? extracted.letterSpacing : parent?.letterSpacing,
  };
}
