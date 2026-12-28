import type { DataTableColumn } from "./data_table_column.js";

export interface DataTableCellEditorProps {
  readonly ariaLabel: string;
  readonly align: DataTableColumn["align"];
  readonly initialValue: string;
  readonly testId?: string | undefined;
  /**
   * Called once: with the new value, or `null` when the edit was cancelled. `columnStep` leads to
   * the cell that takes the focus next, and is `null` when the focus went somewhere else.
   */
  readonly onSettle: (value: string | null, columnStep: -1 | 0 | 1 | null) => void;
}
