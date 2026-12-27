import {
  BaseController,
  GesturePhysicsController,
  InputModalityController,
  InputModalityModel,
  isComposingKeyEvent,
  NestedEventGuard,
  isBrowserShortcut,
} from "@voloux/ui/core";
import { DragOwnershipController, FocusScopePrimitiveController } from "@voloux/ui/primitives";

import { DomInteractionController, KeyShortcutMatcher } from "../../../shared/index.js";
import { DataTableModel } from "../models/data_table_model.js";
import { formatCellValue } from "../utils/format_cell_value.js";
import { hasNoButtonsPressed } from "../utils/has_no_buttons_pressed.js";
import { hasShiftKey } from "../utils/has_shift_key.js";
import { readElementBounds } from "../utils/read_element_bounds.js";
import { reorderStringIds } from "../utils/reorder_string_ids.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { DataTableCellEdit } from "../types/data_table_cell_edit.js";
import type { DataTableCellKeyOptions } from "../types/data_table_cell_key_options.js";
import type { DataTableCellPosition } from "../types/data_table_cell_position.js";
import type { DataTableCellRange } from "../types/data_table_cell_range.js";
import type { DataTableColumn } from "../types/data_table_column.js";
import type { DataTableColumnReorderDragState } from "../types/data_table_column_reorder_drag_state.js";
import type { DataTableColumnSlot } from "../types/data_table_column_slot.js";
import type { DataTableColumnWindow } from "../types/data_table_column_window.js";
import type { DataTableKeyEvent } from "../types/data_table_key_event.js";
import type { DataTableModelOptions } from "../types/data_table_model_options.js";
import type { DataTableNodeKind } from "../types/data_table_node_kind.js";
import type { DataTablePendingFocus } from "../types/data_table_pending_focus.js";
import type { DataTablePointerEvent } from "../types/data_table_pointer_event.js";
import type { DataTableProps } from "../types/data_table_props.js";
import type { DataTableResizeDragState } from "../types/data_table_resize_drag_state.js";
import type { DataTableRowEntry } from "../types/data_table_row_entry.js";
import type { DataTableRowReorderDragState } from "../types/data_table_row_reorder_drag_state.js";
import type { DataTableScrollMetrics } from "../types/data_table_scroll_metrics.js";
import type { DataTableTreeAction } from "../types/data_table_tree_action.js";
import type { DataTableViewState } from "../types/data_table_view_state.js";

