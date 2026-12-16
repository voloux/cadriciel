import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { createDataTableController, createVirtualWindow, snapToGrid } from "@voloux/ui/core";
import { useCollapsible, useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  ScrollViewPrimitive,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { safeReleasePointerCapture } from "../../../utils/safe-release-pointer-capture.js";
import { safeSetPointerCapture } from "../../../utils/safe-set-pointer-capture.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { Pagination } from "../../pagination/index.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DataTableColumn } from "../types/data-table-column.js";
import type { DataTableProps } from "../types/data-table-props.js";

function formatCellValue(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

interface SortStateDescriptor {
  readonly columnId: string;
  readonly direction: "asc" | "desc";
}

interface ResizeDragState {
  readonly columnId: string;
  readonly startX: number;
  readonly startWidth: number;
  readonly pointerId: number | undefined;
  lastSnapTarget: number | null;
}

interface ColumnReorderDragState {
  readonly columnId: string;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  active: boolean;
}

interface RowReorderDragState {
  readonly rowId: string;
  readonly startX: number;
  readonly startY: number;
  readonly pointerId: number | undefined;
  active: boolean;
}

const GRIP_COLUMN_WIDTH = 28;
const SELECT_COLUMN_WIDTH = 44;
const EXPAND_COLUMN_WIDTH = 36;

function hasShiftKey(event: unknown): boolean {
  return (
    typeof event === "object" && event !== null && "shiftKey" in event && event.shiftKey === true
  );
}

function hasNoButtonsPressed(event: unknown): boolean {
  return typeof event === "object" && event !== null && "buttons" in event && event.buttons === 0;
}

function readElementBounds(
  node: unknown,
): {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
} | null {
  if (typeof node === "object" && node !== null && "getBoundingClientRect" in node) {
    const fn = node.getBoundingClientRect;
    if (typeof fn === "function") {
      const rect: unknown = fn.call(node);
      if (
        typeof rect === "object" &&
        rect !== null &&
        "left" in rect &&
        "right" in rect &&
        "top" in rect &&
        "bottom" in rect &&
        typeof rect.left === "number" &&
        typeof rect.right === "number" &&
        typeof rect.top === "number" &&
        typeof rect.bottom === "number"
      ) {
        return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
      }
    }
  }
  return null;
}

function reorderStringIds(ids: readonly string[], fromId: string, toId: string): readonly string[] {
  const fromIdx = ids.indexOf(fromId);
  const toIdx = ids.indexOf(toId);
  if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) {
    return ids;
  }
  const next = [...ids];
  const [moved] = next.splice(fromIdx, 1);
  if (moved !== undefined) {
    next.splice(toIdx, 0, moved);
  }
  return next;
}

interface DataTableExpandedRowProps {
  readonly open: boolean;
  readonly animateLayout: boolean;
  readonly padding: number;
  readonly backgroundColor: string;
  readonly borderTopColor: string;
  readonly testId: string | undefined;
  readonly renderContent: () => ReactNode;
}

function DataTableExpandedRow(props: DataTableExpandedRowProps): ReactElement | null {
  const { open, animateLayout, padding, backgroundColor, borderTopColor, testId, renderContent } =
    props;
  const collapsible = useCollapsible({ open, durationMs: animateLayout ? undefined : 0 });

  if (!collapsible.isMounted) {
    return null;
  }

  return (
    <Box
      style={{
        display: "grid",
        gridTemplateRows: collapsible.isExpanded ? "1fr" : "0fr",
        opacity: collapsible.isExpanded ? 1 : 0,
        pointerEvents: collapsible.isExpanded ? undefined : "none",
        transition: animateLayout
          ? "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard), opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
          : "none",
      }}
    >
      <Box style={{ overflow: "hidden", minHeight: 0 }}>
        <Box
          style={{
            padding,
            backgroundColor,
            borderWidth: 0,
            borderStyle: "solid",
            borderTopWidth: 1,
            borderTopColor,
          }}
          testId={testId}
        >
          {renderContent()}
        </Box>
      </Box>
    </Box>
  );
}

