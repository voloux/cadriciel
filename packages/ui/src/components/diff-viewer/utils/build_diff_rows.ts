import { LineDiffEngine } from "@voloux/ui/core";

import type { DiffDisplayRow } from "../types/diff_display_row.js";
import type { DiffRowsResult } from "../types/diff_rows_result.js";

export function buildDiffRows(options: {
  readonly before: string;
  readonly after: string;
  readonly contextLines: number;
  readonly expandedFoldIds: ReadonlySet<string>;
}): DiffRowsResult {
  const { before, after, contextLines, expandedFoldIds } = options;
  const lineCount = Math.max(before.split("\n").length, after.split("\n").length);

  const foldedResult = LineDiffEngine.computeLineDiff(before, after, { contextLines });
  const fullResult = LineDiffEngine.computeLineDiff(before, after, { contextLines: lineCount + 1 });

  const rows: DiffDisplayRow[] = [];
  let fullCursor = 0;
  let foldIndex = 0;

  for (const entry of foldedResult.lines) {
    if (entry.type === "folded") {
      const foldId = `fold-${String(foldIndex)}`;
      foldIndex += 1;

      if (expandedFoldIds.has(foldId)) {
        for (let offset = 0; offset < entry.hiddenCount; offset += 1) {
          const fullLine = fullResult.lines[fullCursor];
          fullCursor += 1;
          if (fullLine !== undefined && fullLine.type !== "folded") {
            rows.push({
              kind: "line",
              key: `line-${String(fullLine.oldLineNumber ?? "x")}-${String(fullLine.newLineNumber ?? "x")}-${fullLine.type}`,
              type: fullLine.type,
              content: fullLine.content,
              oldLineNumber: fullLine.oldLineNumber,
              newLineNumber: fullLine.newLineNumber,
            });
          }
        }
      } else {
        fullCursor += entry.hiddenCount;
        rows.push({ kind: "folded", key: foldId, foldId, hiddenCount: entry.hiddenCount });
      }
    } else {
      fullCursor += 1;
      rows.push({
        kind: "line",
        key: `line-${String(entry.oldLineNumber ?? "x")}-${String(entry.newLineNumber ?? "x")}-${entry.type}`,
        type: entry.type,
        content: entry.content,
        oldLineNumber: entry.oldLineNumber,
        newLineNumber: entry.newLineNumber,
      });
    }
  }

  return { rows, additions: foldedResult.additions, deletions: foldedResult.deletions, lineCount };
}
