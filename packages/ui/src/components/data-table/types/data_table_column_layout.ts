import type { DataTablePinLayout } from "./data_table_pin_layout.js";

/** What all cells need to know about the columns around them. */
export interface DataTableColumnLayout {
  readonly pinLayout: DataTablePinLayout;
  /** The column that takes the room that is left. */
  readonly flexibleColumnId: string | undefined;
  readonly showLeftShadow: boolean;
  readonly showRightShadow: boolean;
}
