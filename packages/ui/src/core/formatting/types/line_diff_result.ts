import type { LineDiffEntry } from "./line_diff_entry.js";

export interface LineDiffResult {
  readonly lines: ReadonlyArray<
    LineDiffEntry | { readonly type: "folded"; readonly hiddenCount: number }
  >;
  readonly additions: number;
  readonly deletions: number;
}
