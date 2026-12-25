import type { FuzzyMatchResult } from "../types/fuzzy_match_result.js";

export class FuzzyMatcher {
  static fuzzyFilterItems<T>(
    items: readonly T[],
    query: string,
    getText: (item: T) => string,
  ): ReadonlyArray<FuzzyMatchResult<T>> {
    const trimmed = query.trim();
    const matches: Array<FuzzyMatchResult<T>> = [];

    for (const item of items) {
      const text = getText(item);
      const result = FuzzyMatcher.#scoreCandidate(trimmed, text);
      if (result !== null) {
        matches.push({ item, score: result.score, spans: result.spans });
      }
    }

    matches.sort((a, b) => b.score - a.score);
    return matches;
  }

  static #scoreCandidate(
    query: string,
    text: string,
  ): { readonly score: number; readonly spans: ReadonlyArray<readonly [number, number]> } | null {
    const lowerQuery = query.toLowerCase();
    const lowerText = text.toLowerCase();

    if (lowerQuery.length === 0) {
      return { score: 1, spans: [] };
    }

    const matchedIndices: number[] = [];
    let queryIndex = 0;

    for (
      let textIndex = 0;
      textIndex < lowerText.length && queryIndex < lowerQuery.length;
      textIndex += 1
    ) {
      if (lowerText[textIndex] === lowerQuery[queryIndex]) {
        matchedIndices.push(textIndex);
        queryIndex += 1;
      }
    }

    if (queryIndex < lowerQuery.length) {
      return null;
    }

    let score = 0;
    for (let i = 0; i < matchedIndices.length; i += 1) {
      const idx = matchedIndices[i];
      if (idx === undefined) {
        continue;
      }
      score += 10;
      if (idx === 0) {
        score += 15;
      }
      const prevIdx = i > 0 ? matchedIndices[i - 1] : undefined;
      if (prevIdx !== undefined && idx === prevIdx + 1) {
        score += 12;
      }
      if (idx > 0) {
        const prevChar = text[idx - 1];
        if (prevChar === " " || prevChar === "-" || prevChar === "_" || prevChar === "/") {
          score += 8;
        }
      }
    }

    score -= text.length - query.length;

    const spans: Array<readonly [number, number]> = [];
    let spanStart = matchedIndices[0];
    let spanEnd = spanStart;

    for (let i = 1; i < matchedIndices.length; i += 1) {
      const current = matchedIndices[i];
      if (current !== undefined && spanEnd !== undefined && current === spanEnd + 1) {
        spanEnd = current;
      } else if (spanStart !== undefined && spanEnd !== undefined) {
        spans.push([spanStart, spanEnd + 1]);
        spanStart = current;
        spanEnd = current;
      }
    }
    if (spanStart !== undefined && spanEnd !== undefined) {
      spans.push([spanStart, spanEnd + 1]);
    }

    return { score, spans };
  }

  fuzzyFilterItems<T>(
    items: readonly T[],
    query: string,
    getText: (item: T) => string,
  ): ReadonlyArray<FuzzyMatchResult<T>> {
    return FuzzyMatcher.fuzzyFilterItems(items, query, getText);
  }
}
