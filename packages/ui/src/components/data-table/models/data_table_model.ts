import {
  BaseModel,
  DataTableModel as CoreDataTableModel,
  DevDiagnosticsController,
  ViewportWindowController,
} from "@voloux/ui/core";

import { EXPAND_COLUMN_WIDTH } from "../constants/expand_column_width.js";
import { GRIP_COLUMN_WIDTH } from "../constants/grip_column_width.js";
import { SELECT_COLUMN_WIDTH } from "../constants/select_column_width.js";
import { collectTreeRows } from "../utils/collect_tree_rows.js";
import { flattenTreeGridRows } from "../utils/flatten_tree_grid_rows.js";

import type { DataTableSortDescriptor, VirtualWindow } from "@voloux/ui/core";

import type { DataTableCellPosition } from "../types/data_table_cell_position.js";
import type { DataTableColumnDescriptor } from "../types/data_table_column_descriptor.js";
import type { DataTableColumnWindow } from "../types/data_table_column_window.js";
import type { DataTableInteractionState } from "../types/data_table_interaction_state.js";
import type { DataTableLayoutOptions } from "../types/data_table_layout_options.js";
import type { DataTableMeasurements } from "../types/data_table_measurements.js";
import type { DataTableModelOptions } from "../types/data_table_model_options.js";
import type { DataTablePinLayout } from "../types/data_table_pin_layout.js";
import type { DataTableRowEntry } from "../types/data_table_row_entry.js";
import type { DataTableScrollMetrics } from "../types/data_table_scroll_metrics.js";
import type { DataTableViewState } from "../types/data_table_view_state.js";

export class DataTableModel<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> extends BaseModel<DataTableViewState<T>> {
  /** The rows of tables up to this length are as tall as their content. */
  static readonly LONGEST_PLAIN_TABLE = 50;
  /** Tables with more unpinned columns render only those in view. */
  static readonly MOST_PLAIN_COLUMNS = 20;

