import type { HighlightSegment } from "../types/highlight-segment.js";

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function segmentHighlightText(
  text: string,
  queries: readonly string[],
  caseSensitive: boolean,
): readonly HighlightSegment[] {
  if (text.length === 0) {
    return [];
  }

  const normalizedQueries: string[] = [];
  const seen = new Set<string>();
  for (const query of queries) {
    if (query.length === 0) {
      continue;
    }
    const dedupeKey = caseSensitive ? query : query.toLowerCase();
    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey);
      normalizedQueries.push(query);
    }
  }

  if (normalizedQueries.length === 0) {
    return [{ key: `seg-0-${String(text.length)}`, text, isMatch: false, matchIndex: null }];
  }

  normalizedQueries.sort((a, b) => b.length - a.length);
  const pattern = normalizedQueries.map(escapeRegExp).join("|");
  const flags = caseSensitive ? "g" : "gi";
  const regex = new RegExp(pattern, flags);

  const segments: HighlightSegment[] = [];
  let lastIndex = 0;
  let matchCount = 0;
  let match = regex.exec(text);

  while (match !== null) {
    const matchedText = match[0];
    const start = match.index;
    const end = start + matchedText.length;

    if (matchedText.length === 0) {
      regex.lastIndex += 1;
      match = regex.exec(text);
      continue;
    }

    if (start > lastIndex) {
      segments.push({
        key: `seg-${String(lastIndex)}-${String(start)}`,
        text: text.slice(lastIndex, start),
        isMatch: false,
        matchIndex: null,
      });
    }

    segments.push({
      key: `seg-${String(start)}-${String(end)}`,
      text: matchedText,
      isMatch: true,
      matchIndex: matchCount,
    });
    matchCount += 1;
    lastIndex = end;
    match = regex.exec(text);
  }

  if (lastIndex < text.length) {
    segments.push({
      key: `seg-${String(lastIndex)}-${String(text.length)}`,
      text: text.slice(lastIndex),
      isMatch: false,
      matchIndex: null,
    });
  }

  return segments;
}
