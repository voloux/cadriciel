import { fuzzyFilterItems } from "@voloux/ui/core";

import type { CommandPaletteItem } from "../types/command-palette-item.js";
import type { OrderedCommandItem } from "../types/ordered-command-item.js";

function buildSearchText(item: CommandPaletteItem): string {
  const parts: string[] = [item.label];
  if (item.description !== undefined && item.description.length > 0) {
    parts.push(item.description);
  }
  if (item.group !== undefined && item.group.length > 0) {
    parts.push(item.group);
  }
  if (item.keywords !== undefined && item.keywords.length > 0) {
    parts.push(item.keywords.join(" "));
  }
  return parts.join(" ");
}

function extractQueriesForRange(
  searchText: string,
  rangeStart: number,
  rangeEnd: number,
  spans: ReadonlyArray<readonly [number, number]>,
): readonly string[] {
  if (rangeEnd <= rangeStart) {
    return [];
  }
  const queries: string[] = [];
  const seen = new Set<string>();
  for (const [spanStart, spanEnd] of spans) {
    const overlapStart = Math.max(spanStart, rangeStart);
    const overlapEnd = Math.min(spanEnd, rangeEnd);
    if (overlapEnd > overlapStart) {
      const slice = searchText.slice(overlapStart, overlapEnd);
      if (slice.length > 0 && !seen.has(slice)) {
        seen.add(slice);
        queries.push(slice);
      }
    }
  }
  return queries;
}

export function orderCommandItems(
  items: readonly CommandPaletteItem[],
  query: string,
  recentIds: readonly string[] | undefined,
): readonly OrderedCommandItem[] {
  const trimmed = query.trim();
  if (trimmed.length > 0) {
    return fuzzyFilterItems(items, trimmed, buildSearchText).map((match) => {
      const searchText = buildSearchText(match.item);
      const labelEnd = match.item.label.length;
      const labelQueries = extractQueriesForRange(searchText, 0, labelEnd, match.spans);
      const { description } = match.item;
      const hasDescription = description !== undefined && description.length > 0;
      const descriptionStart = labelEnd + 1;
      const descriptionEnd = hasDescription
        ? descriptionStart + description.length
        : descriptionStart;
      const descriptionQueries = hasDescription
        ? extractQueriesForRange(searchText, descriptionStart, descriptionEnd, match.spans)
        : [];

      return { item: match.item, spans: match.spans, labelQueries, descriptionQueries };
    });
  }

  if (recentIds === undefined || recentIds.length === 0) {
    return items.map((item) => ({ item, spans: [], labelQueries: [], descriptionQueries: [] }));
  }

  const byId = new Map<string, CommandPaletteItem>();
  for (const item of items) {
    byId.set(item.id, item);
  }

  const ordered: OrderedCommandItem[] = [];
  const seen = new Set<string>();

  for (const recentId of recentIds) {
    const found = byId.get(recentId);
    if (found !== undefined && !seen.has(found.id)) {
      ordered.push({ item: found, spans: [], labelQueries: [], descriptionQueries: [] });
      seen.add(found.id);
    }
  }

  for (const item of items) {
    if (!seen.has(item.id)) {
      ordered.push({ item, spans: [], labelQueries: [], descriptionQueries: [] });
      seen.add(item.id);
    }
  }

  return ordered;
}
