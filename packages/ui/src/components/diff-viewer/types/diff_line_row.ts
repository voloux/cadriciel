import type { DiffDisplayRow } from "./diff_display_row.js";

export type DiffLineRow = Extract<DiffDisplayRow, { readonly kind: "line" }>;
