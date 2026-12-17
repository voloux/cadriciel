import type { DiffDisplayRow } from "./diff_display_row.js";
import type { DiffLineRow } from "./diff_line_row.js";

export type DiffSplitDisplayRow =
  | { readonly kind: "folded"; readonly row: Extract<DiffDisplayRow, { readonly kind: "folded" }> }
  | {
      readonly kind: "pair";
      readonly key: string;
      readonly left: DiffLineRow | null;
      readonly right: DiffLineRow | null;
    };
