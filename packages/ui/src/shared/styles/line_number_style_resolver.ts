import type { PrimitiveStyle } from "@voloux/ui/primitives";

/**
 * The column of line numbers in front of code. Every row reserves room for the longest number, so
 * the code stays aligned in any monospace font and at any text size.
 */
export class LineNumberStyleResolver {
  static resolve(lineCount: number, fontSize: number, gapEnd = 0): PrimitiveStyle {
    const digits = Math.max(2, String(lineCount).length);
    return {
      flexShrink: 0,
      // `ch` measures the actual font. React Native has no such unit and uses the estimate.
      flexBasis: Math.ceil(digits * fontSize * 0.6) + gapEnd,
      minWidth: `calc(${String(digits)}ch + ${String(gapEnd)}px)`,
      paddingInlineEnd: gapEnd,
      textAlign: "right",
      fontVariantNumeric: "tabular-nums",
    };
  }
}
