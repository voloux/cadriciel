import type { DataTableNodeKind } from "./data_table_node_kind.js";

export interface DataTablePendingFocus {
  readonly kind: DataTableNodeKind;
  readonly id: string;
}
