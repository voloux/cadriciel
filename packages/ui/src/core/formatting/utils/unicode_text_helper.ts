/**
 * Grapheme-cluster and word-boundary utilities powered by `Intl.Segmenter` with safe code-point
 * fallbacks so emoji ZWJ sequences, combining diacritics, and non-space-delimited scripts (CJK,
 * Thai) are counted and sliced without corrupting codepoints.
 */
export class UnicodeTextHelper {
  static readonly #graphemeCache = new Map<string, Intl.Segmenter | null>();
  static readonly #wordCache = new Map<string, Intl.Segmenter | null>();

  static countGraphemes(text: string, locale?: string): number {
    if (text.length === 0) {
      return 0;
    }
    const segmenter = UnicodeTextHelper.#getSegmenter("grapheme", locale);
    if (segmenter !== null) {
      let count = 0;
      for (const _entry of segmenter.segment(text)) {
        count += 1;
      }
      return count;
    }
    let count = 0;
    for (const _cp of text) {
      count += 1;
    }
    return count;
  }

  static sliceGraphemes(text: string, start: number, end?: number, locale?: string): string {
    if (text.length === 0) {
      return "";
    }
    const segmenter = UnicodeTextHelper.#getSegmenter("grapheme", locale);
    const units: string[] = [];
    if (segmenter !== null) {
      for (const entry of segmenter.segment(text)) {
        units.push(entry.segment);
      }
    } else {
      for (const cp of text) {
        units.push(cp);
      }
    }
    return units.slice(start, end).join("");
  }

  static firstGrapheme(text: string, locale?: string): string {
    if (text.length === 0) {
      return "";
    }
    const segmenter = UnicodeTextHelper.#getSegmenter("grapheme", locale);
    if (segmenter !== null) {
      const iter = segmenter.segment(text)[Symbol.iterator]();
      const first = iter.next();
      return first.done === true ? "" : first.value.segment;
    }
    const iter = text[Symbol.iterator]();
    const first = iter.next();
    return first.done === true ? "" : first.value;
  }

  static countWords(text: string, locale?: string): number {
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      return 0;
    }
    const segmenter = UnicodeTextHelper.#getSegmenter("word", locale);
    if (segmenter !== null) {
      let count = 0;
      for (const entry of segmenter.segment(trimmed)) {
        if (entry.isWordLike === true) {
          count += 1;
        }
      }
      return count;
    }
    return trimmed.split(/\s+/u).filter((part) => part.length > 0).length;
  }

  static #getSegmenter(granularity: "grapheme" | "word", locale?: string): Intl.Segmenter | null {
    const cache =
      granularity === "grapheme" ? UnicodeTextHelper.#graphemeCache : UnicodeTextHelper.#wordCache;
    const key = locale ?? "__default__";
    const cached = cache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
      try {
        const instance = new Intl.Segmenter(locale, { granularity });
        cache.set(key, instance);
        return instance;
      } catch {
        cache.set(key, null);
        return null;
      }
    }
    cache.set(key, null);
    return null;
  }
}
