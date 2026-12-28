import type { CompiledTokenSet } from "../types/compiled_token_set.js";

/** Sizes of the parts that belong to a line of text, given in pixels for body text of 16px. */
export class TextScaleResolver {
  static readonly #REFERENCE_TEXT_SIZE = 16;
  /** No text is smaller than this, so the icons next to it are not either. */
  static readonly #SMALLEST_SIZE = 10;

  /**
   * The size of an icon or a small shape beside text: it grows and shrinks with the text, in steps
   * of two pixels, so that what was centered on whole pixels still is.
   */
  static resolve(tokens: Pick<CompiledTokenSet, "typography">, sizePx: number): number {
    const scale = tokens.typography.md.fontSize / TextScaleResolver.#REFERENCE_TEXT_SIZE;
    const steps = Math.round((sizePx * scale - sizePx) / 2);
    return Math.max(Math.min(sizePx, TextScaleResolver.#SMALLEST_SIZE), sizePx + steps * 2);
  }

  /**
   * The size of a box around text or an icon, such as a small button or a badge: it grows with its
   * content, but never gets smaller, so that it stays easy to press.
   */
  static resolveRoom(tokens: Pick<CompiledTokenSet, "typography">, sizePx: number): number {
    return Math.max(sizePx, TextScaleResolver.resolve(tokens, sizePx));
  }
}
