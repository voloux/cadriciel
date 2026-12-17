import type { FlattenedSelectOption } from "../types/flattened_select_option.js";
import type { SelectOption } from "../types/select_option.js";
import type { SelectOptionGroup } from "../types/select_option_group.js";

export function flattenSelectOptions(
  entries: ReadonlyArray<SelectOption | SelectOptionGroup>,
  query: string,
): readonly FlattenedSelectOption[] {
  const normalizedQuery = query.trim().toLowerCase();
  const result: FlattenedSelectOption[] = [];

  for (const entry of entries) {
    if ("options" in entry) {
      let addedInGroup = false;
      for (const opt of entry.options) {
        const matches =
          normalizedQuery.length === 0 ||
          opt.label.toLowerCase().includes(normalizedQuery) ||
          (opt.description?.toLowerCase().includes(normalizedQuery) ?? false);
        if (matches) {
          result.push({ option: opt, groupLabel: entry.label, isFirstInGroup: !addedInGroup });
          addedInGroup = true;
        }
      }
    } else {
      const matches =
        normalizedQuery.length === 0 ||
        entry.label.toLowerCase().includes(normalizedQuery) ||
        (entry.description?.toLowerCase().includes(normalizedQuery) ?? false);
      if (matches) {
        result.push({ option: entry, isFirstInGroup: false });
      }
    }
  }

  return result;
}
