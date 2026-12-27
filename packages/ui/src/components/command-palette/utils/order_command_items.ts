import { FuzzyMatcher } from "@voloux/ui/core";

import { buildCommandSearchText } from "./build_command_search_text.js";
import { extractCommandQueryRange } from "./extract_command_query_range.js";
import { groupCommandItems } from "./group_command_items.js";

import type { CommandPaletteItem } from "../types/command_palette_item.js";
import type { OrderedCommandItem } from "../types/ordered_command_item.js";

export function orderCommandItems(
  items: readonly CommandPaletteItem[],
  query: string,
  recentIds: readonly string[] | undefined,
): readonly OrderedCommandItem[] {
  const trimmed = query.trim();
  if (trimmed.length > 0) {
    const matches = FuzzyMatcher.fuzzyFilterItems(items, trimmed, buildCommandSearchText);
    const ranked = matches.map((match): OrderedCommandItem => {
      const searchText = buildCommandSearchText(match.item);
      const labelEnd = match.item.label.length;
      const labelQueries = extractCommandQueryRange(searchText, 0, labelEnd, match.spans);
      const { description } = match.item;
      const hasDescription = description !== undefined && description.length > 0;
      const descriptionStart = labelEnd + 1;
      const descriptionEnd = hasDescription
        ? descriptionStart + description.length
        : descriptionStart;
      const descriptionQueries = hasDescription
        ? extractCommandQueryRange(searchText, descriptionStart, descriptionEnd, match.spans)
        : [];

      return { item: match.item, spans: match.spans, labelQueries, descriptionQueries };
    });
    return groupCommandItems(ranked);
  }

  if (recentIds === undefined || recentIds.length === 0) {
    return groupCommandItems(
      items.map((item) => ({ item, spans: [], labelQueries: [], descriptionQueries: [] })),
    );
  }

  const byId = new Map<string, CommandPaletteItem>();
  for (const item of items) {
    byId.set(item.id, item);
  }

  const recent: OrderedCommandItem[] = [];
  const others: OrderedCommandItem[] = [];
  const seen = new Set<string>();

  for (const recentId of recentIds) {
    const found = byId.get(recentId);
    if (found !== undefined && !seen.has(found.id)) {
      recent.push({ item: found, spans: [], labelQueries: [], descriptionQueries: [] });
      seen.add(found.id);
    }
  }

  for (const item of items) {
    if (!seen.has(item.id)) {
      others.push({ item, spans: [], labelQueries: [], descriptionQueries: [] });
      seen.add(item.id);
    }
  }

  return [...recent, ...groupCommandItems(others)];
}