export function DataTable<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
>(props: DataTableProps<T>): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const animateLayout = config.motion.layoutTransitions && !reducedMotion;
  const isRtl = config.layout.direction === "rtl";
  const dirSign = isRtl ? -1 : 1;
  const resizingConfig = config.interaction.resizing;
  const dndConfig = config.interaction.dragAndDrop;
  const canReorderColumns = props.reorderableColumns === true && dndConfig.enabled;
  const canReorderRows = props.reorderableRows === true && dndConfig.enabled;
  const activationDistancePx = Math.max(0, dndConfig.activationDistancePx);

  const [filterText, setFilterText] = useState("");
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [hoveredControlKey, setHoveredControlKey] = useState<string | null>(null);
  const [focusedControlKey, setFocusedControlKey] = useState<string | null>(null);
  const [resizingColumnId, setResizingColumnId] = useState<string | null>(null);
  const [columnOrder, setColumnOrder] = useState<readonly string[] | null>(null);
  const [draggingColumnId, setDraggingColumnId] = useState<string | null>(null);
  const [columnDropTargetId, setColumnDropTargetId] = useState<string | null>(null);
  const [rowOrder, setRowOrder] = useState<readonly string[] | null>(null);
  const [draggingRowId, setDraggingRowId] = useState<string | null>(null);
  const [rowDropTargetId, setRowDropTargetId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [filterFocused, setFilterFocused] = useState(false);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  const tabularNums = config.typography.tabularNumerals ? "tabular-nums" : undefined;
  const doubleClickResetMs = config.interaction.gestures.doubleTapWindowMs;
  const [scrollTop, setScrollTop] = useState(0);
  const [showLeftShadow, setShowLeftShadow] = useState(false);
  const [showRightShadow, setShowRightShadow] = useState(false);
  const [uncontrolledPage, setUncontrolledPage] = useState(() =>
    Math.max(1, Math.floor(props.defaultPage ?? 1)),
  );
  const [expandedIds, setExpandedIds] = useState<readonly string[]>([]);
  const [sortState, setSortState] = useState<readonly SortStateDescriptor[]>([]);
  const [selectedState, setSelectedState] = useState<readonly string[]>([]);
  const [columnWidths, setColumnWidths] = useState<Readonly<Record<string, number>>>({});

  const shiftKeyRef = useRef(false);
  const rowShiftKeyRef = useRef(false);
  const lastSelectedRowIdRef = useRef<string | null>(null);
  const resizeDragRef = useRef<ResizeDragState | null>(null);
  const lastResizeClickRef = useRef<{ readonly columnId: string; readonly time: number } | null>(
    null,
  );
  const columnDragRef = useRef<ColumnReorderDragState | null>(null);
  const columnDropTargetRef = useRef<string | null>(null);
  const headerRefs = useRef<Map<string, unknown>>(new Map());
  const rowDragRef = useRef<RowReorderDragState | null>(null);
  const rowDropTargetRef = useRef<string | null>(null);
  const rowRefs = useRef<Map<string, unknown>>(new Map());
  const rowGripRefs = useRef<Map<string, unknown>>(new Map());
  const columnWidthsRef = useRef<Readonly<Record<string, number>>>({});
  const pendingFocusRef = useRef<{ readonly kind: "row" | "column"; readonly id: string } | null>(
    null,
  );

  // Keyboard reordering re-inserts the moved row / header, which drops DOM focus; hand it
  // back so repeated Alt+Arrow presses keep moving the same item.
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (pending === null) {
      return;
    }
    pendingFocusRef.current = null;
    focusDomElement(
      pending.kind === "row"
        ? rowGripRefs.current.get(pending.id)
        : headerRefs.current.get(pending.id),
    );
  });

  const focusControl = useCallback(
    (key: string): void => {
      if (focusModality.shouldShowFocusRing()) {
        setFocusedControlKey(key);
      }
    },
    [focusModality],
  );

  const orderedColumns = useMemo((): ReadonlyArray<DataTableColumn<T>> => {
    if (columnOrder === null) {
      return props.columns;
    }
    const byId = new Map(props.columns.map((col) => [col.id, col]));
    const result: Array<DataTableColumn<T>> = [];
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
  }, [columnOrder, props.columns]);

  const activeFilterText = props.filterValue ?? filterText;
  const isFilterControlled = props.filterValue !== undefined;
  const isPageControlled = props.page !== undefined;

  const controller = useMemo(() => {
    const nextController = createDataTableController<T>({
      rows: props.rows,
      columns: orderedColumns,
      getRowId: props.getRowId,
    });
    if (activeFilterText.length > 0) {
      nextController.setFilterQuery(activeFilterText);
    }
    for (const sort of sortState) {
      nextController.toggleSort(sort.columnId, true);
      if (sort.direction === "desc") {
        nextController.toggleSort(sort.columnId, true);
      }
    }
    for (const rowId of selectedState) {
      nextController.toggleRowSelection(rowId);
    }
    for (const [columnId, widthPx] of Object.entries(columnWidths)) {
      nextController.setColumnWidth(columnId, widthPx);
    }
    return nextController;
  }, [
    props.rows,
    orderedColumns,
    props.getRowId,
    activeFilterText,
    sortState,
    selectedState,
    columnWidths,
  ]);

  const {
    onSelectionChange,
    onExportCsv,
    onFilterChange,
    onPageChange,
    onColumnOrderChange,
    onColumnWidthsChange,
    onRowOrderChange,
    getRowId,
  } = props;

  const handleFilterChange = useCallback(
    (nextValue: string): void => {
      if (!isFilterControlled) {
        setFilterText(nextValue);
      }
      if (!isPageControlled) {
        setUncontrolledPage(1);
      }
      if (onFilterChange !== undefined) {
        onFilterChange(nextValue);
      }
    },
    [isFilterControlled, isPageControlled, onFilterChange],
  );

  const handleToggleSort = useCallback(
    (columnId: string, multi: boolean): void => {
      controller.toggleSort(columnId, multi);
      setSortState(controller.getSortDescriptors());
      // A manual row order would otherwise keep overriding every later sort.
      setRowOrder(null);
      tactile.trigger("selection");
    },
    [controller, tactile],
  );

  const handleToggleRowSelection = useCallback(
    (rowId: string, shiftRange = false): void => {
      let nextSelected: readonly string[];
      if (shiftRange && lastSelectedRowIdRef.current !== null) {
        const allRowIds = controller.getRows().map((row) => getRowId(row));
        const anchorIdx = allRowIds.indexOf(lastSelectedRowIdRef.current);
        const targetIdx = allRowIds.indexOf(rowId);
        if (anchorIdx !== -1 && targetIdx !== -1) {
          const start = Math.min(anchorIdx, targetIdx);
          const end = Math.max(anchorIdx, targetIdx);
          const merged = new Set(controller.getSelectedRowIds());
          for (let idx = start; idx <= end; idx += 1) {
            const rangeId = allRowIds[idx];
            if (rangeId !== undefined) {
              merged.add(rangeId);
            }
          }
          nextSelected = [...merged];
        } else {
          nextSelected = controller.toggleRowSelection(rowId);
        }
      } else {
        nextSelected = controller.toggleRowSelection(rowId);
      }
      lastSelectedRowIdRef.current = rowId;
      setSelectedState(nextSelected);
      tactile.trigger("selection");
      if (onSelectionChange !== undefined) {
        onSelectionChange(nextSelected);
      }
    },
    [controller, getRowId, tactile, onSelectionChange],
  );

  const handleToggleSelectAll = useCallback((): void => {
    const rowsNow = controller.getRows();
    const currentSelected = new Set(controller.getSelectedRowIds());
    const allSelected =
      rowsNow.length > 0 && rowsNow.every((row) => currentSelected.has(getRowId(row)));
    let nextSelected: readonly string[] = [...currentSelected];
    if (allSelected) {
      for (const row of rowsNow) {
        const id = getRowId(row);
        if (currentSelected.has(id)) {
          nextSelected = controller.toggleRowSelection(id);
        }
      }
    } else {
      for (const row of rowsNow) {
        const id = getRowId(row);
        if (!currentSelected.has(id)) {
          nextSelected = controller.toggleRowSelection(id);
        }
      }
    }
    setSelectedState(nextSelected);
    tactile.trigger("selection");
    if (onSelectionChange !== undefined) {
      onSelectionChange(nextSelected);
    }
  }, [controller, getRowId, tactile, onSelectionChange]);

  const handleColumnResize = useCallback(
    (columnId: string, widthPx: number): void => {
      controller.setColumnWidth(columnId, widthPx);
      const nextWidth = controller.getColumnWidth(columnId);
      if (columnWidthsRef.current[columnId] === nextWidth) {
        return;
      }
      // Notify outside the state updater: updaters run twice under StrictMode.
      const updated = { ...columnWidthsRef.current, [columnId]: nextWidth };
      columnWidthsRef.current = updated;
      setColumnWidths(updated);
      onColumnWidthsChange?.(updated);
    },
    [controller, onColumnWidthsChange],
  );

  const handleCommitColumnOrder = useCallback(
    (nextOrder: readonly string[], movedColumnId: string): void => {
      setColumnOrder(nextOrder);
      tactile.trigger("snap");
      const header = props.columns.find((col) => col.id === movedColumnId)?.header;
      setAnnouncement(
        `Moved column "${header ?? movedColumnId}" to position ${String(nextOrder.indexOf(movedColumnId) + 1)} of ${String(nextOrder.length)}`,
      );
      onColumnOrderChange?.(nextOrder);
    },
    [onColumnOrderChange, props.columns, tactile],
  );

  const handleCommitRowOrder = useCallback(
    (nextOrder: readonly string[], movedRowId: string): void => {
      setRowOrder(nextOrder);
      // The order is manual from here on; the headers must stop reporting a sort.
      setSortState([]);
      tactile.trigger("snap");
      setAnnouncement(
        `Moved row ${movedRowId} to position ${String(nextOrder.indexOf(movedRowId) + 1)} of ${String(nextOrder.length)}`,
      );
      onRowOrderChange?.(nextOrder);
    },
    [onRowOrderChange, tactile],
  );

  useEffect(() => {
    if (
      (draggingColumnId === null && draggingRowId === null) ||
      typeof globalThis.addEventListener !== "function"
    ) {
      return undefined;
    }
    const handleGlobalKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        columnDragRef.current = null;
        columnDropTargetRef.current = null;
        setDraggingColumnId(null);
        setColumnDropTargetId(null);
        rowDragRef.current = null;
        rowDropTargetRef.current = null;
        setDraggingRowId(null);
        setRowDropTargetId(null);
        tactile.trigger("selection");
      }
    };
    globalThis.addEventListener("keydown", handleGlobalKeyDown);
    return (): void => {
      globalThis.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [draggingColumnId, draggingRowId, tactile]);

  const handleToggleExpand = useCallback(
    (rowId: string): void => {
      setExpandedIds((prev) =>
        prev.includes(rowId) ? prev.filter((id) => id !== rowId) : [...prev, rowId],
      );
      tactile.trigger("selection");
    },
    [tactile],
  );

  const handleExportCsv = useCallback((): void => {
    if (onExportCsv !== undefined) {
      onExportCsv(controller.exportCsv());
    }
  }, [controller, onExportCsv]);

  // Filtering and sorting walk every row; keep them off the scroll / hover render path.
  const rawVisibleRows = useMemo(() => controller.getRows(), [controller]);
  const visibleRows = useMemo(() => {
    if (rowOrder === null) {
      return rawVisibleRows;
    }
    const byId = new Map(rawVisibleRows.map((row) => [getRowId(row), row]));
    const ordered: T[] = [];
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
  }, [getRowId, rawVisibleRows, rowOrder]);
  const sortDescriptors = controller.getSortDescriptors();
  const selectedIdSet = useMemo(() => new Set(selectedState), [selectedState]);

  const isPaginated = props.paginated === true;
  const pageSize = Math.max(1, Math.floor(props.pageSize ?? 20));
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const requestedPage = props.page ?? uncontrolledPage;
  const currentPage = Math.max(1, Math.min(requestedPage, totalPages));
  const pageStartIndex = isPaginated ? (currentPage - 1) * pageSize : 0;

  const displayedRows = useMemo(() => {
    if (!isPaginated) {
      return visibleRows;
    }
    return visibleRows.slice(pageStartIndex, pageStartIndex + pageSize);
  }, [isPaginated, visibleRows, pageStartIndex, pageSize]);

  const handlePageChange = useCallback(
    (nextPage: number): void => {
      const clamped = Math.max(1, Math.min(nextPage, totalPages));
      if (!isPageControlled) {
        setUncontrolledPage(clamped);
      }
      if (onPageChange !== undefined) {
        onPageChange(clamped);
      }
    },
    [totalPages, isPageControlled, onPageChange],
  );

  const rowHeight = props.rowHeight ?? 44;
  const viewportHeight = props.viewportHeight ?? 360;
  const canVirtualize = props.renderExpandedRow === undefined;

  // Leading utility columns, in inline order: grip, selection, expander.
  const gripColumnWidth = props.reorderableRows === true ? GRIP_COLUMN_WIDTH : 0;
  const selectColumnWidth = props.selectable === true ? SELECT_COLUMN_WIDTH : 0;
  const expandColumnWidth = props.renderExpandedRow !== undefined ? EXPAND_COLUMN_WIDTH : 0;

  const virtualWindow = useMemo(
    () =>
      createVirtualWindow({
        totalCount: displayedRows.length,
        itemHeight: rowHeight,
        viewportHeight,
        scrollTop,
        overscan: 4,
      }),
    [displayedRows.length, rowHeight, viewportHeight, scrollTop],
  );

  const pinLayout = useMemo(() => {
    const leftOffsets = new Map<string, number>();
    const rightOffsets = new Map<string, number>();
    let leftCursor = gripColumnWidth + selectColumnWidth + expandColumnWidth;
    let lastLeftPinnedId: string | undefined;

    for (const col of orderedColumns) {
      if (col.pinned === "left") {
        leftOffsets.set(col.id, leftCursor);
        leftCursor += controller.getColumnWidth(col.id);
        lastLeftPinnedId = col.id;
      }
    }

    let rightCursor = 0;
    let firstRightPinnedId: string | undefined;
    for (let index = orderedColumns.length - 1; index >= 0; index -= 1) {
      const col = orderedColumns[index];
      if (col?.pinned === "right") {
        rightOffsets.set(col.id, rightCursor);
        rightCursor += controller.getColumnWidth(col.id);
        firstRightPinnedId = col.id;
      }
    }

    return { leftOffsets, rightOffsets, lastLeftPinnedId, firstRightPinnedId };
  }, [orderedColumns, gripColumnWidth, selectColumnWidth, expandColumnWidth, controller]);

  const hasLeftPinned = pinLayout.lastLeftPinnedId !== undefined;
  const pinnedShadowColor = scheme === "dark" ? "rgba(0, 0, 0, 0.45)" : "rgba(0, 0, 0, 0.12)";

  const getPinnedStyle = (
    col: DataTableColumn<T>,
    isHeader: boolean,
    rowBgColor?: string,
  ): PrimitiveStyle => {
    const resolvedRowBg =
      rowBgColor === undefined || rowBgColor === "transparent"
        ? schemeTokens.ramps.neutral.step1
        : rowBgColor;
    const bgColor = isHeader ? schemeTokens.ramps.neutral.step2 : resolvedRowBg;
    if (col.pinned === "left") {
      return {
        position: "sticky",
        insetInlineStart: pinLayout.leftOffsets.get(col.id) ?? 0,
        zIndex: isHeader ? 3 : 2,
        backgroundColor: bgColor,
        boxShadow:
          col.id === pinLayout.lastLeftPinnedId && showLeftShadow
            ? `${String(4 * dirSign)}px 0 8px -2px ${pinnedShadowColor}`
            : undefined,
      };
    }
    if (col.pinned === "right") {
      return {
        position: "sticky",
        insetInlineEnd: pinLayout.rightOffsets.get(col.id) ?? 0,
        zIndex: isHeader ? 3 : 2,
        backgroundColor: bgColor,
        boxShadow:
          col.id === pinLayout.firstRightPinnedId && showRightShadow
            ? `${String(-4 * dirSign)}px 0 8px -2px ${pinnedShadowColor}`
            : undefined,
      };
    }
    return {};
  };

  const flexibleColumnId = useMemo((): string | undefined => {
    for (let index = orderedColumns.length - 1; index >= 0; index -= 1) {
      const col = orderedColumns[index];
      if (col !== undefined && col.pinned === undefined) {
        return col.id;
      }
    }
    return orderedColumns.at(-1)?.id;
  }, [orderedColumns]);

  const containerStyle = useMemo((): PrimitiveStyle => {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      boxSizing: "border-box",
      overflow: "hidden",
    };
    if (props.style !== undefined) {
      return { ...base, ...props.style };
    }
    return base;
  }, [props.style]);

  const showToolbar = props.filterable === true || onExportCsv !== undefined;

  // `reorderStringIds` puts the dragged item at the target's index, i.e. after the target
  // when moving towards the end and before it when moving towards the start.
  const rowDropsAfterTarget = useMemo((): boolean => {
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
  }, [draggingRowId, getRowId, rowDropTargetId, visibleRows]);

  const columnDropsAfterTarget = useMemo((): boolean => {
    if (draggingColumnId === null || columnDropTargetId === null) {
      return false;
    }
    const draggingIndex = orderedColumns.findIndex((col) => col.id === draggingColumnId);
    const targetIndex = orderedColumns.findIndex((col) => col.id === columnDropTargetId);
    return draggingIndex !== -1 && targetIndex > draggingIndex;
  }, [columnDropTargetId, draggingColumnId, orderedColumns]);

  const renderRowCells = (row: T, rowId: string): ReactElement => {
    const isSelected = selectedIdSet.has(rowId);
    const isExpanded = expandedIds.includes(rowId);
    const isRowHovered = hoveredRowId === rowId;
    const isRowDragging = draggingRowId === rowId;
    const isRowDropTarget = rowDropTargetId === rowId && draggingRowId !== null && !isRowDragging;
    let rowBgColor = "transparent";
    if (isSelected) {
      rowBgColor = schemeTokens.ramps.brand.step2;
    } else if (isRowHovered) {
      rowBgColor = schemeTokens.ramps.neutral.step2;
    }
    const pinnedRowBgColor =
      rowBgColor === "transparent" ? schemeTokens.ramps.neutral.step1 : rowBgColor;

    return (
      <Box
        ariaSelected={props.selectable === true ? isSelected : undefined}
        key={rowId}
        onPointerEnter={() => {
          setHoveredRowId(rowId);
        }}
        onPointerLeave={() => {
          setHoveredRowId((prev) => (prev === rowId ? null : prev));
        }}
        ref={(el) => {
          if (el === null) {
            rowRefs.current.delete(rowId);
          } else {
            rowRefs.current.set(rowId, el);
          }
        }}
        role="row"
        style={{
          display: "flex",
          flexDirection: "column",
          borderWidth: 0,
          borderStyle: "solid",
          // The dragged row takes the target's index: below it when moving down, above
          // it when moving up. Draw the line on the edge it will actually land on.
          borderTopWidth: isRowDropTarget && !rowDropsAfterTarget ? 2 : 0,
          borderTopColor:
            isRowDropTarget && !rowDropsAfterTarget ? schemeTokens.ramps.brand.step9 : undefined,
          borderBottomWidth: isRowDropTarget && rowDropsAfterTarget ? 2 : 1,
          borderBottomColor:
            isRowDropTarget && rowDropsAfterTarget
              ? schemeTokens.ramps.brand.step9
              : schemeTokens.borderSubtle,
          backgroundColor: rowBgColor,
          opacity: isRowDragging ? 0.65 : 1,
          transition: reducedMotion
            ? undefined
            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        }}
        testId={props.testId !== undefined ? `${props.testId}-row-${rowId}` : undefined}
      >
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            minHeight: rowHeight,
          }}
        >
          {props.reorderableRows === true ? (
            <Box
              ariaLabel={`Reorder row ${rowId}`}
              onKeyDown={(event) => {
                if (!event.altKey) {
                  return;
                }
                const currentIds = visibleRows.map((entry) => getRowId(entry));
                const idx = currentIds.indexOf(rowId);
                if (event.key === "ArrowUp" && idx > 0) {
                  const targetId = currentIds[idx - 1];
                  if (targetId !== undefined) {
                    event.preventDefault();
                    pendingFocusRef.current = { kind: "row", id: rowId };
                    handleCommitRowOrder(reorderStringIds(currentIds, rowId, targetId), rowId);
                  }
                } else if (event.key === "ArrowDown" && idx !== -1 && idx < currentIds.length - 1) {
                  const targetId = currentIds[idx + 1];
                  if (targetId !== undefined) {
                    event.preventDefault();
                    pendingFocusRef.current = { kind: "row", id: rowId };
                    handleCommitRowOrder(reorderStringIds(currentIds, rowId, targetId), rowId);
                  }
                }
              }}
              onLostPointerCapture={() => {
                rowDragRef.current = null;
                rowDropTargetRef.current = null;
                setDraggingRowId(null);
                setRowDropTargetId(null);
              }}
              onPointerCancel={(event) => {
                const drag = rowDragRef.current;
                safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
                rowDragRef.current = null;
                rowDropTargetRef.current = null;
                setDraggingRowId(null);
                setRowDropTargetId(null);
              }}
              onPointerDown={
                canReorderRows
                  ? (event) => {
                      if (event.button !== 0) {
                        return;
                      }
                      event.stopPropagation();
                      safeSetPointerCapture(event.currentTarget, event.pointerId);
                      rowDragRef.current = {
                        rowId,
                        startX: event.clientX,
                        startY: event.clientY,
                        pointerId: event.pointerId,
                        active: false,
                      };
                    }
                  : undefined
              }
              onPointerMove={
                canReorderRows
                  ? (event) => {
                      const drag = rowDragRef.current;
                      if (drag === null || drag.rowId !== rowId) {
                        return;
                      }
                      if (
                        !drag.active &&
                        Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <
                          activationDistancePx
                      ) {
                        return;
                      }
                      if (!drag.active) {
                        drag.active = true;
                        setDraggingRowId(rowId);
                        tactile.trigger("dragStart");
                      }
                      let nextTarget: string | null = null;
                      for (const [candidateId, rowEl] of rowRefs.current.entries()) {
                        if (candidateId === rowId) {
                          continue;
                        }
                        const rect = readElementBounds(rowEl);
                        if (
                          rect !== null &&
                          event.clientY >= rect.top &&
                          event.clientY <= rect.bottom
                        ) {
                          nextTarget = candidateId;
                          break;
                        }
                      }
                      if (nextTarget !== rowDropTargetRef.current) {
                        rowDropTargetRef.current = nextTarget;
                        setRowDropTargetId(nextTarget);
                        if (nextTarget !== null) {
                          tactile.trigger("dragMove");
                        }
                      }
                    }
                  : undefined
              }
              onPointerUp={
                canReorderRows
                  ? (event) => {
                      const drag = rowDragRef.current;
                      const targetId = rowDropTargetRef.current;
                      safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
                      rowDragRef.current = null;
                      rowDropTargetRef.current = null;
                      setDraggingRowId(null);
                      setRowDropTargetId(null);
                      if (drag?.active === true && targetId !== null && targetId !== rowId) {
                        const currentIds = visibleRows.map((entry) => getRowId(entry));
                        handleCommitRowOrder(reorderStringIds(currentIds, rowId, targetId), rowId);
                      }
                    }
                  : undefined
              }
              ref={(el) => {
                if (el === null) {
                  rowGripRefs.current.delete(rowId);
                } else {
                  rowGripRefs.current.set(rowId, el);
                }
              }}
              role="gridcell"
              style={{
                width: GRIP_COLUMN_WIDTH,
                minWidth: GRIP_COLUMN_WIDTH,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: canReorderRows ? "grab" : undefined,
                color: schemeTokens.foregroundMuted,
                touchAction: canReorderRows ? "none" : undefined,
                ...(hasLeftPinned
                  ? {
                      position: "sticky",
                      insetInlineStart: 0,
                      zIndex: 2,
                      backgroundColor: pinnedRowBgColor,
                    }
                  : {}),
              }}
              tabIndex={0}
              testId={props.testId !== undefined ? `${props.testId}-row-grip-${rowId}` : undefined}
            >
              <Icon name="grip-vertical" size={14} />
            </Box>
          ) : null}

          {props.selectable === true ? (
            <Box
              onKeyDown={(event) => {
                rowShiftKeyRef.current = event.shiftKey;
              }}
              onPointerDown={(event: unknown) => {
                rowShiftKeyRef.current = hasShiftKey(event);
              }}
              role="gridcell"
              style={{
                width: SELECT_COLUMN_WIDTH,
                minWidth: SELECT_COLUMN_WIDTH,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                ...(hasLeftPinned
                  ? {
                      position: "sticky",
                      insetInlineStart: gripColumnWidth,
                      zIndex: 2,
                      backgroundColor: pinnedRowBgColor,
                    }
                  : {}),
              }}
            >
              <PressablePrimitive
                ariaChecked={isSelected}
                ariaLabel={`Select row ${rowId}`}
                onBlur={() => {
                  setFocusedControlKey((prev) => (prev === `select-${rowId}` ? null : prev));
                }}
                onFocus={() => {
                  focusControl(`select-${rowId}`);
                }}
                onPress={() => {
                  const isShift = rowShiftKeyRef.current;
                  rowShiftKeyRef.current = false;
                  handleToggleRowSelection(rowId, isShift);
                }}
                role="checkbox"
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: isSelected
                    ? schemeTokens.ramps.brand.step9
                    : schemeTokens.borderStrong,
                  backgroundColor: isSelected ? schemeTokens.ramps.brand.step9 : "transparent",
                  outlineStyle: "none",
                  boxShadow: focusedControlKey === `select-${rowId}` ? focusRingShadow : undefined,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 0,
                }}
                testId={props.testId !== undefined ? `${props.testId}-select-${rowId}` : undefined}
                type="button"
              >
                {isSelected ? (
                  <Icon color={schemeTokens.ramps.brand.onSolid} name="check-lg" size={12} />
                ) : null}
              </PressablePrimitive>
            </Box>
          ) : null}

          {props.renderExpandedRow !== undefined ? (
            <Box
              role="gridcell"
              style={{
                width: EXPAND_COLUMN_WIDTH,
                minWidth: EXPAND_COLUMN_WIDTH,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                ...(hasLeftPinned
                  ? {
                      position: "sticky",
                      insetInlineStart: gripColumnWidth + selectColumnWidth,
                      zIndex: 2,
                      backgroundColor: pinnedRowBgColor,
                    }
                  : {}),
              }}
            >
              <PressablePrimitive
                ariaExpanded={isExpanded}
                ariaLabel={`Expand row ${rowId}`}
                onBlur={() => {
                  setFocusedControlKey((prev) => (prev === `expand-${rowId}` ? null : prev));
                }}
                onFocus={() => {
                  focusControl(`expand-${rowId}`);
                }}
                onHoverIn={() => {
                  setHoveredControlKey(`expand-${rowId}`);
                }}
                onHoverOut={() => {
                  setHoveredControlKey((prev) => (prev === `expand-${rowId}` ? null : prev));
                }}
                onPress={() => {
                  handleToggleExpand(rowId);
                }}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  outlineStyle: "none",
                  backgroundColor:
                    hoveredControlKey === `expand-${rowId}`
                      ? schemeTokens.ramps.neutral.step3
                      : "transparent",
                  boxShadow: focusedControlKey === `expand-${rowId}` ? focusRingShadow : undefined,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 0,
                }}
                testId={props.testId !== undefined ? `${props.testId}-expand-${rowId}` : undefined}
                type="button"
              >
                <Box
                  ariaHidden
                  as="span"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: isExpanded ? "rotate(90deg)" : "rotate(0deg)",
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }}
                >
                  <Icon
                    color={schemeTokens.foregroundMuted}
                    mirrorInRtl
                    name="chevron-right"
                    size={14}
                  />
                </Box>
              </PressablePrimitive>
            </Box>
          ) : null}

          {orderedColumns.map((col) => {
            const width = controller.getColumnWidth(col.id);
            const pinnedStyle = getPinnedStyle(col, false, rowBgColor);
            const isFlexible = col.id === flexibleColumnId;
            const colAlign = col.align ?? "start";
            let textAlign: "start" | "center" | "end" = "start";
            if (colAlign === "center") {
              textAlign = "center";
            } else if (colAlign === "end") {
              textAlign = "end";
            }
            return (
              <Box
                key={col.id}
                role="gridcell"
                style={{
                  width,
                  minWidth: isFlexible ? width : (col.minWidthPx ?? 64),
                  flexGrow: isFlexible ? 1 : 0,
                  flexShrink: 0,
                  paddingInline: tokens.spacing["3"] ?? 12,
                  paddingBlock: tokens.spacing["2"] ?? 8,
                  boxSizing: "border-box",
                  overflow: "hidden",
                  textAlign,
                  fontVariantNumeric: tabularNums,
                  ...pinnedStyle,
                }}
                testId={
                  props.testId !== undefined ? `${props.testId}-cell-${rowId}-${col.id}` : undefined
                }
              >
                {col.renderCell !== undefined ? (
                  col.renderCell(row)
                ) : (
                  <TextPrimitive
                    as="span"
                    style={{
                      display: "block",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      textAlign,
                      fontVariantNumeric: tabularNums,
                      fontFamily:
                        config.typography.fontFamily[config.typography.roles.ui].join(", "),
                      fontSize: tokens.typography.sm.fontSize,
                      lineHeight: `${tokens.typography.sm.lineHeight}px`,
                      color: schemeTokens.foreground,
                    }}
                  >
                    {formatCellValue(row[col.id])}
                  </TextPrimitive>
                )}
              </Box>
            );
          })}
        </Box>

        {props.renderExpandedRow !== undefined ? (
          <DataTableExpandedRow
            animateLayout={animateLayout}
            backgroundColor={schemeTokens.ramps.neutral.step2}
            borderTopColor={schemeTokens.borderSubtle}
            open={isExpanded}
            padding={tokens.spacing["3"] ?? 12}
            renderContent={(): ReactNode =>
              props.renderExpandedRow !== undefined ? props.renderExpandedRow(row) : null
            }
            testId={props.testId !== undefined ? `${props.testId}-expanded-${rowId}` : undefined}
          />
        ) : null}
      </Box>
    );
  };

  const totalTableWidth = useMemo(() => {
    let sum = gripColumnWidth + selectColumnWidth + expandColumnWidth;
    for (const col of orderedColumns) {
      sum += controller.getColumnWidth(col.id);
    }
    return sum;
  }, [gripColumnWidth, selectColumnWidth, expandColumnWidth, orderedColumns, controller]);

  const { allVisibleSelected, someVisibleSelected } = useMemo(() => {
    let selectedCount = 0;
    for (const row of visibleRows) {
      if (selectedIdSet.has(getRowId(row))) {
        selectedCount += 1;
      }
    }
    const all = visibleRows.length > 0 && selectedCount === visibleRows.length;
    return { allVisibleSelected: all, someVisibleSelected: !all && selectedCount > 0 };
  }, [getRowId, selectedIdSet, visibleRows]);
  let selectAllChecked: boolean | "mixed" = false;
  if (allVisibleSelected) {
    selectAllChecked = true;
  } else if (someVisibleSelected) {
    selectAllChecked = "mixed";
  }

  let bodyRows: ReactElement;
  if (displayedRows.length === 0) {
    bodyRows = (
      <Box role="rowgroup" style={{ display: "flex", flexDirection: "column", width: "100%" }}>
        <Box
          role="row"
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            padding: tokens.spacing["6"] ?? 24,
            backgroundColor: "transparent",
          }}
          testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}
        >
          <Box role="gridcell">
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${tokens.typography.sm.lineHeight}px`,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {activeFilterText.trim().length > 0 ? "No matching rows" : "No rows available"}
            </TextPrimitive>
          </Box>
        </Box>
      </Box>
    );
  } else if (canVirtualize) {
    const slots: ReactElement[] = [];
    for (const slot of virtualWindow.items) {
      const row = displayedRows[slot.index];
      if (row === undefined) {
        continue;
      }
      const rowId = props.getRowId(row);
      slots.push(
        <Box
          key={rowId}
          style={{
            position: "absolute",
            top: slot.offsetTop,
            left: 0,
            right: 0,
            height: slot.size,
          }}
        >
          {renderRowCells(row, rowId)}
        </Box>,
      );
    }
    bodyRows = (
      <Box
        role="rowgroup"
        style={{ position: "relative", height: virtualWindow.totalHeight, width: "100%" }}
      >
        {slots}
      </Box>
    );
  } else {
    bodyRows = (
      <Box role="rowgroup" style={{ display: "flex", flexDirection: "column", width: "100%" }}>
        {displayedRows.map((row) => renderRowCells(row, props.getRowId(row)))}
      </Box>
    );
  }

  return (
    <SurfaceFrame
      emphasis="soft"
      id={props.id}
      padding={0}
      radius={tokens.radii.lg}
      ref={props.ref}
      style={containerStyle}
      testID={props.testId}
      tier="raised"
      tone="neutral"
    >
      {showToolbar ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["2"] ?? 8,
            padding: tokens.spacing["3"] ?? 12,
            borderWidth: 0,
            borderStyle: "solid",
            borderBottomWidth: 1,
            borderBottomColor: schemeTokens.borderSubtle,
          }}
        >
          {props.filterable === true ? (
            <Box
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["2"] ?? 8,
                flex: 1,
                minWidth: 0,
              }}
            >
              <Box
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["1.5"] ?? 6,
                  flex: 1,
                  maxWidth: 280,
                  height: tokens.controlHeights.sm,
                  paddingInline: tokens.spacing["2.5"] ?? 10,
                  borderRadius: tokens.radii.md,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: schemeTokens.borderStrong,
                  backgroundColor: schemeTokens.canvas,
                  // The input drops its own outline, so the field frame carries the ring.
                  boxShadow: filterFocused ? focusRingShadow : undefined,
                  boxSizing: "border-box",
                }}
              >
                <Icon color={schemeTokens.foregroundMuted} name="search" size={14} />
                <TextInputPrimitive
                  ariaLabel="Filter rows"
                  inputType="search"
                  onBlur={() => {
                    setFilterFocused(false);
                  }}
                  onChangeText={handleFilterChange}
                  onFocus={() => {
                    setFilterFocused(true);
                  }}
                  placeholder={props.filterPlaceholder ?? "Filter rows…"}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: "100%",
                    borderWidth: 0,
                    outline: "none",
                    backgroundColor: "transparent",
                    color: schemeTokens.foreground,
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    boxSizing: "border-box",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-filter` : undefined}
                  value={activeFilterText}
                />
                {activeFilterText.length > 0 ? (
                  <PressablePrimitive
                    ariaLabel="Clear filter"
                    onBlur={() => {
                      setFocusedControlKey((prev) => (prev === "filter-clear" ? null : prev));
                    }}
                    onFocus={() => {
                      focusControl("filter-clear");
                    }}
                    onHoverIn={() => {
                      setHoveredControlKey("filter-clear");
                    }}
                    onHoverOut={() => {
                      setHoveredControlKey((prev) => (prev === "filter-clear" ? null : prev));
                    }}
                    onPress={() => {
                      handleFilterChange("");
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 20,
                      height: 20,
                      padding: 0,
                      borderRadius: tokens.radii.full,
                      borderWidth: 0,
                      outlineStyle: "none",
                      backgroundColor:
                        hoveredControlKey === "filter-clear"
                          ? schemeTokens.ramps.neutral.step3
                          : "transparent",
                      boxShadow: focusedControlKey === "filter-clear" ? focusRingShadow : undefined,
                      color: schemeTokens.foregroundMuted,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-filter-clear` : undefined}
                    type="button"
                  >
                    <Icon name="x-lg" size={12} />
                  </PressablePrimitive>
                ) : null}
              </Box>
              <Box
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  paddingInline: tokens.spacing["2"] ?? 8,
                  paddingBlock: 2,
                  borderRadius: tokens.radii.full,
                  backgroundColor: schemeTokens.ramps.neutral.step3,
                }}
                testId={props.testId !== undefined ? `${props.testId}-match-count` : undefined}
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                    fontVariantNumeric: tabularNums,
                    color: schemeTokens.foregroundMuted,
                    whiteSpace: "nowrap",
                  }}
                >
                  {`${String(visibleRows.length)} of ${String(props.rows.length)} rows`}
                </TextPrimitive>
              </Box>
            </Box>
          ) : (
            <Box />
          )}

          {onExportCsv !== undefined ? (
            <PressablePrimitive
              ariaLabel="Export CSV"
              onBlur={() => {
                setFocusedControlKey((prev) => (prev === "export-csv" ? null : prev));
              }}
              onFocus={() => {
                focusControl("export-csv");
              }}
              onHoverIn={() => {
                setHoveredControlKey("export-csv");
              }}
              onHoverOut={() => {
                setHoveredControlKey((prev) => (prev === "export-csv" ? null : prev));
              }}
              onPress={handleExportCsv}
              style={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["1.5"] ?? 6,
                height: tokens.controlHeights.sm,
                paddingInline: tokens.spacing["3"] ?? 12,
                borderRadius: tokens.radii.md,
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderStrong,
                outlineStyle: "none",
                backgroundColor:
                  hoveredControlKey === "export-csv"
                    ? schemeTokens.ramps.neutral.step3
                    : schemeTokens.canvas,
                boxShadow: focusedControlKey === "export-csv" ? focusRingShadow : undefined,
                color: schemeTokens.foreground,
                transition: reducedMotion
                  ? undefined
                  : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
              }}
              testId={props.testId !== undefined ? `${props.testId}-export-csv` : undefined}
              type="button"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${tokens.typography.xs.lineHeight}px`,
                  fontWeight: resolveFontWeight(config.typography.weights.medium),
                  color: schemeTokens.foreground,
                }}
              >
                Export CSV
              </TextPrimitive>
            </PressablePrimitive>
          ) : null}
        </Box>
      ) : null}

      <Box
        ariaLabel={props.ariaLabel}
        role="grid"
        style={{ display: "flex", flexDirection: "column", width: "100%" }}
        testId={props.testId !== undefined ? `${props.testId}-grid` : undefined}
      >
        <ScrollViewPrimitive
          onScroll={(metrics) => {
            // Only re-render when the virtual window or a pinned-edge shadow can change.
            // Snapping to whole rows keeps per-pixel scrolling off the render path (the
            // overscan covers the partial row), and `offsetX` is negative in RTL.
            if (canVirtualize) {
              setScrollTop(Math.floor(metrics.offsetY / rowHeight) * rowHeight);
            }
            const scrolledInline = Math.abs(metrics.offsetX);
            const maxScrollInline = Math.max(0, metrics.contentWidth - metrics.viewportWidth);
            setShowLeftShadow(scrolledInline > 0);
            setShowRightShadow(maxScrollInline > 0 && scrolledInline < maxScrollInline - 1);
          }}
          style={{ maxHeight: viewportHeight, width: "100%", overflowY: "auto", overflowX: "auto" }}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "column",
              minWidth: totalTableWidth,
              width: "100%",
            }}
          >
            <Box
              role="row"
              style={{
                position: "sticky",
                top: 0,
                zIndex: 4,
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: schemeTokens.ramps.neutral.step2,
                borderWidth: 0,
                borderStyle: "solid",
                borderBottomWidth: 1,
                borderBottomColor: schemeTokens.borderSubtle,
              }}
            >
              {props.reorderableRows === true ? (
                <Box
                  role="columnheader"
                  style={{
                    width: GRIP_COLUMN_WIDTH,
                    minWidth: GRIP_COLUMN_WIDTH,
                    ...(hasLeftPinned
                      ? {
                          position: "sticky",
                          insetInlineStart: 0,
                          zIndex: 3,
                          backgroundColor: schemeTokens.ramps.neutral.step2,
                        }
                      : {}),
                  }}
                />
              ) : null}
              {props.selectable === true ? (
                <Box
                  role="columnheader"
                  style={{
                    width: SELECT_COLUMN_WIDTH,
                    minWidth: SELECT_COLUMN_WIDTH,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    ...(hasLeftPinned
                      ? {
                          position: "sticky",
                          insetInlineStart: gripColumnWidth,
                          zIndex: 3,
                          backgroundColor: schemeTokens.ramps.neutral.step2,
                        }
                      : {}),
                  }}
                >
                  <PressablePrimitive
                    ariaChecked={selectAllChecked}
                    ariaLabel="Select all rows"
                    onPress={handleToggleSelectAll}
                    role="checkbox"
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: tokens.radii.sm,
                      borderWidth: 1,
                      borderStyle: "solid",
                      borderColor:
                        allVisibleSelected || someVisibleSelected
                          ? schemeTokens.ramps.brand.step9
                          : schemeTokens.borderStrong,
                      backgroundColor:
                        allVisibleSelected || someVisibleSelected
                          ? schemeTokens.ramps.brand.step9
                          : "transparent",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: 0,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-select-all` : undefined}
                    type="button"
                  >
                    {allVisibleSelected ? (
                      <Icon color={schemeTokens.ramps.brand.onSolid} name="check-lg" size={12} />
                    ) : null}
                    {someVisibleSelected ? (
                      <Icon color={schemeTokens.ramps.brand.onSolid} name="dash-lg" size={12} />
                    ) : null}
                  </PressablePrimitive>
                </Box>
              ) : null}
              {props.renderExpandedRow !== undefined ? (
                <Box
                  role="columnheader"
                  style={{
                    width: EXPAND_COLUMN_WIDTH,
                    minWidth: EXPAND_COLUMN_WIDTH,
                    ...(hasLeftPinned
                      ? {
                          position: "sticky",
                          insetInlineStart: gripColumnWidth + selectColumnWidth,
                          zIndex: 3,
                          backgroundColor: schemeTokens.ramps.neutral.step2,
                        }
                      : {}),
                  }}
                />
              ) : null}

              {orderedColumns.map((col, colIndex) => {
                const sortIndex = sortDescriptors.findIndex((d) => d.columnId === col.id);
                const sortDesc = sortIndex !== -1 ? sortDescriptors[sortIndex] : undefined;
                const isSortable = col.sortable !== false;
                const width = controller.getColumnWidth(col.id);
                const defaultColWidth = col.widthPx ?? 160;
                const pinnedStyle = getPinnedStyle(col, true);
                const isFlexible = col.id === flexibleColumnId;
                const isColDragging = draggingColumnId === col.id;
                const isColDropTarget =
                  columnDropTargetId === col.id && draggingColumnId !== null && !isColDragging;
                const colAlign = col.align ?? "start";
                let justifyContent: "flex-start" | "center" | "flex-end" = "flex-start";
                if (colAlign === "center") {
                  justifyContent = "center";
                } else if (colAlign === "end") {
                  justifyContent = "flex-end";
                }
                let ariaSortValue: "ascending" | "descending" | "none" | undefined;
                if (isSortable) {
                  if (sortDesc === undefined) {
                    ariaSortValue = "none";
                  } else {
                    ariaSortValue = sortDesc.direction === "asc" ? "ascending" : "descending";
                  }
                }

                return (
                  <Box
                    ariaSort={ariaSortValue}
                    key={col.id}
                    onKeyDown={(event) => {
                      shiftKeyRef.current = event.shiftKey;
                      if (props.reorderableColumns === true && event.altKey) {
                        const currentKeys = orderedColumns.map((c) => c.id);
                        let delta = 0;
                        if (event.key === "ArrowLeft") {
                          delta = isRtl ? 1 : -1;
                        } else if (event.key === "ArrowRight") {
                          delta = isRtl ? -1 : 1;
                        }
                        const targetIndex = colIndex + delta;
                        if (delta !== 0 && targetIndex >= 0 && targetIndex < currentKeys.length) {
                          const targetKey = currentKeys[targetIndex];
                          if (targetKey !== undefined) {
                            event.preventDefault();
                            pendingFocusRef.current = { kind: "column", id: col.id };
                            handleCommitColumnOrder(
                              reorderStringIds(currentKeys, col.id, targetKey),
                              col.id,
                            );
                          }
                        }
                      }
                    }}
                    onLostPointerCapture={() => {
                      columnDragRef.current = null;
                      columnDropTargetRef.current = null;
                      setDraggingColumnId(null);
                      setColumnDropTargetId(null);
                    }}
                    onPointerCancel={(event) => {
                      const drag = columnDragRef.current;
                      safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
                      columnDragRef.current = null;
                      columnDropTargetRef.current = null;
                      setDraggingColumnId(null);
                      setColumnDropTargetId(null);
                    }}
                    onPointerDown={
                      canReorderColumns
                        ? (event) => {
                            if (event.button !== 0) {
                              return;
                            }
                            // Capture only once the drag activates: capturing on press
                            // would swallow the click of the nested sort button.
                            columnDragRef.current = {
                              columnId: col.id,
                              startX: event.clientX,
                              startY: event.clientY,
                              pointerId: event.pointerId,
                              active: false,
                            };
                          }
                        : undefined
                    }
                    onPointerMove={
                      canReorderColumns
                        ? (event) => {
                            const drag = columnDragRef.current;
                            if (drag === null || drag.columnId !== col.id) {
                              return;
                            }
                            if (!drag.active && hasNoButtonsPressed(event)) {
                              // Released somewhere that never delivered pointerup here.
                              columnDragRef.current = null;
                              return;
                            }
                            if (
                              !drag.active &&
                              Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <
                                activationDistancePx
                            ) {
                              return;
                            }
                            if (!drag.active) {
                              drag.active = true;
                              safeSetPointerCapture(event.currentTarget, drag.pointerId);
                              setDraggingColumnId(col.id);
                              tactile.trigger("dragStart");
                            }
                            let nextTarget: string | null = null;
                            for (const [candidateId, headerEl] of headerRefs.current.entries()) {
                              if (candidateId === col.id) {
                                continue;
                              }
                              const rect = readElementBounds(headerEl);
                              if (
                                rect !== null &&
                                event.clientX >= rect.left &&
                                event.clientX <= rect.right
                              ) {
                                nextTarget = candidateId;
                                break;
                              }
                            }
                            if (nextTarget !== columnDropTargetRef.current) {
                              columnDropTargetRef.current = nextTarget;
                              setColumnDropTargetId(nextTarget);
                              if (nextTarget !== null) {
                                tactile.trigger("dragMove");
                              }
                            }
                          }
                        : undefined
                    }
                    onPointerUp={
                      canReorderColumns
                        ? (event) => {
                            const drag = columnDragRef.current;
                            const targetId = columnDropTargetRef.current;
                            safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
                            columnDragRef.current = null;
                            columnDropTargetRef.current = null;
                            setDraggingColumnId(null);
                            setColumnDropTargetId(null);
                            if (drag?.active === true && targetId !== null && targetId !== col.id) {
                              const currentKeys = orderedColumns.map((c) => c.id);
                              handleCommitColumnOrder(
                                reorderStringIds(currentKeys, col.id, targetId),
                                col.id,
                              );
                            }
                          }
                        : undefined
                    }
                    ref={(el) => {
                      if (el === null) {
                        headerRefs.current.delete(col.id);
                      } else {
                        headerRefs.current.set(col.id, el);
                      }
                    }}
                    role="columnheader"
                    style={{
                      position: "relative",
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent,
                      width,
                      minWidth: isFlexible ? width : (col.minWidthPx ?? 64),
                      flexGrow: isFlexible ? 1 : 0,
                      flexShrink: 0,
                      paddingInline: tokens.spacing["3"] ?? 12,
                      paddingBlock: tokens.spacing["2.5"] ?? 10,
                      boxSizing: "border-box",
                      opacity: isColDragging ? 0.65 : 1,
                      ...(isColDropTarget && !columnDropsAfterTarget
                        ? {
                            borderInlineStartWidth: 2,
                            borderInlineStartStyle: "solid",
                            borderInlineStartColor: schemeTokens.ramps.brand.step9,
                          }
                        : {}),
                      ...(isColDropTarget && columnDropsAfterTarget
                        ? {
                            borderInlineEndWidth: 2,
                            borderInlineEndStyle: "solid",
                            borderInlineEndColor: schemeTokens.ramps.brand.step9,
                          }
                        : {}),
                      ...pinnedStyle,
                    }}
                    tabIndex={props.reorderableColumns === true ? 0 : undefined}
                    testId={
                      props.testId !== undefined ? `${props.testId}-header-${col.id}` : undefined
                    }
                  >
                    {isSortable ? (
                      <PressablePrimitive
                        ariaLabel={`Sort by ${col.header}`}
                        onBlur={() => {
                          setFocusedControlKey((prev) => (prev === `sort-${col.id}` ? null : prev));
                        }}
                        onFocus={() => {
                          focusControl(`sort-${col.id}`);
                        }}
                        onHoverIn={() => {
                          setHoveredControlKey(`sort-${col.id}`);
                        }}
                        onHoverOut={() => {
                          setHoveredControlKey((prev) => (prev === `sort-${col.id}` ? null : prev));
                        }}
                        onPress={() => {
                          const multi = shiftKeyRef.current;
                          shiftKeyRef.current = false;
                          handleToggleSort(col.id, multi);
                        }}
                        style={{
                          display: "inline-flex",
                          flexDirection: "row",
                          alignItems: "center",
                          gap: tokens.spacing["1"] ?? 4,
                          borderRadius: tokens.radii.xs,
                          borderWidth: 0,
                          outlineStyle: "none",
                          backgroundColor:
                            hoveredControlKey === `sort-${col.id}`
                              ? schemeTokens.ramps.neutral.step3
                              : "transparent",
                          boxShadow:
                            focusedControlKey === `sort-${col.id}` ? focusRingShadow : undefined,
                          paddingInline: 4,
                          paddingBlock: 2,
                          marginInline: -4,
                          color: schemeTokens.foregroundMuted,
                          transition: reducedMotion
                            ? undefined
                            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                        }}
                        testId={
                          props.testId !== undefined ? `${props.testId}-sort-${col.id}` : undefined
                        }
                        type="button"
                      >
                        <TextPrimitive
                          as="span"
                          style={{
                            fontFamily:
                              config.typography.fontFamily[config.typography.roles.ui].join(", "),
                            fontSize: tokens.typography.xs.fontSize,
                            lineHeight: `${tokens.typography.xs.lineHeight}px`,
                            fontWeight: resolveFontWeight(config.typography.weights.semibold),
                            color:
                              sortDesc !== undefined
                                ? schemeTokens.foreground
                                : schemeTokens.foregroundMuted,
                          }}
                        >
                          {col.header}
                        </TextPrimitive>
                        {sortDesc !== undefined ? (
                          <Box
                            ariaHidden
                            as="span"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              transform:
                                sortDesc.direction === "desc" ? "rotate(180deg)" : "rotate(0deg)",
                              transition: reducedMotion
                                ? undefined
                                : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                            }}
                          >
                            <Icon
                              color={schemeTokens.ramps.brand.step9}
                              name="chevron-up"
                              size={12}
                            />
                          </Box>
                        ) : (
                          <Box
                            ariaHidden
                            as="span"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              opacity: hoveredControlKey === `sort-${col.id}` ? 0.7 : 0.35,
                            }}
                          >
                            <Icon
                              color={schemeTokens.foregroundMuted}
                              name="chevron-expand"
                              size={12}
                            />
                          </Box>
                        )}
                      </PressablePrimitive>
                    ) : (
                      <TextPrimitive
                        as="span"
                        style={{
                          fontFamily:
                            config.typography.fontFamily[config.typography.roles.ui].join(", "),
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${tokens.typography.xs.lineHeight}px`,
                          fontWeight: resolveFontWeight(config.typography.weights.semibold),
                          color: schemeTokens.foregroundMuted,
                        }}
                      >
                        {col.header}
                      </TextPrimitive>
                    )}

                    {resizingConfig.enabled ? (
                      <Box
                        ariaHidden
                        onClick={(event) => {
                          event.stopPropagation();
                          if (!resizingConfig.doubleClickReset) {
                            return;
                          }
                          const now = Date.now();
                          const prev = lastResizeClickRef.current;
                          if (
                            prev !== null &&
                            prev.columnId === col.id &&
                            now - prev.time <= doubleClickResetMs
                          ) {
                            lastResizeClickRef.current = null;
                            tactile.trigger("snap");
                            handleColumnResize(col.id, defaultColWidth);
                          } else {
                            lastResizeClickRef.current = { columnId: col.id, time: now };
                          }
                        }}
                        onLostPointerCapture={() => {
                          resizeDragRef.current = null;
                          setResizingColumnId(null);
                        }}
                        onPointerCancel={(event) => {
                          const drag = resizeDragRef.current;
                          try {
                            safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
                          } finally {
                            resizeDragRef.current = null;
                            setResizingColumnId(null);
                          }
                        }}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          safeSetPointerCapture(event.currentTarget, event.pointerId);
                          resizeDragRef.current = {
                            columnId: col.id,
                            startX: event.clientX,
                            startWidth: width,
                            pointerId: event.pointerId,
                            lastSnapTarget: null,
                          };
                          setResizingColumnId(col.id);
                          tactile.trigger("dragStart");
                        }}
                        onPointerMove={(event) => {
                          const drag = resizeDragRef.current;
                          if (drag === null || drag.columnId !== col.id) {
                            return;
                          }
                          const delta = (event.clientX - drag.startX) * dirSign;
                          const rawNext = drag.startWidth + delta;
                          const snapped = snapToGrid({
                            value: rawNext,
                            snapToGridPx:
                              resizingConfig.snapToGridPx > 0
                                ? resizingConfig.snapToGridPx
                                : undefined,
                          });
                          if (
                            snapped.snapped &&
                            snapped.snapTarget !== null &&
                            snapped.snapTarget !== drag.lastSnapTarget
                          ) {
                            drag.lastSnapTarget = snapped.snapTarget;
                            tactile.trigger("snap");
                          } else if (!snapped.snapped) {
                            drag.lastSnapTarget = null;
                          }
                          handleColumnResize(col.id, snapped.value);
                        }}
                        onPointerUp={(event) => {
                          const drag = resizeDragRef.current;
                          try {
                            safeReleasePointerCapture(event.currentTarget, drag?.pointerId);
                          } finally {
                            resizeDragRef.current = null;
                            setResizingColumnId(null);
                          }
                        }}
                        style={{
                          position: "absolute",
                          top: 0,
                          insetInlineEnd: 0,
                          bottom: 0,
                          width: Math.max(6, resizingConfig.handleHitWidthPx),
                          cursor: "ew-resize",
                          touchAction: "none",
                          display: "flex",
                          justifyContent: "flex-end",
                        }}
                        testId={
                          props.testId !== undefined
                            ? `${props.testId}-resize-${col.id}`
                            : undefined
                        }
                      >
                        <Box
                          style={{
                            width: 2,
                            height: "100%",
                            backgroundColor:
                              resizingColumnId === col.id
                                ? schemeTokens.ramps.brand.step9
                                : "transparent",
                            transition: reducedMotion
                              ? undefined
                              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                          }}
                        />
                        {resizingColumnId === col.id && resizingConfig.showDimensionHud ? (
                          <SurfaceFrame
                            emphasis="solid"
                            radius={tokens.radii.sm}
                            style={{
                              position: "absolute",
                              top: -24,
                              insetInlineEnd: 0,
                              zIndex: config.layout.zIndex.tooltip,
                              paddingInline: 6,
                              paddingBlock: 2,
                              pointerEvents: "none",
                              whiteSpace: "nowrap",
                            }}
                            testID={
                              props.testId !== undefined
                                ? `${props.testId}-resize-hud-${col.id}`
                                : undefined
                            }
                            tier="floating"
                            tone="neutral"
                          >
                            <TextPrimitive
                              as="span"
                              style={{
                                fontFamily:
                                  config.typography.fontFamily[config.typography.roles.ui].join(
                                    ", ",
                                  ),
                                fontSize: tokens.typography.xs.fontSize,
                                lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                                fontVariantNumeric: tabularNums,
                                color: schemeTokens.ramps.neutral.onSolid,
                              }}
                            >
                              {`${String(Math.round(width))}px`}
                            </TextPrimitive>
                          </SurfaceFrame>
                        ) : null}
                      </Box>
                    ) : null}
                  </Box>
                );
              })}
            </Box>

            {bodyRows}
          </Box>
        </ScrollViewPrimitive>
      </Box>

      {isPaginated ? (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: tokens.spacing["2"] ?? 8,
            paddingInline: tokens.spacing["3"] ?? 12,
            paddingBlock: tokens.spacing["2.5"] ?? 10,
            borderWidth: 0,
            borderStyle: "solid",
            borderTopWidth: 1,
            borderTopColor: schemeTokens.borderSubtle,
            backgroundColor: schemeTokens.ramps.neutral.step2,
          }}
          testId={props.testId !== undefined ? `${props.testId}-footer` : undefined}
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              fontVariantNumeric: tabularNums,
              color: schemeTokens.foregroundMuted,
            }}
            testId={props.testId !== undefined ? `${props.testId}-range-summary` : undefined}
          >
            {visibleRows.length === 0
              ? "Showing 0 of 0"
              : `Showing ${String(pageStartIndex + 1)}–${String(Math.min(pageStartIndex + pageSize, visibleRows.length))} of ${String(visibleRows.length)}`}
          </TextPrimitive>
          <Pagination
            compact
            onPageChange={handlePageChange}
            page={currentPage}
            testId={props.testId !== undefined ? `${props.testId}-pagination` : undefined}
            totalPages={totalPages}
          />
        </Box>
      ) : null}

      {props.reorderableRows === true || props.reorderableColumns === true ? (
        <Box
          ariaLive="polite"
          role="status"
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            overflow: "hidden",
            opacity: 0,
            pointerEvents: "none",
          }}
          testId={props.testId !== undefined ? `${props.testId}-live` : undefined}
        >
          <TextPrimitive as="span">{announcement}</TextPrimitive>
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