export class DataTableController<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> extends BaseController<DataTableViewState<T>, DataTableModel<T>> {
  #shiftKey = false;
  #rowShiftKey = false;
  #lastSelectedRowId: string | null = null;
  #resizeDrag: DataTableResizeDragState | null = null;
  #lastResizeClick: { readonly columnId: string; readonly time: number } | null = null;
  #columnDrag: DataTableColumnReorderDragState | null = null;
  #columnDropTarget: string | null = null;
  #rowDrag: DataTableRowReorderDragState | null = null;
  #rowDropTarget: string | null = null;
  #pendingFocus: DataTablePendingFocus | null = null;
  #lastCopiedText = "";
  readonly #nodes: Readonly<Record<DataTableNodeKind, Map<string, unknown>>> = {
    cell: new Map(),
    column: new Map(),
    grip: new Map(),
    row: new Map(),
  };

  constructor(modelOrOptions: DataTableModel<T> | DataTableModelOptions<T>) {
    super(
      modelOrOptions instanceof DataTableModel
        ? modelOrOptions
        : new DataTableModel(modelOrOptions),
    );
  }

  static toCellKey(position: DataTableCellPosition): string {
    return JSON.stringify([position.rowId, position.columnId]);
  }

  /** The cell a key leads to from another one, or `null` for keys that do not move the focus. */
  static resolveCellMove(
    event: Pick<DataTableKeyEvent, "altKey" | "ctrlKey" | "key" | "metaKey">,
    from: { readonly rowIndex: number; readonly columnIndex: number },
    grid: {
      readonly rowCount: number;
      readonly columnCount: number;
      readonly pageRowCount: number;
      readonly isRtl: boolean;
    },
  ): { readonly rowIndex: number; readonly columnIndex: number } | null {
    const { columnCount, isRtl, pageRowCount, rowCount } = grid;
    const inlineStep = isRtl ? -1 : 1;
    const edgeRowStep = event.ctrlKey === true || event.metaKey === true ? rowCount : 0;
    const steps = new Map<string, readonly [rows: number, columns: number]>([
      ["ArrowDown", [1, 0]],
      ["ArrowUp", [-1, 0]],
      ["ArrowRight", [0, inlineStep]],
      ["ArrowLeft", [0, -inlineStep]],
      ["Home", [-edgeRowStep, -columnCount]],
      ["End", [edgeRowStep, columnCount]],
      ["PageDown", [pageRowCount, 0]],
      ["PageUp", [-pageRowCount, 0]],
    ]);
    const step = steps.get(event.key);
    if (step === undefined || event.altKey === true) {
      return null;
    }
    return {
      rowIndex: Math.max(0, Math.min(rowCount - 1, from.rowIndex + step[0])),
      columnIndex: Math.max(0, Math.min(columnCount - 1, from.columnIndex + step[1])),
    };
  }

  /** What an arrow key does with nested rows: open or close them, or lead in or out of them. */
  static resolveTreeAction<TRow>(
    key: string,
    entries: ReadonlyArray<DataTableRowEntry<TRow>>,
    rowIndex: number,
    isRtl: boolean,
  ): DataTableTreeAction | null {
    const entry = entries[rowIndex];
    if (entry === undefined || (key !== "ArrowLeft" && key !== "ArrowRight")) {
      return null;
    }
    const isOpenKey = (key === "ArrowRight") !== isRtl;
    if (entry.hasSubRows && entry.isExpanded !== isOpenKey) {
      return { kind: "toggle", rowId: entry.rowId };
    }
    const targetId = isOpenKey && entry.isExpanded ? entries[rowIndex + 1]?.rowId : entry.parentId;
    if (targetId === undefined || targetId === null || (isOpenKey && !entry.isExpanded)) {
      return null;
    }
    return { kind: isOpenKey ? "enter" : "leave", rowId: targetId };
  }

  /** The block of marked cells, or `null` when no shown cell is active. */
  static resolveCellRange<TRow extends Readonly<Record<string, unknown>>>(
    state: Pick<
      DataTableViewState<TRow>,
      "activeColumnId" | "activeRowId" | "orderedColumnIds" | "rangeAnchor" | "rowEntries"
    >,
  ): DataTableCellRange | null {
    const { activeColumnId, activeRowId, orderedColumnIds, rangeAnchor, rowEntries } = state;
    const findCell = (rowId: string, columnId: string): readonly [row: number, column: number] => [
      rowEntries.findIndex((entry) => entry.rowId === rowId),
      orderedColumnIds.indexOf(columnId),
    ];
    if (activeRowId === null || activeColumnId === null) {
      return null;
    }
    const active = findCell(activeRowId, activeColumnId);
    if (active.includes(-1)) {
      return null;
    }
    const anchor =
      rangeAnchor === null ? active : findCell(rangeAnchor.rowId, rangeAnchor.columnId);
    const [anchorRow, anchorColumn] = anchor.includes(-1) ? active : anchor;
    const [activeRow, activeColumn] = active;
    return {
      rowStart: Math.min(activeRow, anchorRow),
      rowEnd: Math.max(activeRow, anchorRow),
      columnStart: Math.min(activeColumn, anchorColumn),
      columnEnd: Math.max(activeColumn, anchorColumn),
    };
  }

  /** The columns to render in their order, with the room of those that are out of view. */
  static resolveColumnSlots<TRow extends Readonly<Record<string, unknown>>>(options: {
    readonly columns: ReadonlyArray<DataTableColumn<TRow>>;
    readonly columnWidths: readonly number[];
    readonly columnWindow: DataTableColumnWindow | null;
    /** Columns in use that must not disappear, such as the one that is being resized. */
    readonly keptColumnIds: ReadonlyArray<string | null | undefined>;
    /** The columns of grips, check boxes, and expand buttons before those of the app. */
    readonly controlColumnCount: number;
  }): ReadonlyArray<DataTableColumnSlot<TRow>> {
    const { columns, columnWidths, columnWindow, controlColumnCount, keptColumnIds } = options;
    const slots: Array<DataTableColumnSlot<TRow>> = [];
    let skippedWidth = 0;
    for (const [index, column] of columns.entries()) {
      const width = columnWidths[index] ?? 0;
      const isRendered =
        columnWindow === null ||
        column.pinned !== undefined ||
        keptColumnIds.includes(column.id) ||
        (index >= columnWindow.startIndex && index <= columnWindow.endIndex);
      if (isRendered) {
        if (skippedWidth > 0) {
          slots.push({ kind: "space", key: `space-before-${column.id}`, width: skippedWidth });
          skippedWidth = 0;
        }
        slots.push({
          kind: "column",
          key: column.id,
          column,
          index,
          width,
          ariaColIndex: columnWindow === null ? undefined : controlColumnCount + index + 1,
        });
      } else {
        skippedWidth += width;
      }
    }
    if (skippedWidth > 0) {
      slots.push({ kind: "space", key: "space-end", width: skippedWidth });
    }
    return slots;
  }

  static async #readClipboardText(): Promise<string> {
    const navigatorValue: unknown = Reflect.get(globalThis, "navigator");
    const clipboard: unknown =
      typeof navigatorValue === "object" && navigatorValue !== null
        ? Reflect.get(navigatorValue, "clipboard")
        : undefined;
    const readText: unknown =
      typeof clipboard === "object" && clipboard !== null
        ? Reflect.get(clipboard, "readText")
        : undefined;
    if (typeof readText !== "function") {
      return "";
    }
    try {
      const text: unknown = await Reflect.apply(readText, clipboard, []);
      return typeof text === "string" ? text : "";
    } catch {
      // The visitor may not allow the page to read the clipboard.
      return "";
    }
  }

  syncOptions(options: DataTableModelOptions<T>): void {
    this.model.syncOptions(options);
  }

  /** For `ref`: keeps the elements that take the focus or are dragged over. */
  setNode(kind: DataTableNodeKind, id: string, node: unknown): void {
    if (node === null) {
      this.#nodes[kind].delete(id);
    } else {
      this.#nodes[kind].set(id, node);
    }
  }

  getColumnWidth(columnId: string): number {
    return this.model.getColumnWidth(columnId);
  }

  resolveOrderedColumns(
    columns: ReadonlyArray<DataTableColumn<T>>,
    orderedColumnIds: readonly string[] = this.model.getState().orderedColumnIds,
  ): ReadonlyArray<DataTableColumn<T>> {
    const byId = new Map(columns.map((col) => [col.id, col]));
    const result: Array<DataTableColumn<T>> = [];
    for (const colId of orderedColumnIds) {
      const col = byId.get(colId);
      if (col !== undefined) {
        result.push(col);
        byId.delete(colId);
      }
    }
    for (const remaining of byId.values()) {
      result.push(remaining);
    }
    return result;
  }

  recordHeaderShiftKey(shiftKey: boolean): void {
    this.#shiftKey = shiftKey;
  }

  recordRowShiftKey(shiftKey: boolean): void {
    this.#rowShiftKey = shiftKey;
  }

  recordRowPointerShiftKey(event: unknown): void {
    this.#rowShiftKey = hasShiftKey(event);
  }

  handleFilterChange(nextValue: string, onFilterChange?: (value: string) => void): void {
    this.model.setFilterText(nextValue);
    onFilterChange?.(nextValue);
  }

  handleToggleSort(
    columnId: string,
    multi?: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    const resolvedMulti = multi ?? this.#shiftKey;
    this.#shiftKey = false;
    this.model.toggleSort(columnId, resolvedMulti);
    onTactile?.("selection");
  }

  handleToggleRowSelection(
    rowId: string,
    options?: {
      readonly shiftRange?: boolean | undefined;
      readonly onSelectionChange?: ((selectedIds: readonly string[]) => void) | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): readonly string[] {
    const isShift = options?.shiftRange ?? this.#rowShiftKey;
    this.#rowShiftKey = false;
    const nextSelected = this.model.toggleRowSelection(rowId, isShift, this.#lastSelectedRowId);
    this.#lastSelectedRowId = rowId;
    options?.onTactile?.("selection");
    options?.onSelectionChange?.(nextSelected);
    return nextSelected;
  }

  handleToggleSelectAll(options?: {
    readonly onSelectionChange?: ((selectedIds: readonly string[]) => void) | undefined;
    readonly onTactile?: ((event: HapticEvent) => void) | undefined;
  }): readonly string[] {
    const nextSelected = this.model.toggleSelectAll();
    options?.onTactile?.("selection");
    options?.onSelectionChange?.(nextSelected);
    return nextSelected;
  }

  handleSelectAllVisible(options?: {
    readonly onSelectionChange?: ((selectedIds: readonly string[]) => void) | undefined;
    readonly onTactile?: ((event: HapticEvent) => void) | undefined;
  }): readonly string[] {
    const previous = new Set(this.getState().selectedRowIds);
    const nextSelected = this.model.selectAllVisible();
    if (nextSelected.length !== previous.size || !nextSelected.every((id) => previous.has(id))) {
      options?.onTactile?.("selection");
      options?.onSelectionChange?.(nextSelected);
    }
    return nextSelected;
  }

  handleResizeKeyDown(
    columnId: string,
    event: {
      readonly key: string;
      readonly shiftKey?: boolean | undefined;
      readonly preventDefault: () => void;
    },
    options: {
      readonly dirSign: -1 | 1;
      readonly minWidthPx: number;
      readonly onColumnWidthsChange?:
        | ((widths: Readonly<Record<string, number>>) => void)
        | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (isBrowserShortcut(event)) {
      return;
    }
    const currentWidth = this.getColumnWidth(columnId);
    const step = event.shiftKey === true ? 48 : 16;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      this.handleColumnResize(
        columnId,
        currentWidth + step * options.dirSign,
        options.onColumnWidthsChange,
      );
      options.onTactile?.("selection");
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      this.handleColumnResize(
        columnId,
        currentWidth - step * options.dirSign,
        options.onColumnWidthsChange,
      );
      options.onTactile?.("selection");
    } else if (event.key === "Home") {
      event.preventDefault();
      this.handleColumnResize(columnId, options.minWidthPx, options.onColumnWidthsChange);
      options.onTactile?.("selection");
    }
  }

  handleColumnResize(
    columnId: string,
    widthPx: number,
    onColumnWidthsChange?: (widths: Readonly<Record<string, number>>) => void,
  ): void {
    const updated = this.model.setColumnWidth(columnId, widthPx);
    if (updated !== null) {
      onColumnWidthsChange?.(updated);
    }
  }

  handleCommitColumnOrder(
    nextOrder: readonly string[],
    movedColumnId: string,
    options?: {
      readonly onColumnOrderChange?: ((columnKeys: readonly string[]) => void) | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    this.model.commitColumnOrder(nextOrder, movedColumnId);
    options?.onTactile?.("snap");
    options?.onColumnOrderChange?.(nextOrder);
  }

  handleCommitRowOrder(
    nextOrder: readonly string[],
    movedRowId: string,
    options?: {
      readonly onRowOrderChange?: ((rowIds: readonly string[]) => void) | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    this.model.commitRowOrder(nextOrder, movedRowId);
    options?.onTactile?.("snap");
    options?.onRowOrderChange?.(nextOrder);
  }

  handleToggleExpand(rowId: string, onTactile?: (event: HapticEvent) => void): void {
    this.model.toggleExpand(rowId);
    onTactile?.("selection");
  }

  handleExportCsv(onExportCsv?: (csv: string) => void): string {
    const csv = this.model.exportCsv();
    onExportCsv?.(csv);
    return csv;
  }

  handlePageChange(nextPage: number, onPageChange?: (page: number) => void): void {
    const clamped = this.model.setPage(nextPage);
    onPageChange?.(clamped);
  }

  handleScroll(metrics: DataTableScrollMetrics): void {
    this.model.updateScroll(metrics);
  }

  /** Reads the sizes of the rendered table. Does nothing without a browser. */
  measureLayout(nodes: {
    readonly scrollNode: unknown;
    readonly headerNode: unknown;
    readonly contentNode: unknown;
  }): void {
    const { contentNode, headerNode, scrollNode } = nodes;
    if (!DomInteractionController.isHtmlElement(scrollNode)) {
      return;
    }
    const headerHeight = DomInteractionController.isHtmlElement(headerNode)
      ? headerNode.offsetHeight
      : 0;
    const contentHeight = DomInteractionController.isHtmlElement(contentNode)
      ? contentNode.offsetHeight
      : 0;
    this.model.measure(
      {
        offsetX: scrollNode.scrollLeft,
        offsetY: scrollNode.scrollTop,
        contentWidth: scrollNode.scrollWidth,
        viewportWidth: scrollNode.clientWidth,
        viewportHeight: scrollNode.clientHeight,
      },
      headerHeight > 0 ? headerHeight : null,
      contentHeight,
    );
  }

  handleToggleTreeRow(rowId: string, onTactile?: (event: HapticEvent) => void): void {
    this.model.toggleTreeRow(rowId);
    onTactile?.("selection");
  }

  /** Moves the focus to the cell at this place, or to the last one before it. */
  focusCell(rowIndex: number, columnIndex: number, extendsRange: boolean): void {
    const { orderedColumnIds, rowEntries } = this.model.getState();
    const rowId = rowEntries[Math.min(Math.max(0, rowIndex), rowEntries.length - 1)]?.rowId;
    const columnId =
      orderedColumnIds[Math.min(Math.max(0, columnIndex), orderedColumnIds.length - 1)];
    if (rowId !== undefined && columnId !== undefined) {
      const position = { rowId, columnId };
      this.model.setActiveCell(position, extendsRange);
      this.#focusNode("cell", DataTableController.toCellKey(position));
    }
  }

  /** Takes note of a cell that got the focus, or a control inside of it, and shows all of it. */
  handleCellFocus(position: DataTableCellPosition): void {
    const { activeColumnId, activeRowId, pinLayout } = this.model.getState();
    if (activeRowId !== position.rowId || activeColumnId !== position.columnId) {
      this.model.setActiveCell(position, false);
    }
    // Nothing may move under a pointer that is about to be released.
    if (InputModalityController.getModality() !== "pointer") {
      const cell = this.#nodes.cell.get(DataTableController.toCellKey(position));
      const isPinned =
        pinLayout.leftOffsets.has(position.columnId) ||
        pinLayout.rightOffsets.has(position.columnId);
      // Browsers would scroll sideways to where a pinned cell is without its pin. Its row is enough.
      DomInteractionController.scrollIntoView(
        isPinned && DomInteractionController.isHtmlElement(cell) ? cell.parentElement : cell,
      );
    }
  }

  /** Shift marks a range of cells, so it must not select the text between them as well. */
  handleCellMouseDown(event: { readonly preventDefault: () => void }): void {
    if (hasShiftKey(event) && !DomInteractionController.isFromNestedControl(event)) {
      event.preventDefault();
    }
  }

  handleCellClick(rowIndex: number, columnIndex: number, event: object): void {
    if (!DomInteractionController.isFromNestedControl(event)) {
      this.focusCell(rowIndex, columnIndex, hasShiftKey(event));
    }
  }

  handleCellKeyDown(
    rowIndex: number,
    column: DataTableColumn<T>,
    event: DataTableKeyEvent,
    options: DataTableCellKeyOptions<T>,
  ): void {
    const { orderedColumnIds, rowEntries } = this.model.getState();
    const entry = rowEntries[rowIndex];
    const columnIndex = orderedColumnIds.indexOf(column.id);
    if (entry === undefined || isComposingKeyEvent(event) || NestedEventGuard.isFromPanel(event)) {
      return;
    }
    if (DomInteractionController.isFromNestedControl(event)) {
      // Controls keep their keys. Escape leads back to the cell unless they need it themselves.
      if (event.key === "Escape" && Reflect.get(event, "defaultPrevented") !== true) {
        event.preventDefault();
        this.focusCell(rowIndex, columnIndex, false);
      }
      return;
    }
    const { isEditable, isRtl, onCopy, onTactile, table } = options;
    const position = { rowId: entry.rowId, columnId: column.id };
    if (event.metaKey === true || event.ctrlKey === true) {
      const shortcut = event.key.toLowerCase();
      if (shortcut === "c") {
        event.preventDefault();
        this.#lastCopiedText = this.readRangeText();
        onCopy(this.#lastCopiedText);
        return;
      }
      if (shortcut === "v") {
        event.preventDefault();
        void this.pasteCells(table);
        return;
      }
    }
    if (event.key === "Enter" || event.key === "F2") {
      this.#openCell(position, event, isEditable, columnIndex === 0 && entry.hasSubRows, onTactile);
      return;
    }
    if (event.key === " " && table.selectable === true) {
      event.preventDefault();
      this.handleToggleRowSelection(entry.rowId, {
        shiftRange: event.shiftKey === true,
        onSelectionChange: table.onSelectionChange,
        onTactile,
      });
      return;
    }
    // Ctrl+Home and Ctrl+End lead to the first and last cell, as in every grid.
    if (isBrowserShortcut(event) && event.key !== "Home" && event.key !== "End") {
      return;
    }
    const treeAction =
      columnIndex === 0 && event.shiftKey !== true
        ? DataTableController.resolveTreeAction(event.key, rowEntries, rowIndex, isRtl)
        : null;
    if (treeAction?.kind === "toggle") {
      event.preventDefault();
      this.handleToggleTreeRow(entry.rowId, onTactile);
      return;
    }
    if (treeAction?.kind === "leave") {
      event.preventDefault();
      const parentIndex = rowEntries.findIndex((other) => other.rowId === treeAction.rowId);
      this.focusCell(parentIndex, columnIndex, false);
      return;
    }
    const nextCell = DataTableController.resolveCellMove(
      event,
      { rowIndex, columnIndex },
      {
        rowCount: rowEntries.length,
        columnCount: orderedColumnIds.length,
        pageRowCount: this.model.getPageRowCount(),
        isRtl,
      },
    );
    if (nextCell !== null) {
      event.preventDefault();
      this.focusCell(nextCell.rowIndex, nextCell.columnIndex, event.shiftKey === true);
    }
  }

  /** Edits a cell, or enters the controls that it shows, or opens and closes its nested rows. */
  #openCell(
    position: DataTableCellPosition,
    event: DataTableKeyEvent,
    isEditable: boolean,
    hasSubRows: boolean,
    onTactile: ((event: HapticEvent) => void) | undefined,
  ): void {
    if (isEditable) {
      event.preventDefault();
      this.model.setEditingCell(position);
      return;
    }
    const node = this.#nodes.cell.get(DataTableController.toCellKey(position));
    const control = DomInteractionController.isHtmlElement(node)
      ? FocusScopePrimitiveController.getFocusableElements(node).find((candidate) =>
          FocusScopePrimitiveController.isTabbable(candidate),
        )
      : undefined;
    if (control !== undefined) {
      event.preventDefault();
      DomInteractionController.focusDomElement(control);
    } else if (hasSubRows) {
      event.preventDefault();
      this.handleToggleTreeRow(position.rowId, onTactile);
    }
  }

  handleCellDoubleClick(position: DataTableCellPosition, event: object): void {
    if (!DomInteractionController.isFromNestedControl(event)) {
      this.model.setEditingCell(position);
    }
  }

  /** Ends an edit and moves the focus by `columnStep`, unless it already went somewhere else. */
  settleCellEdit(
    position: DataTableCellPosition,
    value: string | null,
    columnStep: -1 | 0 | 1 | null,
    onCellCommit: DataTableProps<T>["onCellCommit"],
  ): void {
    this.model.setEditingCell(null);
    if (value !== null) {
      onCellCommit?.(position.rowId, position.columnId, value);
    }
    if (columnStep !== null) {
      const { orderedColumnIds, rowEntries } = this.model.getState();
      this.focusCell(
        rowEntries.findIndex((entry) => entry.rowId === position.rowId),
        orderedColumnIds.indexOf(position.columnId) + columnStep,
        false,
      );
    }
  }

  /** The keys of a row in a tree table without `gridNavigation`. */
  handleRowKeyDown(
    rowIndex: number,
    event: DataTableKeyEvent,
    options: {
      readonly isRtl: boolean;
      readonly table: DataTableProps<T>;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const { rowEntries } = this.model.getState();
    const entry = rowEntries[rowIndex];
    if (
      entry === undefined ||
      isComposingKeyEvent(event) ||
      DomInteractionController.isFromNestedControl(event)
    ) {
      return;
    }
    const { rowId } = entry;
    const { isRtl, onTactile, table } = options;
    if (event.key === "Enter" && entry.hasSubRows) {
      event.preventDefault();
      this.handleToggleTreeRow(rowId, onTactile);
      return;
    }
    if (event.key === " " && table.selectable === true) {
      event.preventDefault();
      this.handleToggleRowSelection(rowId, {
        shiftRange: event.shiftKey === true,
        onSelectionChange: table.onSelectionChange,
        onTactile,
      });
      return;
    }
    if (isBrowserShortcut(event)) {
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const action = DataTableController.resolveTreeAction(event.key, rowEntries, rowIndex, isRtl);
      if (action?.kind === "toggle") {
        this.handleToggleTreeRow(rowId, onTactile);
      } else if (action !== null) {
        this.focusRow(action.rowId);
      }
      return;
    }
    const nextRow = DataTableController.resolveCellMove(
      // With one column, Home and End lead to the first and last row.
      { key: event.key, altKey: event.altKey, ctrlKey: true },
      { rowIndex, columnIndex: 0 },
      {
        rowCount: rowEntries.length,
        columnCount: 1,
        pageRowCount: this.model.getPageRowCount(),
        isRtl,
      },
    );
    const nextRowId = nextRow === null ? undefined : rowEntries[nextRow.rowIndex]?.rowId;
    if (nextRowId !== undefined) {
      event.preventDefault();
      this.focusRow(nextRowId);
    }
  }

  focusRow(rowId: string): void {
    this.#focusNode("row", rowId);
  }

  handleRowFocus(rowId: string): void {
    this.model.setActiveRow(rowId);
  }

  /** Command+A and Ctrl+A select all rows, except in a text field, where they select its text. */
  handleTableKeyDown(
    event: DataTableKeyEvent,
    options: {
      readonly table: DataTableProps<T>;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const isSelectAll =
      (event.metaKey === true || event.ctrlKey === true) &&
      event.altKey !== true &&
      KeyShortcutMatcher.matchesKey(event, "a");
    if (
      isSelectAll &&
      options.table.selectable === true &&
      !InputModalityModel.isTextInputLike(Reflect.get(event, "target"))
    ) {
      event.preventDefault();
      this.handleSelectAllVisible({
        onSelectionChange: options.table.onSelectionChange,
        onTactile: options.onTactile,
      });
    }
  }

  /** The marked cells as lines with tabs between the values, as spreadsheets copy them. */
  readRangeText(): string {
    const { orderedColumnIds, rowEntries } = this.model.getState();
    const range = DataTableController.resolveCellRange(this.model.getState());
    if (range === null) {
      return "";
    }
    const columnIds = orderedColumnIds.slice(range.columnStart, range.columnEnd + 1);
    return rowEntries
      .slice(range.rowStart, range.rowEnd + 1)
      .map(({ row }) => columnIds.map((columnId) => formatCellValue(row[columnId])).join("\t"))
      .join("\n");
  }

  /** The cells that a text copied from a spreadsheet changes, from the first marked cell on. */
  resolvePastedCells(
    text: string,
    columns: ReadonlyArray<DataTableColumn<T>>,
  ): readonly DataTableCellEdit[] {
    const { rowEntries } = this.model.getState();
    const range = DataTableController.resolveCellRange(this.model.getState());
    if (range === null) {
      return [];
    }
    const lines = text.replaceAll("\r\n", "\n").split("\n");
    // Spreadsheets end the last line with a line break as well.
    const filledLines = lines.at(-1) === "" ? lines.slice(0, -1) : lines;
    return filledLines.flatMap((line, lineIndex) => {
      const rowId = rowEntries[range.rowStart + lineIndex]?.rowId;
      return line.split("\t").flatMap((value, valueIndex) => {
        const column = columns[range.columnStart + valueIndex];
        return rowId === undefined || column === undefined || column.editable === false
          ? []
          : [{ rowId, columnId: column.id, value }];
      });
    });
  }

  /** Writes the text of the clipboard into the cells, or what was copied here before. */
  async pasteCells(table: DataTableProps<T>): Promise<void> {
    const clipboardText = await DataTableController.#readClipboardText();
    const edits = this.resolvePastedCells(
      clipboardText === "" ? this.#lastCopiedText : clipboardText,
      this.resolveOrderedColumns(table.columns),
    );
    if (edits.length === 0) {
      return;
    }
    if (table.onPasteCells !== undefined) {
      table.onPasteCells(edits);
      return;
    }
    for (const edit of edits) {
      table.onCellCommit?.(edit.rowId, edit.columnId, edit.value);
    }
  }

  cancelActiveDrags(onTactile?: (event: HapticEvent) => void): void {
    this.#columnDrag = null;
    this.#columnDropTarget = null;
    this.model.setColumnDragVisual(null, null);
    this.#rowDrag = null;
    this.#rowDropTarget = null;
    this.model.setRowDragVisual(null, null);
    onTactile?.("selection");
  }

  handleRowGripKeyDown(
    rowId: string,
    event: DataTableKeyEvent,
    options?: {
      readonly onRowOrderChange?: ((rowIds: readonly string[]) => void) | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (event.altKey !== true) {
      return;
    }
    const currentIds = this.model.getState().visibleRows.map((entry) => this.model.getRowId(entry));
    const idx = currentIds.indexOf(rowId);
    if (event.key === "ArrowUp" && idx > 0) {
      const targetId = currentIds[idx - 1];
      if (targetId !== undefined) {
        event.preventDefault();
        this.#pendingFocus = { kind: "grip", id: rowId };
        this.handleCommitRowOrder(reorderStringIds(currentIds, rowId, targetId), rowId, options);
      }
    } else if (event.key === "ArrowDown" && idx !== -1 && idx < currentIds.length - 1) {
      const targetId = currentIds[idx + 1];
      if (targetId !== undefined) {
        event.preventDefault();
        this.#pendingFocus = { kind: "grip", id: rowId };
        this.handleCommitRowOrder(reorderStringIds(currentIds, rowId, targetId), rowId, options);
      }
    }
  }

  handleRowDragPointerDown(rowId: string, event: DataTablePointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    event.stopPropagation?.();
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    this.#rowDrag = {
      rowId,
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
      active: false,
    };
  }

  handleRowDragPointerMove(
    rowId: string,
    event: DataTablePointerEvent,
    options: {
      readonly activationDistancePx: number;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const drag = this.#rowDrag;
    if (drag === null || drag.rowId !== rowId) {
      return;
    }
    if (
      !drag.active &&
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <
        options.activationDistancePx
    ) {
      return;
    }
    if (!drag.active) {
      drag.active = true;
      this.model.setRowDragVisual(rowId, this.#rowDropTarget);
      options.onTactile?.("dragStart");
    }
    let nextTarget: string | null = null;
    for (const [candidateId, rowEl] of this.#nodes.row.entries()) {
      if (candidateId === rowId) {
        continue;
      }
      const rect = readElementBounds(rowEl);
      if (rect !== null && event.clientY >= rect.top && event.clientY <= rect.bottom) {
        nextTarget = candidateId;
        break;
      }
    }
    if (nextTarget !== this.#rowDropTarget) {
      this.#rowDropTarget = nextTarget;
      this.model.setRowDragVisual(rowId, nextTarget);
      if (nextTarget !== null) {
        options.onTactile?.("dragMove");
      }
    }
  }

  handleRowDragPointerUp(
    rowId: string,
    event: DataTablePointerEvent,
    options?: {
      readonly onRowOrderChange?: ((rowIds: readonly string[]) => void) | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const drag = this.#rowDrag;
    const targetId = this.#rowDropTarget;
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
    this.#rowDrag = null;
    this.#rowDropTarget = null;
    this.model.setRowDragVisual(null, null);
    if (drag?.active === true && targetId !== null && targetId !== rowId) {
      const currentIds = this.model
        .getState()
        .visibleRows.map((entry) => this.model.getRowId(entry));
      this.handleCommitRowOrder(reorderStringIds(currentIds, rowId, targetId), rowId, options);
    }
  }

  handleRowDragCancel(event?: DataTablePointerEvent): void {
    const drag = this.#rowDrag;
    if (event !== undefined) {
      DomInteractionController.safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
    }
    this.#rowDrag = null;
    this.#rowDropTarget = null;
    this.model.setRowDragVisual(null, null);
  }

  handleColumnHeaderKeyDown(
    columnId: string,
    colIndex: number,
    event: DataTableKeyEvent,
    options: {
      readonly reorderableColumns: boolean;
      readonly isRtl: boolean;
      readonly onColumnOrderChange?: ((columnKeys: readonly string[]) => void) | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    this.#shiftKey = event.shiftKey === true;
    if (!options.reorderableColumns || event.altKey !== true) {
      return;
    }
    const currentKeys = this.model.getState().orderedColumnIds;
    let delta = 0;
    if (event.key === "ArrowLeft") {
      delta = options.isRtl ? 1 : -1;
    } else if (event.key === "ArrowRight") {
      delta = options.isRtl ? -1 : 1;
    }
    if (delta === 0) {
      return;
    }
    // Also for the first and last column, where the browser would leave the page.
    event.preventDefault();
    const targetKey = currentKeys[colIndex + delta];
    if (targetKey !== undefined) {
      this.#pendingFocus = { kind: "column", id: columnId };
      this.handleCommitColumnOrder(
        reorderStringIds(currentKeys, columnId, targetKey),
        columnId,
        options,
      );
    }
  }

  handleColumnDragPointerDown(columnId: string, event: DataTablePointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    // Capture only once the drag activates: capturing on press
    // would swallow the click of the nested sort button.
    this.#columnDrag = {
      columnId,
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
      active: false,
    };
  }

  handleColumnDragPointerMove(
    columnId: string,
    event: DataTablePointerEvent,
    options: {
      readonly activationDistancePx: number;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const drag = this.#columnDrag;
    if (drag === null || drag.columnId !== columnId) {
      return;
    }
    if (!drag.active && hasNoButtonsPressed(event)) {
      // Released somewhere that never delivered pointerup here.
      this.#columnDrag = null;
      return;
    }
    if (
      !drag.active &&
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <
        options.activationDistancePx
    ) {
      return;
    }
    if (!drag.active) {
      drag.active = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, drag.pointerId);
      this.model.setColumnDragVisual(columnId, this.#columnDropTarget);
      options.onTactile?.("dragStart");
    }
    let nextTarget: string | null = null;
    for (const [candidateId, headerEl] of this.#nodes.column.entries()) {
      if (candidateId === columnId) {
        continue;
      }
      const rect = readElementBounds(headerEl);
      if (rect !== null && event.clientX >= rect.left && event.clientX <= rect.right) {
        nextTarget = candidateId;
        break;
      }
    }
    if (nextTarget !== this.#columnDropTarget) {
      this.#columnDropTarget = nextTarget;
      this.model.setColumnDragVisual(columnId, nextTarget);
      if (nextTarget !== null) {
        options.onTactile?.("dragMove");
      }
    }
  }

  handleColumnDragPointerUp(
    columnId: string,
    event: DataTablePointerEvent,
    options?: {
      readonly onColumnOrderChange?: ((columnKeys: readonly string[]) => void) | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const drag = this.#columnDrag;
    const targetId = this.#columnDropTarget;
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
    this.#columnDrag = null;
    this.#columnDropTarget = null;
    this.model.setColumnDragVisual(null, null);
    if (drag?.active === true && targetId !== null && targetId !== columnId) {
      const currentKeys = this.model.getState().orderedColumnIds;
      this.handleCommitColumnOrder(
        reorderStringIds(currentKeys, columnId, targetId),
        columnId,
        options,
      );
    }
  }

  handleColumnDragCancel(event?: DataTablePointerEvent): void {
    const drag = this.#columnDrag;
    if (event !== undefined) {
      DomInteractionController.safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
    }
    this.#columnDrag = null;
    this.#columnDropTarget = null;
    this.model.setColumnDragVisual(null, null);
  }

  handleResizeClick(
    columnId: string,
    defaultColWidth: number,
    options: {
      readonly doubleClickReset: boolean;
      readonly doubleClickResetMs: number;
      readonly onColumnWidthsChange?:
        | ((widths: Readonly<Record<string, number>>) => void)
        | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (!options.doubleClickReset) {
      return;
    }
    const now = Date.now();
    const prev = this.#lastResizeClick;
    if (prev?.columnId === columnId && now - prev.time <= options.doubleClickResetMs) {
      this.#lastResizeClick = null;
      options.onTactile?.("snap");
      this.handleColumnResize(columnId, defaultColWidth, options.onColumnWidthsChange);
    } else {
      this.#lastResizeClick = { columnId, time: now };
    }
  }

  handleResizePointerDown(
    columnId: string,
    startWidth: number,
    event: DataTablePointerEvent,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    if (DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    event.stopPropagation?.();
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId);
    this.#resizeDrag = {
      columnId,
      startX: event.clientX,
      startWidth,
      pointerId: event.pointerId,
      lastSnapTarget: null,
    };
    this.model.setResizingColumnId(columnId);
    onTactile?.("dragStart");
  }

  handleResizePointerMove(
    columnId: string,
    event: DataTablePointerEvent,
    options: {
      readonly dirSign: -1 | 1;
      readonly snapToGridPx: number;
      readonly onColumnWidthsChange?:
        | ((widths: Readonly<Record<string, number>>) => void)
        | undefined;
      readonly onTactile?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const drag = this.#resizeDrag;
    if (drag === null || drag.columnId !== columnId) {
      return;
    }
    const delta = (event.clientX - drag.startX) * options.dirSign;
    const rawNext = drag.startWidth + delta;
    const snapped = GesturePhysicsController.snapToGrid({
      value: rawNext,
      snapToGridPx: options.snapToGridPx > 0 ? options.snapToGridPx : undefined,
    });
    if (
      snapped.snapped &&
      snapped.snapTarget !== null &&
      snapped.snapTarget !== drag.lastSnapTarget
    ) {
      drag.lastSnapTarget = snapped.snapTarget;
      options.onTactile?.("snap");
    } else if (!snapped.snapped) {
      drag.lastSnapTarget = null;
    }
    this.handleColumnResize(columnId, snapped.value, options.onColumnWidthsChange);
  }

  handleResizePointerEnd(event?: DataTablePointerEvent): void {
    const drag = this.#resizeDrag;
    try {
      if (event !== undefined) {
        DomInteractionController.safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
      }
    } finally {
      this.#resizeDrag = null;
      this.model.setResizingColumnId(null);
    }
  }

  /** Call after every render: focuses what was out of view, or has just been moved. */
  flushPendingFocus(): void {
    const pending = this.#pendingFocus;
    this.#pendingFocus = null;
    const node = pending === null ? undefined : this.#nodes[pending.kind].get(pending.id);
    if (pending !== null && node !== undefined) {
      this.#focusNode(pending.kind, pending.id);
    }
  }

  #focusNode(kind: DataTableNodeKind, id: string): void {
    const node = this.#nodes[kind].get(id);
    if (node === undefined) {
      // Out of view and not rendered yet. The active row always is, a moment from now.
      this.#pendingFocus = { kind, id };
    } else {
      // Browsers leave a cell where it is as soon as a part of it can be seen, for example beside a
      // pinned column. `handleCellFocus` scrolls just as far as needed to show all of it.
      DomInteractionController.focusDomElement(node, { preventScroll: kind === "cell" });
    }
  }

  protected override onUnmount(): void {
    this.#resizeDrag = null;
    this.#columnDrag = null;
    this.#columnDropTarget = null;
    this.#rowDrag = null;
    this.#rowDropTarget = null;
    this.#pendingFocus = null;
  }
}
