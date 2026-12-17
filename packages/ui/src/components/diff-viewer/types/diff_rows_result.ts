import type { DiffDisplayRow } from "./diff_display_row.js";

export interface DiffRowsResult {
  readonly rows: readonly DiffDisplayRow[];
  readonly additions: number;
  readonly deletions: number;
}
