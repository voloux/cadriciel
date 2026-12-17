import { BaseController, GesturePhysicsController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { DataTableModel } from "../models/data_table_model.js";
import { hasNoButtonsPressed } from "../utils/has_no_buttons_pressed.js";
import { hasShiftKey } from "../utils/has_shift_key.js";
import { readElementBounds } from "../utils/read_element_bounds.js";
import { reorderStringIds } from "../utils/reorder_string_ids.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { DataTableColumn } from "../types/data_table_column.js";
import type { DataTableColumnReorderDragState } from "../types/data_table_column_reorder_drag_state.js";
import type { DataTableKeyEvent } from "../types/data_table_key_event.js";
import type { DataTableModelOptions } from "../types/data_table_model_options.js";
import type { DataTablePendingFocus } from "../types/data_table_pending_focus.js";
import type { DataTablePointerEvent } from "../types/data_table_pointer_event.js";
import type { DataTableResizeDragState } from "../types/data_table_resize_drag_state.js";
import type { DataTableRowReorderDragState } from "../types/data_table_row_reorder_drag_state.js";
import type { DataTableScrollMetrics } from "../types/data_table_scroll_metrics.js";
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

  constructor(modelOrOptions: DataTableModel<T> | DataTableModelOptions<T>) {
    super(
      modelOrOptions instanceof DataTableModel
        ? modelOrOptions
        : new DataTableModel(modelOrOptions),
    );
  }

  syncOptions(options: DataTableModelOptions<T>): void {
    this.model.syncOptions(options);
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
    const nextSelected = this.model.selectAllVisible();
    options?.onTactile?.("selection");
    options?.onSelectionChange?.(nextSelected);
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

  handleScroll(metrics: DataTableScrollMetrics, canVirtualize: boolean): void {
    this.model.updateScroll(metrics, canVirtualize);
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
        this.#pendingFocus = { kind: "row", id: rowId };
        this.handleCommitRowOrder(reorderStringIds(currentIds, rowId, targetId), rowId, options);
      }
    } else if (event.key === "ArrowDown" && idx !== -1 && idx < currentIds.length - 1) {
      const targetId = currentIds[idx + 1];
      if (targetId !== undefined) {
        event.preventDefault();
        this.#pendingFocus = { kind: "row", id: rowId };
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
      readonly rowNodes: ReadonlyMap<string, unknown>;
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
    for (const [candidateId, rowEl] of options.rowNodes.entries()) {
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
    const targetIndex = colIndex + delta;
    if (delta !== 0 && targetIndex >= 0 && targetIndex < currentKeys.length) {
      const targetKey = currentKeys[targetIndex];
      if (targetKey !== undefined) {
        event.preventDefault();
        this.#pendingFocus = { kind: "column", id: columnId };
        this.handleCommitColumnOrder(
          reorderStringIds(currentKeys, columnId, targetKey),
          columnId,
          options,
        );
      }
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
      readonly headerNodes: ReadonlyMap<string, unknown>;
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
    for (const [candidateId, headerEl] of options.headerNodes.entries()) {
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

  flushPendingFocus(
    rowGripNodes: ReadonlyMap<string, unknown>,
    headerNodes: ReadonlyMap<string, unknown>,
  ): void {
    const pending = this.#pendingFocus;
    if (pending === null) {
      return;
    }
    this.#pendingFocus = null;
    DomInteractionController.focusDomElement(
      pending.kind === "row" ? rowGripNodes.get(pending.id) : headerNodes.get(pending.id),
    );
  }

  setHoveredRowId(rowId: string | null): void {
    this.model.setHoveredRowId(rowId);
  }

  clearHoveredRowId(rowId: string): void {
    this.model.clearHoveredRowId(rowId);
  }

  setHoveredControlKey(key: string | null): void {
    this.model.setHoveredControlKey(key);
  }

  clearHoveredControlKey(key: string): void {
    this.model.clearHoveredControlKey(key);
  }

  focusControl(key: string, shouldShowFocusRing: boolean): void {
    if (shouldShowFocusRing) {
      this.model.setFocusedControlKey(key);
    }
  }

  clearFocusedControlKey(key: string): void {
    this.model.clearFocusedControlKey(key);
  }

  setFilterFocused(focused: boolean): void {
    this.model.setFilterFocused(focused);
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
