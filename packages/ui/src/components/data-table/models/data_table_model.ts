import {
  BaseModel,
  DataTableModel as CoreDataTableModel,
  DevDiagnosticsController,
  ViewportWindowController,
} from "@voloux/ui/core";

import { EXPAND_COLUMN_WIDTH } from "../constants/expand_column_width.js";
import { GRIP_COLUMN_WIDTH } from "../constants/grip_column_width.js";
import { SELECT_COLUMN_WIDTH } from "../constants/select_column_width.js";

import type { DataTableSortDescriptor } from "@voloux/ui/core";

import type { DataTableColumnDescriptor } from "../types/data_table_column_descriptor.js";
import type { DataTableModelOptions } from "../types/data_table_model_options.js";
import type { DataTablePinLayout } from "../types/data_table_pin_layout.js";
import type { DataTableScrollMetrics } from "../types/data_table_scroll_metrics.js";
import type { DataTableViewState } from "../types/data_table_view_state.js";

export class DataTableModel<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
> extends BaseModel<DataTableViewState<T>> {
  #columns: readonly DataTableColumnDescriptor[];
  #rows: readonly T[];
  #getRowId: (row: T) => string;
  #controlledFilter: string | undefined;
  #uncontrolledFilter = "";
  #isPaginated: boolean;
  #pageSize: number;
  #controlledPage: number | undefined;
  #uncontrolledPage: number;
  #rowHeight: number;
  #viewportHeight: number;
  #reorderableRows: boolean;
  #selectable: boolean;
  #hasExpandedRow: boolean;

  #columnOrder: readonly string[] | null = null;
  #rowOrder: readonly string[] | null = null;
  #sortDescriptors: readonly DataTableSortDescriptor[] = [];
  #isSelectionControlled = false;
  #selectedRowIds: readonly string[] = [];
  #expandedIds: readonly string[] = [];
  #columnWidths: Readonly<Record<string, number>> = {};
  #scrollTop = 0;

  #coreModel: CoreDataTableModel<T>;

  constructor(options: DataTableModelOptions<T>) {
    const columns = options.columns;
    const rows = options.rows;
    const getRowId = options.getRowId;
    const controlledFilter = options.filterValue;
    const activeFilterText = controlledFilter ?? "";
    const isPaginated = options.paginated === true;
    const pageSize = Math.max(1, Math.floor(options.pageSize ?? 20));
    const uncontrolledPage = Math.max(1, Math.floor(options.defaultPage ?? 1));
    const controlledPage = options.page;
    const rowHeight = options.rowHeight ?? 44;
    const viewportHeight = options.viewportHeight ?? 360;
    const reorderableRows = options.reorderableRows === true;
    const selectable = options.selectable === true;
    const isSelectionControlled = options.selectedRowIds !== undefined;
    const initialSelectedRowIds = options.selectedRowIds ?? options.defaultSelectedRowIds ?? [];
    const hasExpandedRow = options.hasExpandedRow === true;

    const coreModel = DataTableModel.#buildCoreModel({
      rows,
      columns,
      getRowId,
      filterText: activeFilterText,
      sortDescriptors: [],
      selectedRowIds: initialSelectedRowIds,
      columnWidths: {},
    });

    const initialState = DataTableModel.#computeState({
      coreModel,
      orderedColumns: columns,
      getRowId,
      activeFilterText,
      sortDescriptors: [],
      selectedRowIds: initialSelectedRowIds,
      expandedIds: [],
      columnWidths: {},
      rowOrder: null,
      isPaginated,
      pageSize,
      requestedPage: controlledPage ?? uncontrolledPage,
      rowHeight,
      viewportHeight,
      scrollTop: 0,
      reorderableRows,
      selectable,
      hasExpandedRow,
      hoveredRowId: null,
      hoveredControlKey: null,
      focusedControlKey: null,
      filterFocused: false,
      resizingColumnId: null,
      draggingColumnId: null,
      columnDropTargetId: null,
      draggingRowId: null,
      rowDropTargetId: null,
      showLeftShadow: false,
      showRightShadow: false,
      announcement: "",
    });

    super(initialState);

    this.#columns = columns;
    this.#rows = rows;
    this.#getRowId = getRowId;
    this.#controlledFilter = controlledFilter;
    this.#isPaginated = isPaginated;
    this.#pageSize = pageSize;
    this.#controlledPage = controlledPage;
    this.#uncontrolledPage = uncontrolledPage;
    this.#rowHeight = rowHeight;
    this.#viewportHeight = viewportHeight;
    this.#reorderableRows = reorderableRows;
    this.#selectable = selectable;
    this.#isSelectionControlled = isSelectionControlled;
    this.#selectedRowIds = initialSelectedRowIds;
    this.#hasExpandedRow = hasExpandedRow;
    this.#coreModel = coreModel;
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

  static #buildCoreModel<TRow extends Readonly<Record<string, unknown>>>(params: {
    readonly rows: readonly TRow[];
    readonly columns: readonly DataTableColumnDescriptor[];
    readonly getRowId: (row: TRow) => string;
    readonly filterText: string;
    readonly sortDescriptors: readonly DataTableSortDescriptor[];
    readonly selectedRowIds: readonly string[];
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
    if (params.selectedRowIds.length > 0) {
      core.setSelectedRowIds(params.selectedRowIds);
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

  static #computeState<TRow extends Readonly<Record<string, unknown>>>(params: {
    readonly coreModel: CoreDataTableModel<TRow>;
    readonly orderedColumns: readonly DataTableColumnDescriptor[];
    readonly getRowId: (row: TRow) => string;
    readonly activeFilterText: string;
    readonly sortDescriptors: readonly DataTableSortDescriptor[];
    readonly selectedRowIds: readonly string[];
    readonly expandedIds: readonly string[];
    readonly columnWidths: Readonly<Record<string, number>>;
    readonly rowOrder: readonly string[] | null;
    readonly isPaginated: boolean;
    readonly pageSize: number;
    readonly requestedPage: number;
    readonly rowHeight: number;
    readonly viewportHeight: number;
    readonly scrollTop: number;
    readonly reorderableRows: boolean;
    readonly selectable: boolean;
    readonly hasExpandedRow: boolean;
    readonly hoveredRowId: string | null;
    readonly hoveredControlKey: string | null;
    readonly focusedControlKey: string | null;
    readonly filterFocused: boolean;
    readonly resizingColumnId: string | null;
    readonly draggingColumnId: string | null;
    readonly columnDropTargetId: string | null;
    readonly draggingRowId: string | null;
    readonly rowDropTargetId: string | null;
    readonly showLeftShadow: boolean;
    readonly showRightShadow: boolean;
    readonly announcement: string;
  }): DataTableViewState<TRow> {
    const rawVisibleRows = params.coreModel.getRows();
    let visibleRows: readonly TRow[] = rawVisibleRows;
    if (params.rowOrder !== null) {
      const byId = new Map(rawVisibleRows.map((row) => [params.getRowId(row), row]));
      const ordered: TRow[] = [];
      for (const id of params.rowOrder) {
        const row = byId.get(id);
        if (row !== undefined) {
          ordered.push(row);
          byId.delete(id);
        }
      }
      for (const remaining of byId.values()) {
        ordered.push(remaining);
      }
      visibleRows = ordered;
    }

    const totalPages = Math.max(1, Math.ceil(visibleRows.length / params.pageSize));
    const currentPage = Math.max(1, Math.min(params.requestedPage, totalPages));
    const pageStartIndex = params.isPaginated ? (currentPage - 1) * params.pageSize : 0;
    const displayedRows = params.isPaginated
      ? visibleRows.slice(pageStartIndex, pageStartIndex + params.pageSize)
      : visibleRows;

    const virtualWindow = ViewportWindowController.createVirtualWindow({
      totalCount: displayedRows.length,
      itemHeight: params.rowHeight,
      viewportHeight: params.viewportHeight,
      scrollTop: params.scrollTop,
      overscan: 4,
    });

    const gripColumnWidth = params.reorderableRows ? GRIP_COLUMN_WIDTH : 0;
    const selectColumnWidth = params.selectable ? SELECT_COLUMN_WIDTH : 0;
    const expandColumnWidth = params.hasExpandedRow ? EXPAND_COLUMN_WIDTH : 0;

    const leftOffsets = new Map<string, number>();
    const rightOffsets = new Map<string, number>();
    let leftCursor = gripColumnWidth + selectColumnWidth + expandColumnWidth;
    let lastLeftPinnedId: string | undefined;
    for (const col of params.orderedColumns) {
      if (col.pinned === "left") {
        leftOffsets.set(col.id, leftCursor);
        leftCursor += params.coreModel.getColumnWidth(col.id);
        lastLeftPinnedId = col.id;
      }
    }

    let rightCursor = 0;
    let firstRightPinnedId: string | undefined;
    for (let index = params.orderedColumns.length - 1; index >= 0; index -= 1) {
      const col = params.orderedColumns[index];
      if (col?.pinned === "right") {
        rightOffsets.set(col.id, rightCursor);
        rightCursor += params.coreModel.getColumnWidth(col.id);
        firstRightPinnedId = col.id;
      }
    }

    const pinLayout: DataTablePinLayout = {
      leftOffsets,
      rightOffsets,
      lastLeftPinnedId,
      firstRightPinnedId,
    };

    let totalTableWidth = gripColumnWidth + selectColumnWidth + expandColumnWidth;
    for (const col of params.orderedColumns) {
      totalTableWidth += params.coreModel.getColumnWidth(col.id);
    }

    let flexibleColumnId: string | undefined;
    for (let index = params.orderedColumns.length - 1; index >= 0; index -= 1) {
      const col = params.orderedColumns[index];
      if (col !== undefined && col.pinned === undefined) {
        flexibleColumnId = col.id;
        break;
      }
    }
    flexibleColumnId ??= params.orderedColumns.at(-1)?.id;

    const selectedIdSet = new Set(params.selectedRowIds);
    let selectedCount = 0;
    for (const row of visibleRows) {
      if (selectedIdSet.has(params.getRowId(row))) {
        selectedCount += 1;
      }
    }
    const allVisibleSelected = visibleRows.length > 0 && selectedCount === visibleRows.length;
    const someVisibleSelected = !allVisibleSelected && selectedCount > 0;
    let selectAllChecked: boolean | "mixed" = false;
    if (allVisibleSelected) {
      selectAllChecked = true;
    } else if (someVisibleSelected) {
      selectAllChecked = "mixed";
    }

    const orderedColumnIds = params.orderedColumns.map((col) => col.id);

    return {
      orderedColumnIds,
      visibleRows,
      displayedRows,
      activeFilterText: params.activeFilterText,
      sortDescriptors: params.coreModel.getSortDescriptors(),
      selectedRowIds: params.selectedRowIds,
      expandedIds: params.expandedIds,
      columnWidths: params.columnWidths,
      currentPage,
      totalPages,
      pageStartIndex,
      pageSize: params.pageSize,
      isPaginated: params.isPaginated,
      virtualWindow,
      pinLayout,
      totalTableWidth,
      flexibleColumnId,
      allVisibleSelected,
      someVisibleSelected,
      selectAllChecked,
      hoveredRowId: params.hoveredRowId,
      hoveredControlKey: params.hoveredControlKey,
      focusedControlKey: params.focusedControlKey,
      filterFocused: params.filterFocused,
      resizingColumnId: params.resizingColumnId,
      draggingColumnId: params.draggingColumnId,
      columnDropTargetId: params.columnDropTargetId,
      draggingRowId: params.draggingRowId,
      rowDropTargetId: params.rowDropTargetId,
      rowDropsAfterTarget: DataTableModel.#computeRowDropsAfterTarget(
        visibleRows,
        params.getRowId,
        params.draggingRowId,
        params.rowDropTargetId,
      ),
      columnDropsAfterTarget: DataTableModel.#computeColumnDropsAfterTarget(
        orderedColumnIds,
        params.draggingColumnId,
        params.columnDropTargetId,
      ),
      showLeftShadow: params.showLeftShadow,
      showRightShadow: params.showRightShadow,
      announcement: params.announcement,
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
    return this.#controlledPage !== undefined;
  }

  exportCsv(): string {
    return this.#coreModel.exportCsv();
  }

  syncOptions(options: DataTableModelOptions<T>): void {
    const nextIsPaginated = options.paginated === true;
    const nextPageSize = Math.max(1, Math.floor(options.pageSize ?? 20));
    const nextRowHeight = options.rowHeight ?? 44;
    const nextViewportHeight = options.viewportHeight ?? 360;
    const nextReorderableRows = options.reorderableRows === true;
    const nextSelectable = options.selectable === true;
    const nextHasExpandedRow = options.hasExpandedRow === true;

    const coreInputsChanged =
      this.#rows !== options.rows ||
      !DataTableModel.#sameColumns(this.#columns, options.columns) ||
      this.#getRowId !== options.getRowId ||
      this.#controlledFilter !== options.filterValue;

    const layoutInputsChanged =
      this.#isPaginated !== nextIsPaginated ||
      this.#pageSize !== nextPageSize ||
      this.#controlledPage !== options.page ||
      this.#rowHeight !== nextRowHeight ||
      this.#viewportHeight !== nextViewportHeight ||
      this.#reorderableRows !== nextReorderableRows ||
      this.#selectable !== nextSelectable ||
      this.#hasExpandedRow !== nextHasExpandedRow;

    if (!coreInputsChanged && !layoutInputsChanged) {
      return;
    }

    this.#columns = options.columns;
    this.#rows = options.rows;
    this.#getRowId = options.getRowId;
    this.#controlledFilter = options.filterValue;
    this.#isPaginated = nextIsPaginated;
    this.#pageSize = nextPageSize;
    this.#controlledPage = options.page;
    this.#rowHeight = nextRowHeight;
    this.#viewportHeight = nextViewportHeight;
    this.#reorderableRows = nextReorderableRows;
    this.#selectable = nextSelectable;
    this.#hasExpandedRow = nextHasExpandedRow;

    const nextIsSelectionControlled = options.selectedRowIds !== undefined;
    DevDiagnosticsController.warnControlledSwitch(
      "DataTable",
      "selectedRowIds",
      this.#isSelectionControlled,
      nextIsSelectionControlled,
    );
    this.#isSelectionControlled = nextIsSelectionControlled;
    if (options.selectedRowIds !== undefined && options.selectedRowIds !== this.#selectedRowIds) {
      this.#selectedRowIds = options.selectedRowIds;
      this.#coreModel.setSelectedRowIds(options.selectedRowIds);
    }

    if (coreInputsChanged) {
      this.#rebuildCoreModel();
    }

    this.syncStateSilent((prev) => this.#buildNextState(prev));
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
    let nextSelected: readonly string[];
    if (shiftRange && lastSelectedRowId !== null) {
      const allRowIds = this.#coreModel.getRows().map((row) => this.#getRowId(row));
      const anchorIdx = allRowIds.indexOf(lastSelectedRowId);
      const targetIdx = allRowIds.indexOf(rowId);
      if (anchorIdx !== -1 && targetIdx !== -1) {
        const start = Math.min(anchorIdx, targetIdx);
        const end = Math.max(anchorIdx, targetIdx);
        const merged = new Set(this.#coreModel.getSelectedRowIds());
        for (let idx = start; idx <= end; idx += 1) {
          const rangeId = allRowIds[idx];
          if (rangeId !== undefined) {
            merged.add(rangeId);
          }
        }
        nextSelected = [...merged];
      } else {
        const toggled = new Set(this.#coreModel.getSelectedRowIds());
        if (toggled.has(rowId)) {
          toggled.delete(rowId);
        } else {
          toggled.add(rowId);
        }
        nextSelected = [...toggled];
      }
    } else {
      const toggled = new Set(this.#coreModel.getSelectedRowIds());
      if (toggled.has(rowId)) {
        toggled.delete(rowId);
      } else {
        toggled.add(rowId);
      }
      nextSelected = [...toggled];
    }

    if (!this.#isSelectionControlled) {
      this.#selectedRowIds = nextSelected;
      this.#coreModel.setSelectedRowIds(nextSelected);
      this.setState(this.#buildNextState(this.getState()));
    }
    return nextSelected;
  }

  toggleSelectAll(): readonly string[] {
    const rowsNow = this.#coreModel.getRows();
    const currentSelected = new Set(this.#coreModel.getSelectedRowIds());
    const allSelected =
      rowsNow.length > 0 && rowsNow.every((row) => currentSelected.has(this.#getRowId(row)));
    if (allSelected) {
      for (const row of rowsNow) {
        currentSelected.delete(this.#getRowId(row));
      }
    } else {
      for (const row of rowsNow) {
        currentSelected.add(this.#getRowId(row));
      }
    }
    const nextSelected = [...currentSelected];
    if (!this.#isSelectionControlled) {
      this.#selectedRowIds = nextSelected;
      this.#coreModel.setSelectedRowIds(nextSelected);
      this.setState(this.#buildNextState(this.getState()));
    }
    return nextSelected;
  }

  selectAllVisible(): readonly string[] {
    const rowsNow = this.#coreModel.getRows();
    const nextSelected = rowsNow.map((row) => this.#getRowId(row));
    if (!this.#isSelectionControlled) {
      this.#selectedRowIds = nextSelected;
      this.#coreModel.setSelectedRowIds(nextSelected);
      this.setState(this.#buildNextState(this.getState()));
    }
    return nextSelected;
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
    this.#expandedIds = this.#expandedIds.includes(rowId)
      ? this.#expandedIds.filter((id) => id !== rowId)
      : [...this.#expandedIds, rowId];
    this.updateState((prev) => ({ ...prev, expandedIds: this.#expandedIds }));
  }

  setPage(nextPage: number): number {
    const clamped = Math.max(1, Math.min(nextPage, this.getState().totalPages));
    if (!this.isPageControlled()) {
      this.#uncontrolledPage = clamped;
    }
    this.setState(this.#buildNextState(this.getState()));
    return clamped;
  }

  updateScroll(metrics: DataTableScrollMetrics, canVirtualize: boolean): void {
    const prev = this.getState();
    const nextScrollTop = canVirtualize
      ? Math.floor(metrics.offsetY / this.#rowHeight) * this.#rowHeight
      : this.#scrollTop;
    const scrolledInline = Math.abs(metrics.offsetX);
    const maxScrollInline = Math.max(0, metrics.contentWidth - metrics.viewportWidth);
    const nextShowLeftShadow = scrolledInline > 0;
    const nextShowRightShadow = maxScrollInline > 0 && scrolledInline < maxScrollInline - 1;

    if (
      nextScrollTop === this.#scrollTop &&
      nextShowLeftShadow === prev.showLeftShadow &&
      nextShowRightShadow === prev.showRightShadow
    ) {
      return;
    }

    this.#scrollTop = nextScrollTop;
    const virtualWindow = ViewportWindowController.createVirtualWindow({
      totalCount: prev.displayedRows.length,
      itemHeight: this.#rowHeight,
      viewportHeight: this.#viewportHeight,
      scrollTop: this.#scrollTop,
      overscan: 4,
    });

    this.setState({
      ...prev,
      virtualWindow,
      showLeftShadow: nextShowLeftShadow,
      showRightShadow: nextShowRightShadow,
    });
  }

  setHoveredRowId(rowId: string | null): void {
    this.updateState((prev) =>
      prev.hoveredRowId === rowId ? prev : { ...prev, hoveredRowId: rowId },
    );
  }

  clearHoveredRowId(rowId: string): void {
    this.updateState((prev) =>
      prev.hoveredRowId === rowId ? { ...prev, hoveredRowId: null } : prev,
    );
  }

  setHoveredControlKey(key: string | null): void {
    this.updateState((prev) =>
      prev.hoveredControlKey === key ? prev : { ...prev, hoveredControlKey: key },
    );
  }

  clearHoveredControlKey(key: string): void {
    this.updateState((prev) =>
      prev.hoveredControlKey === key ? { ...prev, hoveredControlKey: null } : prev,
    );
  }

  setFocusedControlKey(key: string | null): void {
    this.updateState((prev) =>
      prev.focusedControlKey === key ? prev : { ...prev, focusedControlKey: key },
    );
  }

  clearFocusedControlKey(key: string): void {
    this.updateState((prev) =>
      prev.focusedControlKey === key ? { ...prev, focusedControlKey: null } : prev,
    );
  }

  setFilterFocused(focused: boolean): void {
    this.updateState((prev) =>
      prev.filterFocused === focused ? prev : { ...prev, filterFocused: focused },
    );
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

  #rebuildCoreModel(): void {
    const orderedColumns = DataTableModel.#orderColumns(this.#columns, this.#columnOrder);
    const activeFilterText = this.#controlledFilter ?? this.#uncontrolledFilter;
    this.#coreModel = DataTableModel.#buildCoreModel({
      rows: this.#rows,
      columns: orderedColumns,
      getRowId: this.#getRowId,
      filterText: activeFilterText,
      sortDescriptors: this.#sortDescriptors,
      selectedRowIds: this.#selectedRowIds,
      columnWidths: this.#columnWidths,
    });
  }

  #buildNextState(prev: Readonly<DataTableViewState<T>>): DataTableViewState<T> {
    const orderedColumns = DataTableModel.#orderColumns(this.#columns, this.#columnOrder);
    const activeFilterText = this.#controlledFilter ?? this.#uncontrolledFilter;
    return DataTableModel.#computeState({
      coreModel: this.#coreModel,
      orderedColumns,
      getRowId: this.#getRowId,
      activeFilterText,
      sortDescriptors: this.#sortDescriptors,
      selectedRowIds: this.#selectedRowIds,
      expandedIds: this.#expandedIds,
      columnWidths: this.#columnWidths,
      rowOrder: this.#rowOrder,
      isPaginated: this.#isPaginated,
      pageSize: this.#pageSize,
      requestedPage: this.#controlledPage ?? this.#uncontrolledPage,
      rowHeight: this.#rowHeight,
      viewportHeight: this.#viewportHeight,
      scrollTop: this.#scrollTop,
      reorderableRows: this.#reorderableRows,
      selectable: this.#selectable,
      hasExpandedRow: this.#hasExpandedRow,
      hoveredRowId: prev.hoveredRowId,
      hoveredControlKey: prev.hoveredControlKey,
      focusedControlKey: prev.focusedControlKey,
      filterFocused: prev.filterFocused,
      resizingColumnId: prev.resizingColumnId,
      draggingColumnId: prev.draggingColumnId,
      columnDropTargetId: prev.columnDropTargetId,
      draggingRowId: prev.draggingRowId,
      rowDropTargetId: prev.rowDropTargetId,
      showLeftShadow: prev.showLeftShadow,
      showRightShadow: prev.showRightShadow,
      announcement: prev.announcement,
    });
  }
}
