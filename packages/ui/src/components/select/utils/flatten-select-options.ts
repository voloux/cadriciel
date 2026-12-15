import type { FlattenedSelectOption } from "../types/flattened-select-option.js";
import type { SelectOptionGroup } from "../types/select-option-group.js";
import type { SelectOption } from "../types/select-option.js";

function isOptionGroup(item: SelectOption | SelectOptionGroup): item is SelectOptionGroup {
  return "options" in item;
}

export function flattenSelectOptions(
  entries: ReadonlyArray<SelectOption | SelectOptionGroup>,
  query: string,
): readonly FlattenedSelectOption[] {
  const normalizedQuery = query.trim().toLowerCase();
  const result: FlattenedSelectOption[] = [];

  for (const entry of entries) {
    if (isOptionGroup(entry)) {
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
