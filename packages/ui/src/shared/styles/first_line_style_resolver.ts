import type { PrimitiveStyle } from "@voloux/ui/primitives";

/**
 * Puts something small, such as an icon or a check box, on the middle of the first line of the text
 * beside it, in rows whose items start at the top.
 */
export class FirstLineStyleResolver {
  /** For the shape in a row without padding. One that is higher than the line stays inside. */
  static resolveShape(lineHeight: number, sizePx: number): PrimitiveStyle {
    return { marginBlock: Math.max(0, FirstLineStyleResolver.#resolveOffset(lineHeight, sizePx)) };
  }

  /** For the text beside such a shape: it moves down when the shape is higher than its line. */
  static resolveText(lineHeight: number, sizePx: number): PrimitiveStyle {
    return { marginTop: Math.max(0, -FirstLineStyleResolver.#resolveOffset(lineHeight, sizePx)) };
  }

  /**
   * For an icon or a button in a frame with padding. One that is higher than the line reaches into
   * the padding, as far above as below, so that it neither moves the text nor makes the frame
   * higher.
   */
  static resolveInFrame(lineHeight: number, sizePx: number): { readonly marginBlock: number } {
    return { marginBlock: FirstLineStyleResolver.#resolveOffset(lineHeight, sizePx) };
  }

  static #resolveOffset(lineHeight: number, sizePx: number): number {
    return Math.round((lineHeight - sizePx) / 2);
  }
}
