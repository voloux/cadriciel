import type { DiffDisplayRow } from "../types/diff_display_row.js";
import type { DiffLineRow } from "../types/diff_line_row.js";
import type { DiffSplitDisplayRow } from "../types/diff_split_display_row.js";

export function buildSplitDisplayRows(
  rows: readonly DiffDisplayRow[],
): readonly DiffSplitDisplayRow[] {
  const result: DiffSplitDisplayRow[] = [];
  let index = 0;

  while (index < rows.length) {
    const row = rows[index];
    if (row === undefined) {
      index += 1;
      continue;
    }
    if (row.kind === "folded") {
      result.push({ kind: "folded", row });
      index += 1;
      continue;
    }
    if (row.type === "equal") {
      result.push({ kind: "pair", key: row.key, left: row, right: row });
      index += 1;
      continue;
    }

    const removedBatch: DiffLineRow[] = [];
    const addedBatch: DiffLineRow[] = [];

    while (index < rows.length) {
      const candidate = rows[index];
      if (candidate?.kind === "line" && candidate.type === "removed") {
        removedBatch.push(candidate);
        index += 1;
      } else {
        break;
      }
    }

    while (index < rows.length) {
      const candidate = rows[index];
      if (candidate?.kind === "line" && candidate.type === "added") {
        addedBatch.push(candidate);
        index += 1;
      } else {
        break;
      }
    }

    const pairCount = Math.max(removedBatch.length, addedBatch.length);
    for (let offset = 0; offset < pairCount; offset += 1) {
      const left = removedBatch[offset] ?? null;
      const right = addedBatch[offset] ?? null;
      result.push({
        kind: "pair",
        key: `split-${left?.key ?? "empty"}-${right?.key ?? "empty"}-${String(offset)}`,
        left,
        right,
      });
    }
  }

  return result;
}
