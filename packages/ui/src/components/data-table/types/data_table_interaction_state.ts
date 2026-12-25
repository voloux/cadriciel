import type { DataTableCellPosition } from "./data_table_cell_position.js";

/** What the pointer, the keyboard, and the scroll position are doing in a table right now. */
export interface DataTableInteractionState {
  /** The row that holds the focus, or held it last. */
  readonly activeRowId: string | null;
  /** The column of the active cell of a table with `gridNavigation`. */
  readonly activeColumnId: string | null;
  /** The cell from which a range of cells is marked up to the active one. */
  readonly rangeAnchor: DataTableCellPosition | null;
  readonly editingCell: DataTableCellPosition | null;
  readonly resizingColumnId: string | null;
  readonly draggingColumnId: string | null;
  readonly columnDropTargetId: string | null;
  readonly draggingRowId: string | null;
  readonly rowDropTargetId: string | null;
  readonly showLeftShadow: boolean;
  readonly showRightShadow: boolean;
  /** Height of the sticky header once it has been measured. */
  readonly headerHeight: number | null;
  /** Whether the header and all rows need more room than `viewportHeight`. */
  readonly isTallerThanViewport: boolean;
  readonly announcement: string;
}
