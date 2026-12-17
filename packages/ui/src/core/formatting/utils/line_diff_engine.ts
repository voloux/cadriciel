import type { LineDiffEntry } from "../types/line_diff_entry.js";
import type { LineDiffResult } from "../types/line_diff_result.js";

export class LineDiffEngine {
  static computeLineDiff(
    beforeText: string,
    afterText: string,
    options?: { readonly contextLines?: number | undefined },
  ): LineDiffResult {
    const contextLines = Math.max(0, Math.floor(options?.contextLines ?? 3));
    const beforeLines = beforeText.length === 0 ? [] : beforeText.split("\n");
    const afterLines = afterText.length === 0 ? [] : afterText.split("\n");

    const m = beforeLines.length;
    const n = afterLines.length;

    const dp: number[][] = Array.from({ length: m + 1 }, () =>
      Array.from({ length: n + 1 }, () => 0),
    );

    for (let i = m - 1; i >= 0; i -= 1) {
      const row = dp[i];
      const nextRow = dp[i + 1];
      if (row === undefined || nextRow === undefined) {
        continue;
      }
      for (let j = n - 1; j >= 0; j -= 1) {
        if (beforeLines[i] === afterLines[j]) {
          row[j] = (nextRow[j + 1] ?? 0) + 1;
        } else {
          row[j] = Math.max(nextRow[j] ?? 0, row[j + 1] ?? 0);
        }
      }
    }

    const rawLines: LineDiffEntry[] = [];
    let i = 0;
    let j = 0;
    let additions = 0;
    let deletions = 0;

    while (i < m && j < n) {
      const beforeLine = beforeLines[i] ?? "";
      const afterLine = afterLines[j] ?? "";
      if (beforeLine === afterLine) {
        rawLines.push({
          type: "equal",
          content: beforeLine,
          oldLineNumber: i + 1,
          newLineNumber: j + 1,
        });
        i += 1;
        j += 1;
      } else if ((dp[i + 1]?.[j] ?? 0) >= (dp[i]?.[j + 1] ?? 0)) {
        rawLines.push({
          type: "removed",
          content: beforeLine,
          oldLineNumber: i + 1,
          newLineNumber: null,
        });
        deletions += 1;
        i += 1;
      } else {
        rawLines.push({
          type: "added",
          content: afterLine,
          oldLineNumber: null,
          newLineNumber: j + 1,
        });
        additions += 1;
        j += 1;
      }
    }

    while (i < m) {
      rawLines.push({
        type: "removed",
        content: beforeLines[i] ?? "",
        oldLineNumber: i + 1,
        newLineNumber: null,
      });
      deletions += 1;
      i += 1;
    }

    while (j < n) {
      rawLines.push({
        type: "added",
        content: afterLines[j] ?? "",
        oldLineNumber: null,
        newLineNumber: j + 1,
      });
      additions += 1;
      j += 1;
    }

    const keepMask: boolean[] = Array.from({ length: rawLines.length }, () => false);
    for (let idx = 0; idx < rawLines.length; idx += 1) {
      const entry = rawLines[idx];
      if (entry !== undefined && entry.type !== "equal") {
        const start = Math.max(0, idx - contextLines);
        const end = Math.min(rawLines.length - 1, idx + contextLines);
        for (let k = start; k <= end; k += 1) {
          keepMask[k] = true;
        }
      }
    }

    const hasChanges = additions > 0 || deletions > 0;
    if (!hasChanges) {
      if (rawLines.length <= contextLines * 2 + 1) {
        return { lines: rawLines, additions: 0, deletions: 0 };
      }
      return {
        lines: [{ type: "folded", hiddenCount: rawLines.length }],
        additions: 0,
        deletions: 0,
      };
    }

    const folded: Array<LineDiffResult["lines"][number]> = [];
    let hiddenRun = 0;

    for (let idx = 0; idx < rawLines.length; idx += 1) {
      const entry = rawLines[idx];
      if (entry === undefined) {
        continue;
      }
      if (keepMask[idx] === true) {
        if (hiddenRun > 0) {
          folded.push({ type: "folded", hiddenCount: hiddenRun });
          hiddenRun = 0;
        }
        folded.push(entry);
      } else {
        hiddenRun += 1;
      }
    }

    if (hiddenRun > 0) {
      folded.push({ type: "folded", hiddenCount: hiddenRun });
    }

    return { lines: folded, additions, deletions };
  }

  computeLineDiff(
    beforeText: string,
    afterText: string,
    options?: { readonly contextLines?: number | undefined },
  ): LineDiffResult {
    return LineDiffEngine.computeLineDiff(beforeText, afterText, options);
  }
}