  static readonly #UNMEASURED: DataTableMeasurements = {
    viewportHeight: null,
    viewportWidth: null,
    headerHeight: null,
  };
  static readonly #AT_REST: DataTableInteractionState = {
    activeRowId: null,
    activeColumnId: null,
    rangeAnchor: null,
    editingCell: null,
    resizingColumnId: null,
    draggingColumnId: null,
    columnDropTargetId: null,
    draggingRowId: null,
    rowDropTargetId: null,
    showLeftShadow: false,
    showRightShadow: false,
    headerHeight: null,
    isTallerThanViewport: false,
    announcement: "",
  };

  #columns: readonly DataTableColumnDescriptor[];
  #rows: readonly T[];
  #getRowId: (row: T) => string;
  #getSubRows: ((row: T) => readonly T[] | undefined) | undefined;
  #controlledFilter: string | undefined;
  #uncontrolledFilter = "";
  #layout: DataTableLayoutOptions;
  #uncontrolledPage: number;

  #columnOrder: readonly string[] | null = null;
  #rowOrder: readonly string[] | null = null;
  #sortDescriptors: readonly DataTableSortDescriptor[] = [];
  #isSelectionControlled: boolean;
  #selectedRowIds: readonly string[];
  #expandedIds: readonly string[] = [];
  #treeExpandedIds: readonly string[] = [];
  #columnWidths: Readonly<Record<string, number>> = {};
  #scrollTop = 0;
  #scrollLeft = 0;
  #measurements: DataTableMeasurements = DataTableModel.#UNMEASURED;

  #coreModel: CoreDataTableModel<T>;

  constructor(options: DataTableModelOptions<T>) {
    const { columns, getRowId, getSubRows, rows } = options;
    const layout = DataTableModel.#resolveLayout(options);
    const uncontrolledPage = Math.max(1, Math.floor(options.defaultPage ?? 1));
    const selectedRowIds = options.selectedRowIds ?? options.defaultSelectedRowIds ?? [];
    const activeFilterText = options.filterValue ?? "";
    const coreModel = DataTableModel.#buildCoreModel({
      rows,
      columns,
      getRowId,
      filterText: activeFilterText,
      sortDescriptors: [],
      columnWidths: {},
    });

    super(
      DataTableModel.#computeState({
        coreModel,
        orderedColumns: columns,
        getRowId,
        getSubRows,
        layout,
        activeFilterText,
        selectedRowIds,
        expandedIds: [],
        treeExpandedIds: [],
        columnWidths: {},
        rowOrder: null,
        requestedPage: layout.controlledPage ?? uncontrolledPage,
        scrollTop: 0,
        scrollLeft: 0,
        measurements: DataTableModel.#UNMEASURED,
        interaction: DataTableModel.#AT_REST,
        previousEntries: [],
      }),
    );

    this.#columns = columns;
    this.#rows = rows;
    this.#getRowId = getRowId;
    this.#getSubRows = getSubRows;
    this.#controlledFilter = options.filterValue;
    this.#layout = layout;
    this.#uncontrolledPage = uncontrolledPage;
    this.#isSelectionControlled = options.selectedRowIds !== undefined;
    this.#selectedRowIds = selectedRowIds;
    this.#coreModel = coreModel;
  }

  static #resolveLayout<TRow extends Readonly<Record<string, unknown>>>(
    options: DataTableModelOptions<TRow>,
  ): DataTableLayoutOptions {
    return {
      isPaginated: options.paginated === true,
      pageSize: Math.max(1, Math.floor(options.pageSize ?? 20)),
      controlledPage: options.page,
      rowHeight: options.rowHeight ?? 44,
      viewportHeight: options.viewportHeight ?? 360,
      viewportWidth: options.viewportWidth ?? 800,
      virtualizeColumns: options.virtualizeColumns === true,
      reorderableRows: options.reorderableRows === true,
      selectable: options.selectable === true,
      hasExpandedRow: options.hasExpandedRow === true,
    };
  }

  static #sameLayout(left: DataTableLayoutOptions, right: DataTableLayoutOptions): boolean {
    return (
      left.isPaginated === right.isPaginated &&
      left.pageSize === right.pageSize &&
      left.controlledPage === right.controlledPage &&
      left.rowHeight === right.rowHeight &&
      left.viewportHeight === right.viewportHeight &&
      left.viewportWidth === right.viewportWidth &&
      left.virtualizeColumns === right.virtualizeColumns &&
      left.reorderableRows === right.reorderableRows &&
      left.selectable === right.selectable &&
      left.hasExpandedRow === right.hasExpandedRow
    );
  }

  static #sameIds(left: readonly string[], right: readonly string[]): boolean {
    return left.length === right.length && left.every((id, index) => id === right[index]);
  }

  static #toggleId(ids: readonly string[], toggledId: string): readonly string[] {
    return ids.includes(toggledId) ? ids.filter((id) => id !== toggledId) : [...ids, toggledId];
  }

  static #orderColumns(
    columns: readonly DataTableColumnDescriptor[],
    columnOrder: readonly string[] | null,
  ): readonly DataTableColumnDescriptor[] {
    if (columnOrder === null) {
      return columns;
    }
    const byId = new Map(columns.map((col) => [col.id, col]));
    const result: DataTableColumnDescriptor[] = [];
    for (const colId of columnOrder) {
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

  static #orderRows<TRow>(
    rows: readonly TRow[],
    getRowId: (row: TRow) => string,
    rowOrder: readonly string[] | null,
  ): readonly TRow[] {
    if (rowOrder === null) {
      return rows;
    }
    const byId = new Map(rows.map((row) => [getRowId(row), row]));
    const ordered: TRow[] = [];
    for (const id of rowOrder) {
      const row = byId.get(id);
      if (row !== undefined) {
        ordered.push(row);
        byId.delete(id);
      }
    }
    for (const remaining of byId.values()) {
      ordered.push(remaining);
    }
    return ordered;
  }

  static #buildCoreModel<TRow extends Readonly<Record<string, unknown>>>(params: {
    readonly rows: readonly TRow[];
    readonly columns: readonly DataTableColumnDescriptor[];
    readonly getRowId: (row: TRow) => string;
    readonly filterText: string;
    readonly sortDescriptors: readonly DataTableSortDescriptor[];
    readonly columnWidths: Readonly<Record<string, number>>;
  }): CoreDataTableModel<TRow> {
    const core = new CoreDataTableModel<TRow>({
      rows: params.rows,
      columns: params.columns,
      getRowId: params.getRowId,
    });
    if (params.filterText.length > 0) {
      core.setFilterQuery(params.filterText);
    }
    for (const sort of params.sortDescriptors) {
      core.toggleSort(sort.columnId, true);
      if (sort.direction === "desc") {
        core.toggleSort(sort.columnId, true);
      }
    }
    for (const [columnId, widthPx] of Object.entries(params.columnWidths)) {
      core.setColumnWidth(columnId, widthPx);
    }
    return core;
  }

  static #sameColumns(
    left: readonly DataTableColumnDescriptor[],
    right: readonly DataTableColumnDescriptor[],
  ): boolean {
    if (left.length !== right.length) {
      return false;
    }
    for (let i = 0; i < left.length; i += 1) {
      const a = left[i];
      const b = right[i];
      if (
        a === undefined ||
        b === undefined ||
        a.id !== b.id ||
        a.header !== b.header ||
        a.sortable !== b.sortable ||
        a.pinned !== b.pinned ||
        a.align !== b.align ||
        a.widthPx !== b.widthPx ||
        a.minWidthPx !== b.minWidthPx
      ) {
        return false;
      }
    }
    return true;
  }

  static #computeRowDropsAfterTarget<TRow extends Readonly<Record<string, unknown>>>(
    visibleRows: readonly TRow[],
    getRowId: (row: TRow) => string,
    draggingRowId: string | null,
    rowDropTargetId: string | null,
  ): boolean {
    if (draggingRowId === null || rowDropTargetId === null) {
      return false;
    }
    let draggingIndex = -1;
    let targetIndex = -1;
    for (const [index, row] of visibleRows.entries()) {
      const id = getRowId(row);
      if (id === draggingRowId) {
        draggingIndex = index;
      } else if (id === rowDropTargetId) {
        targetIndex = index;
      }
    }
    return draggingIndex !== -1 && targetIndex > draggingIndex;
  }

  static #computeColumnDropsAfterTarget(
    orderedColumnIds: readonly string[],
    draggingColumnId: string | null,
    columnDropTargetId: string | null,
  ): boolean {
    if (draggingColumnId === null || columnDropTargetId === null) {
      return false;
    }
    const draggingIndex = orderedColumnIds.indexOf(draggingColumnId);
    const targetIndex = orderedColumnIds.indexOf(columnDropTargetId);
    return draggingIndex !== -1 && targetIndex > draggingIndex;
  }

  /** The columns that come before those of the app: grips, check boxes, and expand buttons. */
  static #resolveLeadingWidth(layout: DataTableLayoutOptions): number {
    return (
      (layout.reorderableRows ? GRIP_COLUMN_WIDTH : 0) +
      (layout.selectable ? SELECT_COLUMN_WIDTH : 0) +
      (layout.hasExpandedRow ? EXPAND_COLUMN_WIDTH : 0)
    );
  }

  static #computeRowWindow(
    totalCount: number,
    layout: DataTableLayoutOptions,
    measurements: DataTableMeasurements,
    scrollTop: number,
  ): VirtualWindow {
    return ViewportWindowController.createVirtualWindow({
      totalCount,
      itemHeight: layout.rowHeight,
      viewportHeight: measurements.viewportHeight ?? layout.viewportHeight,
      scrollTop,
      overscan: 4,
    });
  }

  /** The columns in view and three more on each side. They may all have different widths. */
  static #computeColumnWindow(
    columnWidths: readonly number[],
    layout: DataTableLayoutOptions,
    measurements: DataTableMeasurements,
    scrollLeft: number,
  ): DataTableColumnWindow {
    const overscan = 3;
    const viewportWidth = measurements.viewportWidth ?? layout.viewportWidth;
    const leadingWidth = DataTableModel.#resolveLeadingWidth(layout);
    const totalWidth = columnWidths.reduce((sum, width) => sum + width, leadingWidth);
    const viewStart = Math.max(0, Math.min(scrollLeft, totalWidth - viewportWidth));
    const lastIndex = columnWidths.length - 1;
    let startIndex = lastIndex;
    let endIndex = 0;
    let columnStart = leadingWidth;
    for (const [index, width] of columnWidths.entries()) {
      const columnEnd = columnStart + width;
      if (columnEnd > viewStart && columnStart < viewStart + viewportWidth) {
        startIndex = Math.min(startIndex, index);
        endIndex = Math.max(endIndex, index);
      }
      columnStart = columnEnd;
    }
    return {
      startIndex: Math.max(0, startIndex - overscan),
      endIndex: Math.min(lastIndex, endIndex + overscan),
    };
  }

  static #computePinLayout(
    orderedColumns: readonly DataTableColumnDescriptor[],
    leadingWidth: number,
    getColumnWidth: (columnId: string) => number,
  ): DataTablePinLayout {
    const leftOffsets = new Map<string, number>();
    const rightOffsets = new Map<string, number>();
    let leftCursor = leadingWidth;
    let lastLeftPinnedId: string | undefined;
    for (const col of orderedColumns) {
      if (col.pinned === "left") {
        leftOffsets.set(col.id, leftCursor);
        leftCursor += getColumnWidth(col.id);
        lastLeftPinnedId = col.id;
      }
    }

    let rightCursor = 0;
    let firstRightPinnedId: string | undefined;
    for (const col of orderedColumns.toReversed()) {
      if (col.pinned === "right") {
        rightOffsets.set(col.id, rightCursor);
        rightCursor += getColumnWidth(col.id);
        firstRightPinnedId = col.id;
      }
    }

    return {
      leftOffsets,
      rightOffsets,
      lastLeftPinnedId,
      firstRightPinnedId,
      leftWidth: lastLeftPinnedId === undefined ? 0 : leftCursor,
      rightWidth: rightCursor,
    };
  }

  /** The active row stays the same one. When it is gone, the row in its place takes over. */
  static #followActiveRow<TRow>(
    activeRowId: string | null,
    previousEntries: ReadonlyArray<DataTableRowEntry<TRow>>,
    entries: ReadonlyArray<DataTableRowEntry<TRow>>,
  ): string | null {
    if (activeRowId === null || entries.some((entry) => entry.rowId === activeRowId)) {
      return activeRowId;
    }
    const previousIndex = previousEntries.findIndex((entry) => entry.rowId === activeRowId);
    const parentId = previousEntries[previousIndex]?.parentId;
    const closedParent = entries.find((entry) => entry.rowId === parentId && !entry.isExpanded);
    const placeholder = entries[Math.min(Math.max(0, previousIndex), entries.length - 1)];
    return (closedParent ?? placeholder)?.rowId ?? null;
  }

  static #summarizeSelection(
    rowIds: readonly string[],
    selectedRowIds: readonly string[],
  ): Pick<
    DataTableViewState,
    "allVisibleSelected" | "selectAllChecked" | "selectedRowIds" | "someVisibleSelected"
  > {
    const selectedIds = new Set(selectedRowIds);
    const selectedCount = rowIds.filter((id) => selectedIds.has(id)).length;
    const allVisibleSelected = rowIds.length > 0 && selectedCount === rowIds.length;
    const someVisibleSelected = !allVisibleSelected && selectedCount > 0;
    return {
      selectedRowIds,
      allVisibleSelected,
      someVisibleSelected,
      selectAllChecked: someVisibleSelected ? "mixed" : allVisibleSelected,
    };
  }

  static #computeState<TRow extends Readonly<Record<string, unknown>>>(params: {
    readonly coreModel: CoreDataTableModel<TRow>;
    readonly orderedColumns: readonly DataTableColumnDescriptor[];
    readonly getRowId: (row: TRow) => string;
    readonly getSubRows: ((row: TRow) => readonly TRow[] | undefined) | undefined;
    readonly layout: DataTableLayoutOptions;
    readonly activeFilterText: string;
    readonly selectedRowIds: readonly string[];
    readonly expandedIds: readonly string[];
    readonly treeExpandedIds: readonly string[];
    readonly columnWidths: Readonly<Record<string, number>>;
    readonly rowOrder: readonly string[] | null;
    readonly requestedPage: number;
    readonly scrollTop: number;
    readonly scrollLeft: number;
    readonly measurements: DataTableMeasurements;
    readonly interaction: DataTableInteractionState;
    readonly previousEntries: ReadonlyArray<DataTableRowEntry<TRow>>;
  }): DataTableViewState<TRow> {
    const { coreModel, getRowId, getSubRows, interaction, layout, measurements, orderedColumns } =
      params;
    const getColumnWidth = (columnId: string): number => coreModel.getColumnWidth(columnId);
    const visibleRows = DataTableModel.#orderRows(coreModel.getRows(), getRowId, params.rowOrder);

    const totalPages = Math.max(1, Math.ceil(visibleRows.length / layout.pageSize));
    const currentPage = Math.max(1, Math.min(params.requestedPage, totalPages));
    const pageStartIndex = layout.isPaginated ? (currentPage - 1) * layout.pageSize : 0;
    const displayedRows = layout.isPaginated
      ? visibleRows.slice(pageStartIndex, pageStartIndex + layout.pageSize)
      : visibleRows;
    const rowEntries = flattenTreeGridRows({
      rows: displayedRows,
      getRowId,
      getSubRows: DataTableModel.#sortSubRows(coreModel, getSubRows),
      expandedIds: new Set(params.treeExpandedIds),
    });
    const isWindowed =
      !layout.hasExpandedRow &&
      getSubRows === undefined &&
      rowEntries.length > DataTableModel.LONGEST_PLAIN_TABLE;

    const leadingWidth = DataTableModel.#resolveLeadingWidth(layout);
    const orderedColumnIds = orderedColumns.map((col) => col.id);
    const orderedColumnWidths = orderedColumnIds.map(getColumnWidth);
    const unpinnedColumns = orderedColumns.filter((col) => col.pinned === undefined);
    const hasColumnWindow =
      unpinnedColumns.length > 0 &&
      (layout.virtualizeColumns || unpinnedColumns.length > DataTableModel.MOST_PLAIN_COLUMNS);

    const { editingCell, rangeAnchor } = interaction;
    const isShown = (rowId: string | undefined): boolean =>
      rowEntries.some((entry) => entry.rowId === rowId);
    return {
      ...interaction,
      activeRowId: DataTableModel.#followActiveRow(
        interaction.activeRowId,
        params.previousEntries,
        rowEntries,
      ),
      rangeAnchor: isShown(rangeAnchor?.rowId) ? rangeAnchor : null,
      editingCell: isShown(editingCell?.rowId) ? editingCell : null,
      orderedColumnIds,
      visibleRows,
      displayedRows,
      rowEntries,
      activeFilterText: params.activeFilterText,
      sortDescriptors: coreModel.getSortDescriptors(),
      ...DataTableModel.#summarizeSelection(
        collectTreeRows(visibleRows, getSubRows).map((row) => getRowId(row)),
        params.selectedRowIds,
      ),
      expandedIds: params.expandedIds,
      treeExpandedIds: params.treeExpandedIds,
      columnWidths: params.columnWidths,
      orderedColumnWidths,
      currentPage,
      totalPages,
      pageStartIndex,
      pageSize: layout.pageSize,
      isPaginated: layout.isPaginated,
      isWindowed,
      isTallerThanViewport: isWindowed || interaction.isTallerThanViewport,
      virtualWindow: DataTableModel.#computeRowWindow(
        rowEntries.length,
        layout,
        measurements,
        params.scrollTop,
      ),
      columnWindow: hasColumnWindow
        ? DataTableModel.#computeColumnWindow(
            orderedColumnWidths,
            layout,
            measurements,
            params.scrollLeft,
          )
        : null,
      pinLayout: DataTableModel.#computePinLayout(orderedColumns, leadingWidth, getColumnWidth),
      totalTableWidth: orderedColumnWidths.reduce((sum, width) => sum + width, leadingWidth),
      flexibleColumnId: unpinnedColumns.at(-1)?.id ?? orderedColumnIds.at(-1),
      rowDropsAfterTarget: DataTableModel.#computeRowDropsAfterTarget(
        visibleRows,
        getRowId,
        interaction.draggingRowId,
        interaction.rowDropTargetId,
      ),
      columnDropsAfterTarget: DataTableModel.#computeColumnDropsAfterTarget(
        orderedColumnIds,
        interaction.draggingColumnId,
        interaction.columnDropTargetId,
      ),
    };
  }

  /** Nested rows follow the sorted columns as well, below the row they belong to. */
  static #sortSubRows<TRow extends Readonly<Record<string, unknown>>>(
    coreModel: CoreDataTableModel<TRow>,
    getSubRows: ((row: TRow) => readonly TRow[] | undefined) | undefined,
  ): ((row: TRow) => readonly TRow[] | undefined) | undefined {
    if (getSubRows === undefined) {
      return undefined;
    }
    return (row) => {
      const subRows = getSubRows(row);
      return subRows === undefined ? undefined : coreModel.sortRows(subRows);
    };
  }

  getRowId(row: T): string {
    return this.#getRowId(row);
  }

  getColumnWidth(columnId: string): number {
    return this.#coreModel.getColumnWidth(columnId);
  }

  getColumnHeader(columnId: string): string | undefined {
    return this.#columns.find((col) => col.id === columnId)?.header;
  }

  isFilterControlled(): boolean {
    return this.#controlledFilter !== undefined;
  }

  isPageControlled(): boolean {
    return this.#layout.controlledPage !== undefined;
  }

  /** The rows of all pages in their shown order, with the nested rows of a tree table. */
  exportCsv(): string {
    return this.#coreModel.exportCsv(
      collectTreeRows(
        this.getState().visibleRows,
        DataTableModel.#sortSubRows(this.#coreModel, this.#getSubRows),
      ),
    );
  }

  syncOptions(options: DataTableModelOptions<T>): void {
    const nextLayout = DataTableModel.#resolveLayout(options);
    const nextIsSelectionControlled = options.selectedRowIds !== undefined;
    const nextSelectedRowIds = options.selectedRowIds ?? this.#selectedRowIds;

    const coreInputsChanged =
      this.#rows !== options.rows ||
      !DataTableModel.#sameColumns(this.#columns, options.columns) ||
      this.#getRowId !== options.getRowId ||
      this.#controlledFilter !== options.filterValue;
    const pageChanged = this.#layout.controlledPage !== nextLayout.controlledPage;
    const isUnchanged =
      !coreInputsChanged &&
      DataTableModel.#sameLayout(this.#layout, nextLayout) &&
      this.#getSubRows === options.getSubRows &&
      this.#isSelectionControlled === nextIsSelectionControlled &&
      DataTableModel.#sameIds(this.#selectedRowIds, nextSelectedRowIds);
    if (isUnchanged) {
      return;
    }

    DevDiagnosticsController.warnControlledSwitch(
      "DataTable",
      "selectedRowIds",
      this.#isSelectionControlled,
      nextIsSelectionControlled,
    );
    this.#columns = options.columns;
    this.#rows = options.rows;
    this.#getRowId = options.getRowId;
    this.#getSubRows = options.getSubRows;
    this.#controlledFilter = options.filterValue;
    this.#layout = nextLayout;
    this.#isSelectionControlled = nextIsSelectionControlled;
    this.#selectedRowIds = nextSelectedRowIds;
    if (coreInputsChanged) {
      this.#rebuildCoreModel();
    }
    this.syncStateSilent((prev) =>
      this.#buildNextState(pageChanged ? this.#leavePage(prev) : prev),
    );
  }

  setFilterText(nextValue: string): void {
    if (!this.isFilterControlled()) {
      this.#uncontrolledFilter = nextValue;
    }
    if (!this.isPageControlled()) {
      this.#uncontrolledPage = 1;
    }
    this.#rebuildCoreModel();
    this.setState(this.#buildNextState(this.getState()));
  }

  toggleSort(columnId: string, multi: boolean): void {
    this.#coreModel.toggleSort(columnId, multi);
    this.#sortDescriptors = this.#coreModel.getSortDescriptors();
    // A manual row order would otherwise keep overriding every later sort.
    this.#rowOrder = null;
    this.setState(this.#buildNextState(this.getState()));
  }

  toggleRowSelection(
    rowId: string,
    shiftRange: boolean,
    lastSelectedRowId: string | null,
  ): readonly string[] {
    const selected = new Set(this.#selectedRowIds);
    const shownIds = shiftRange ? this.#listShownRowIds() : [];
    const anchorIndex = lastSelectedRowId === null ? -1 : shownIds.indexOf(lastSelectedRowId);
    const targetIndex = shownIds.indexOf(rowId);
    if (anchorIndex !== -1 && targetIndex !== -1) {
      const start = Math.min(anchorIndex, targetIndex);
      const end = Math.max(anchorIndex, targetIndex);
      for (const id of shownIds.slice(start, end + 1)) {
        selected.add(id);
      }
    } else if (!selected.delete(rowId)) {
      selected.add(rowId);
    }
    return this.#commitSelection([...selected]);
  }

  toggleSelectAll(): readonly string[] {
    const rowIds = this.#listAllRowIds();
    const selected = new Set(this.#selectedRowIds);
    const isAllSelected = rowIds.length > 0 && rowIds.every((id) => selected.has(id));
    for (const id of rowIds) {
      if (isAllSelected) {
        selected.delete(id);
      } else {
        selected.add(id);
      }
    }
    return this.#commitSelection([...selected]);
  }

  selectAllVisible(): readonly string[] {
    return this.#commitSelection(this.#listAllRowIds());
  }

  setColumnWidth(columnId: string, widthPx: number): Readonly<Record<string, number>> | null {
    this.#coreModel.setColumnWidth(columnId, widthPx);
    const nextWidth = this.#coreModel.getColumnWidth(columnId);
    if (this.#columnWidths[columnId] === nextWidth) {
      return null;
    }
    const updated = { ...this.#columnWidths, [columnId]: nextWidth };
    this.#columnWidths = updated;
    this.setState(this.#buildNextState(this.getState()));
    return updated;
  }

  commitColumnOrder(nextOrder: readonly string[], movedColumnId: string): void {
    this.#columnOrder = nextOrder;
    this.#rebuildCoreModel();
    const header = this.getColumnHeader(movedColumnId);
    const announcement = `Moved column "${header ?? movedColumnId}" to position ${String(nextOrder.indexOf(movedColumnId) + 1)} of ${String(nextOrder.length)}`;
    this.setState(this.#buildNextState({ ...this.getState(), announcement }));
  }

  commitRowOrder(nextOrder: readonly string[], movedRowId: string): void {
    this.#rowOrder = nextOrder;
    // The order is manual from here on; the headers must stop reporting a sort.
    this.#sortDescriptors = [];
    this.#rebuildCoreModel();
    const announcement = `Moved row ${movedRowId} to position ${String(nextOrder.indexOf(movedRowId) + 1)} of ${String(nextOrder.length)}`;
    this.setState(this.#buildNextState({ ...this.getState(), announcement }));
  }

  toggleExpand(rowId: string): void {
    this.#expandedIds = DataTableModel.#toggleId(this.#expandedIds, rowId);
    this.updateState((prev) => ({ ...prev, expandedIds: this.#expandedIds }));
  }

  /** Opens or closes the nested rows of a row. */
  toggleTreeRow(rowId: string): void {
    this.#treeExpandedIds = DataTableModel.#toggleId(this.#treeExpandedIds, rowId);
    this.setState(this.#buildNextState(this.getState()));
  }

  setPage(nextPage: number): number {
    const clamped = Math.max(1, Math.min(nextPage, this.getState().totalPages));
    if (!this.isPageControlled()) {
      this.#uncontrolledPage = clamped;
      this.setState(this.#buildNextState(this.#leavePage(this.getState())));
    }
    return clamped;
  }

  updateScroll(metrics: DataTableScrollMetrics): void {
    const { rowHeight } = this.#layout;
    // Every step of less than a row shows the same rows.
    this.#scrollTop = Math.floor(metrics.offsetY / rowHeight) * rowHeight;
    this.#scrollLeft = Math.abs(metrics.offsetX);
    const { contentWidth, viewportHeight = 0, viewportWidth } = metrics;
    this.#measurements = {
      headerHeight: this.#measurements.headerHeight,
      viewportHeight: viewportHeight > 0 ? viewportHeight : this.#measurements.viewportHeight,
      viewportWidth: viewportWidth > 0 ? viewportWidth : this.#measurements.viewportWidth,
    };
    // Rows and their order stay as they are, so only the parts that follow the view are updated.
    this.updateState((prev) => ({
      ...prev,
      virtualWindow: DataTableModel.#computeRowWindow(
        prev.rowEntries.length,
        this.#layout,
        this.#measurements,
        this.#scrollTop,
      ),
      columnWindow:
        prev.columnWindow === null
          ? null
          : DataTableModel.#computeColumnWindow(
              prev.orderedColumnWidths,
              this.#layout,
              this.#measurements,
              this.#scrollLeft,
            ),
      showLeftShadow: this.#scrollLeft > 0,
      showRightShadow: this.#scrollLeft < Math.max(0, contentWidth - viewportWidth) - 1,
      headerHeight: this.#measurements.headerHeight,
    }));
  }

  /**
   * Takes over the sizes of the rendered table, before the first paint and when they change.
   * `contentHeight` is the height of the header and all rows.
   */
  measure(
    metrics: DataTableScrollMetrics,
    headerHeight: number | null,
    contentHeight: number,
  ): void {
    this.#measurements = { ...this.#measurements, headerHeight };
    this.updateScroll(metrics);
    this.updateState((prev) => ({
      ...prev,
      isTallerThanViewport: prev.isWindowed || contentHeight > this.#layout.viewportHeight,
    }));
  }

  /** How many rows PageUp and PageDown move by: one less than fit below the header. */
  getPageRowCount(): number {
    const { headerHeight, viewportHeight } = this.#measurements;
    const { rowHeight } = this.#layout;
    const visibleHeight =
      (viewportHeight ?? this.#layout.viewportHeight) - (headerHeight ?? rowHeight);
    return Math.max(1, Math.floor(visibleHeight / rowHeight) - 1);
  }

  /** Any focus inside of a row makes it the active one. */
  setActiveRow(rowId: string): void {
    this.updateState((prev) =>
      prev.activeRowId === rowId ? prev : { ...prev, activeRowId: rowId, rangeAnchor: null },
    );
  }

  setActiveCell(position: DataTableCellPosition, extendsRange: boolean): void {
    this.updateState((prev) => ({
      ...prev,
      activeRowId: position.rowId,
      activeColumnId: position.columnId,
      rangeAnchor: extendsRange ? (prev.rangeAnchor ?? position) : position,
    }));
  }

  setEditingCell(position: DataTableCellPosition | null): void {
    this.updateState((prev) => ({ ...prev, editingCell: position }));
  }

  setResizingColumnId(columnId: string | null): void {
    this.updateState((prev) =>
      prev.resizingColumnId === columnId ? prev : { ...prev, resizingColumnId: columnId },
    );
  }

  setColumnDragVisual(draggingColumnId: string | null, columnDropTargetId: string | null): void {
    this.updateState((prev) => {
      if (
        prev.draggingColumnId === draggingColumnId &&
        prev.columnDropTargetId === columnDropTargetId
      ) {
        return prev;
      }
      return {
        ...prev,
        draggingColumnId,
        columnDropTargetId,
        columnDropsAfterTarget: DataTableModel.#computeColumnDropsAfterTarget(
          prev.orderedColumnIds,
          draggingColumnId,
          columnDropTargetId,
        ),
      };
    });
  }

  setRowDragVisual(draggingRowId: string | null, rowDropTargetId: string | null): void {
    this.updateState((prev) => {
      if (prev.draggingRowId === draggingRowId && prev.rowDropTargetId === rowDropTargetId) {
        return prev;
      }
      return {
        ...prev,
        draggingRowId,
        rowDropTargetId,
        rowDropsAfterTarget: DataTableModel.#computeRowDropsAfterTarget(
          prev.visibleRows,
          this.#getRowId,
          draggingRowId,
          rowDropTargetId,
        ),
      };
    });
  }

  /** Another page starts at its first row, for the eyes and for the keyboard. */
  #leavePage(state: Readonly<DataTableViewState<T>>): Readonly<DataTableViewState<T>> {
    this.#scrollTop = 0;
    return { ...state, activeRowId: null, rangeAnchor: null };
  }

  /** Rows of all pages in the order in which they are shown, without closed nested rows. */
  #listShownRowIds(): readonly string[] {
    return flattenTreeGridRows({
      rows: this.getState().visibleRows,
      getRowId: this.#getRowId,
      getSubRows: DataTableModel.#sortSubRows(this.#coreModel, this.#getSubRows),
      expandedIds: new Set(this.#treeExpandedIds),
    }).map((entry) => entry.rowId);
  }

  #listAllRowIds(): readonly string[] {
    return collectTreeRows(this.getState().visibleRows, this.#getSubRows).map((row) =>
      this.#getRowId(row),
    );
  }

  #commitSelection(selectedRowIds: readonly string[]): readonly string[] {
    if (!this.#isSelectionControlled) {
      this.#selectedRowIds = selectedRowIds;
      const selection = DataTableModel.#summarizeSelection(this.#listAllRowIds(), selectedRowIds);
      this.updateState((prev) => ({ ...prev, ...selection }));
    }
    return selectedRowIds;
  }

  #rebuildCoreModel(): void {
    this.#coreModel = DataTableModel.#buildCoreModel({
      rows: this.#rows,
      columns: DataTableModel.#orderColumns(this.#columns, this.#columnOrder),
      getRowId: this.#getRowId,
      filterText: this.#controlledFilter ?? this.#uncontrolledFilter,
      sortDescriptors: this.#sortDescriptors,
      columnWidths: this.#columnWidths,
    });
  }

  #buildNextState(prev: Readonly<DataTableViewState<T>>): DataTableViewState<T> {
    return DataTableModel.#computeState({
      coreModel: this.#coreModel,
      orderedColumns: DataTableModel.#orderColumns(this.#columns, this.#columnOrder),
      getRowId: this.#getRowId,
      getSubRows: this.#getSubRows,
      layout: this.#layout,
      activeFilterText: this.#controlledFilter ?? this.#uncontrolledFilter,
      selectedRowIds: this.#selectedRowIds,
      expandedIds: this.#expandedIds,
      treeExpandedIds: this.#treeExpandedIds,
      columnWidths: this.#columnWidths,
      rowOrder: this.#rowOrder,
      requestedPage: this.#layout.controlledPage ?? this.#uncontrolledPage,
      scrollTop: this.#scrollTop,
      scrollLeft: this.#scrollLeft,
      measurements: this.#measurements,
      interaction: prev,
      previousEntries: prev.rowEntries,
    });
  }
}
