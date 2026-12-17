/**
 * Grapheme- and word-aware caret math. Deleting "one character" must remove a whole user- perceived
 * character (an emoji with modifiers, a flag, or a letter with combining marks), so offsets are
 * computed with `Intl.Segmenter` when available and code points otherwise.
 */
export class RichTextTextBoundary {
  static readonly #WORD_CHAR = /[\p{L}\p{N}_]/u;
  static readonly #WHITESPACE = /\s/u;

  static #graphemeSegmenter: Intl.Segmenter | null | undefined;

  static #getGraphemeSegmenter(): Intl.Segmenter | null {
    if (RichTextTextBoundary.#graphemeSegmenter === undefined) {
      RichTextTextBoundary.#graphemeSegmenter =
        typeof Intl.Segmenter === "function"
          ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
          : null;
    }
    return RichTextTextBoundary.#graphemeSegmenter;
  }

  static #graphemeBoundaries(text: string): readonly number[] {
    const segmenter = RichTextTextBoundary.#getGraphemeSegmenter();
    const boundaries: number[] = [0];
    if (segmenter === null) {
      let index = 0;
      for (const char of text) {
        index += char.length;
        boundaries.push(index);
      }
      return boundaries;
    }
    for (const segment of segmenter.segment(text)) {
      boundaries.push(segment.index + segment.segment.length);
    }
    return boundaries;
  }

  static previousGraphemeOffset(text: string, offset: number): number {
    if (offset <= 0) {
      return 0;
    }
    const boundaries = RichTextTextBoundary.#graphemeBoundaries(text);
    let result = 0;
    for (const boundary of boundaries) {
      if (boundary >= offset) {
        break;
      }
      result = boundary;
    }
    return result;
  }

  static nextGraphemeOffset(text: string, offset: number): number {
    if (offset >= text.length) {
      return text.length;
    }
    const boundaries = RichTextTextBoundary.#graphemeBoundaries(text);
    for (const boundary of boundaries) {
      if (boundary > offset) {
        return boundary;
      }
    }
    return text.length;
  }

  static #isWordChar(char: string | undefined): boolean {
    return char !== undefined && RichTextTextBoundary.#WORD_CHAR.test(char);
  }

  static #isWhitespace(char: string | undefined): boolean {
    return char !== undefined && RichTextTextBoundary.#WHITESPACE.test(char);
  }

  /** Offset of the start of the word before `offset`, skipping trailing whitespace first. */
  static previousWordOffset(text: string, offset: number): number {
    let index = Math.min(offset, text.length);
    while (index > 0 && RichTextTextBoundary.#isWhitespace(text[index - 1])) {
      index -= 1;
    }
    if (index > 0 && !RichTextTextBoundary.#isWordChar(text[index - 1])) {
      while (
        index > 0 &&
        !RichTextTextBoundary.#isWordChar(text[index - 1]) &&
        !RichTextTextBoundary.#isWhitespace(text[index - 1])
      ) {
        index -= 1;
      }
      return index;
    }
    while (index > 0 && RichTextTextBoundary.#isWordChar(text[index - 1])) {
      index -= 1;
    }
    return index;
  }

  /** Offset of the end of the word after `offset`, skipping leading whitespace first. */
  static nextWordOffset(text: string, offset: number): number {
    let index = Math.max(0, offset);
    while (index < text.length && RichTextTextBoundary.#isWhitespace(text[index])) {
      index += 1;
    }
    if (index < text.length && !RichTextTextBoundary.#isWordChar(text[index])) {
      while (
        index < text.length &&
        !RichTextTextBoundary.#isWordChar(text[index]) &&
        !RichTextTextBoundary.#isWhitespace(text[index])
      ) {
        index += 1;
      }
      return index;
    }
    while (index < text.length && RichTextTextBoundary.#isWordChar(text[index])) {
      index += 1;
    }
    return index;
  }

  /** Offset of the start of the visual line (after the previous soft line break). */
  static lineStartOffset(text: string, offset: number): number {
    const index = text.lastIndexOf("\n", Math.max(0, offset - 1));
    return index === -1 ? 0 : index + 1;
  }

  /** Offset of the end of the line (before the next soft line break). */
  static lineEndOffset(text: string, offset: number): number {
    const index = text.indexOf("\n", offset);
    return index === -1 ? text.length : index;
  }

  static countWords(text: string): number {
    const matches = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu);
    return matches === null ? 0 : matches.length;
  }

  static countCharacters(text: string): number {
    return RichTextTextBoundary.#graphemeBoundaries(text).length - 1;
  }
}
