import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  DevDiagnosticsController,
  isComposingKeyEvent,
  useMvcController,
  ViewportWindowController,
} from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import {
  Box,
  Icon,
  PressablePrimitive,
  ScrollViewPrimitive,
  TextInputPrimitive,
  TextPrimitive,
  useClipboard,
} from "@voloux/ui/primitives";
import {
  SurfaceFrame,
  useColorScheme,
  useVolouxConfig,
  useVolouxContext,
  useVolouxTokens,
} from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  ButtonRadiusResolver,
  DomInteractionController,
  InputSurfaceStyleResolver,
  TextSlot,
} from "../../../shared/index.js";
import { Pagination } from "../../pagination/index.js";
import { EXPAND_COLUMN_WIDTH } from "../constants/expand_column_width.js";
import { GRIP_COLUMN_WIDTH } from "../constants/grip_column_width.js";
import { SELECT_COLUMN_WIDTH } from "../constants/select_column_width.js";
import { DataTableController } from "../controllers/data_table_controller.js";
import { DataTableStyleResolver } from "../styles/data_table_style_resolver.js";
import { flattenTreeGridRows } from "../utils/flatten_tree_grid_rows.js";
import { formatCellValue } from "../utils/format_cell_value.js";
import { DataTableExpandedRow } from "./DataTableExpandedRow.js";

import type { ReactElement, ReactNode } from "react";

import type { DataTableProps } from "../types/data_table_props.js";
import type { DataTableViewState } from "../types/data_table_view_state.js";

export function DataTable<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
>(props: DataTableProps<T>): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { direction } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const clipboard = useClipboard();
  const lastCopiedTsvRef = useRef("");
  const schemeTokens = tokens[scheme];
  const tactile = useTactileFeedback();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const animateLayout = config.motion.layoutTransitions && !reducedMotion;
  const isRtl = direction === "rtl";
  const dirSign: -1 | 1 = isRtl ? -1 : 1;
  const resizingConfig = config.interaction.resizing;
  const dndConfig = config.interaction.dragAndDrop;
  const canReorderColumns = props.reorderableColumns === true && dndConfig.enabled;
  const canReorderRows = props.reorderableRows === true && dndConfig.enabled;
  const activationDistancePx = Math.max(0, dndConfig.activationDistancePx);

  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = DataTableStyleResolver.resolveFocusRingShadow(config, schemeTokens);
  const weights = DataTableStyleResolver.resolveFontWeights(config);
  const tabularNums = config.typography.tabularNumerals ? "tabular-nums" : undefined;
  const doubleClickResetMs = config.interaction.gestures.doubleTapWindowMs;
  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const headerRefs = useRef<Map<string, unknown>>(new Map());
  const rowRefs = useRef<Map<string, unknown>>(new Map());
  const rowGripRefs = useRef<Map<string, unknown>>(new Map());
  const cellRefs = useRef<Map<string, unknown>>(new Map());
  const gridContainerRef = useRef<unknown>(null);
  const focusedRowIdRef = useRef<string | null>(null);
  const prevDisplayedIdsRef = useRef<readonly string[]>([]);
  const prevRenderCellMapRef = useRef<Map<string, unknown>>(new Map());
  const renderCellChangeCountRef = useRef(0);

  const [hoveredCell, setHoveredCell] = useState<{
    readonly rowId: string;
    readonly columnId: string;
  } | null>(null);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [activeCell, setActiveCell] = useState<{
    readonly rowIdx: number;
    readonly colIdx: number;
  } | null>(null);
  const [cellRangeAnchor, setCellRangeAnchor] = useState<{
    readonly rowIdx: number;
    readonly colIdx: number;
  } | null>(null);
  const [editingCell, setEditingCell] = useState<{
    readonly rowId: string;
    readonly columnId: string;
    readonly rowIdx: number;
    readonly colIdx: number;
    readonly draft: string;
  } | null>(null);
  const [treeExpandedIds, setTreeExpandedIds] = useState<readonly string[]>([]);

  const columnDescriptors = useMemo(
    () =>
      props.columns.map((col) => ({
        id: col.id,
        header: col.header,
        sortable: col.sortable,
        pinned: col.pinned,
        align: col.align,
        widthPx: col.widthPx,
        minWidthPx: col.minWidthPx,
      })),
    [props.columns],
  );

  const modelOptions = {
    columns: columnDescriptors,
    rows: props.rows,
    getRowId: props.getRowId,
    filterValue: props.filterValue,
    paginated: props.paginated,
    pageSize: props.pageSize,
    page: props.page,
    defaultPage: props.defaultPage,
    rowHeight: props.rowHeight,
    viewportHeight: props.viewportHeight,
    reorderableRows: props.reorderableRows,
    selectable: props.selectable,
    selectedRowIds: props.selectedRowIds,
    defaultSelectedRowIds: props.defaultSelectedRowIds,
    hasExpandedRow: props.renderExpandedRow !== undefined,
  };

  const [state, controller] = useMvcController<DataTableViewState<T>, DataTableController<T>>(
    () => new DataTableController<T>(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );

  const orderedColumns = useMemo(
    () => controller.resolveOrderedColumns(props.columns, state.orderedColumnIds),
    [controller, props.columns, state.orderedColumnIds],
  );

  // Keyboard reordering re-inserts the moved row / header, which drops DOM focus; hand it
  // back so repeated Alt+Arrow presses keep moving the same item.
  useEffect(() => {
    controller.flushPendingFocus(rowGripRefs.current, headerRefs.current);
  });

  useEffect(() => {
    if (
      (state.draggingColumnId === null && state.draggingRowId === null) ||
      typeof globalThis.addEventListener !== "function"
    ) {
      return undefined;
    }
    const handleGlobalKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        controller.cancelActiveDrags(tactile.trigger);
      }
    };
    globalThis.addEventListener("keydown", handleGlobalKeyDown);
    return (): void => {
      globalThis.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [controller, state.draggingColumnId, state.draggingRowId, tactile]);

  const {
    onSelectionChange,
    onExportCsv,
    onFilterChange,
    onPageChange,
    onColumnOrderChange,
    onColumnWidthsChange,
    onRowOrderChange,
  } = props;

  const selectedIdSet = useMemo(() => new Set(state.selectedRowIds), [state.selectedRowIds]);
  const treeExpandedSet = useMemo(() => new Set(treeExpandedIds), [treeExpandedIds]);
  const isTreeGrid = props.getSubRows !== undefined;
  const isGridNav = props.gridNavigation === true;
  const rowHeight = props.rowHeight ?? 44;
  const viewportHeight = props.viewportHeight ?? 360;
  const canVirtualize = props.renderExpandedRow === undefined && !isTreeGrid;
  const gripColumnWidth = props.reorderableRows === true ? GRIP_COLUMN_WIDTH : 0;
  const selectColumnWidth = props.selectable === true ? SELECT_COLUMN_WIDTH : 0;
  const hasLeftPinned = state.pinLayout.lastLeftPinnedId !== undefined;
  const containerStyle = useMemo(
    () => DataTableStyleResolver.resolveContainerStyle(props.style),
    [props.style],
  );
  const showToolbar = props.filterable === true || onExportCsv !== undefined;

  const flattenedRows = useMemo(
    () =>
      flattenTreeGridRows({
        rows: state.displayedRows,
        getRowId: props.getRowId,
        getSubRows: props.getSubRows,
        expandedIds: treeExpandedSet,
      }),
    [props.getRowId, props.getSubRows, state.displayedRows, treeExpandedSet],
  );

  // Column virtualization when explicitly requested or when unpinned columns exceed 20.
  const leftPinnedCols = useMemo(
    () => orderedColumns.filter((col) => col.pinned === "left"),
    [orderedColumns],
  );
  const rightPinnedCols = useMemo(
    () => orderedColumns.filter((col) => col.pinned === "right"),
    [orderedColumns],
  );
  const unpinnedCols = useMemo(
    () => orderedColumns.filter((col) => col.pinned === undefined),
    [orderedColumns],
  );
  const shouldVirtualizeColumns = props.virtualizeColumns === true || unpinnedCols.length > 20;
  const columnVirtualInfo = useMemo(() => {
    if (!shouldVirtualizeColumns || unpinnedCols.length === 0) {
      return { columns: orderedColumns, leadingSpacerPx: 0, trailingSpacerPx: 0 };
    }
    const avgColWidth = Math.max(
      80,
      Math.round(
        unpinnedCols.reduce((sum, col) => sum + (col.widthPx ?? 160), 0) / unpinnedCols.length,
      ),
    );
    const colWindow = ViewportWindowController.createVirtualWindow({
      totalCount: unpinnedCols.length,
      itemHeight: avgColWidth,
      viewportHeight: props.viewportWidth ?? 800,
      scrollTop: scrollLeft,
      overscan: 3,
    });
    const visibleUnpinned: Array<DataTableProps<T>["columns"][number]> = [];
    for (const item of colWindow.items) {
      const col = unpinnedCols[item.index];
      if (col !== undefined) {
        visibleUnpinned.push(col);
      }
    }
    const trailingPx = Math.max(0, colWindow.totalHeight - (colWindow.endIndex + 1) * avgColWidth);
    return {
      columns: [...leftPinnedCols, ...visibleUnpinned, ...rightPinnedCols],
      leadingSpacerPx: colWindow.offsetTop,
      trailingSpacerPx: trailingPx,
    };
  }, [
    leftPinnedCols,
    orderedColumns,
    props.viewportWidth,
    rightPinnedCols,
    scrollLeft,
    shouldVirtualizeColumns,
    unpinnedCols,
  ]);

  // Dev-only unstable virtual renderer diagnostic.
  useEffect(() => {
    if (!canVirtualize || state.displayedRows.length <= 50) {
      return;
    }
    let changed = false;
    for (const col of props.columns) {
      if (col.renderCell !== undefined) {
        const prev = prevRenderCellMapRef.current.get(col.id);
        if (prev !== undefined && prev !== col.renderCell) {
          changed = true;
        }
        prevRenderCellMapRef.current.set(col.id, col.renderCell);
      }
    }
    if (changed) {
      renderCellChangeCountRef.current += 1;
      if (renderCellChangeCountRef.current >= 2) {
        DevDiagnosticsController.warnUnstableVirtualRenderer("DataTable", "columns[].renderCell");
      }
    }
  });

  // Preserve keyboard focus deterministically if a focused row unmounts asynchronously.
  useEffect(() => {
    const nextIds = flattenedRows.map((entry) => entry.rowId);
    const prevIds = prevDisplayedIdsRef.current;
    const focusedRowId = focusedRowIdRef.current;
    if (
      focusedRowId !== null &&
      prevIds.includes(focusedRowId) &&
      !nextIds.includes(focusedRowId)
    ) {
      const prevIdx = prevIds.indexOf(focusedRowId);
      const fallbackIdx = Math.min(prevIdx, nextIds.length - 1);
      const fallbackId = fallbackIdx >= 0 ? nextIds[fallbackIdx] : undefined;
      if (fallbackId !== undefined) {
        focusedRowIdRef.current = fallbackId;
        const targetNode =
          rowRefs.current.get(fallbackId) ??
          rowGripRefs.current.get(fallbackId) ??
          gridContainerRef.current;
        DomInteractionController.focusDomElement(targetNode);
      } else {
        focusedRowIdRef.current = null;
        DomInteractionController.focusDomElement(gridContainerRef.current);
      }
    }
    prevDisplayedIdsRef.current = nextIds;
  }, [flattenedRows]);

  const toggleTreeRow = useCallback((rowId: string): void => {
    setTreeExpandedIds((prev) =>
      prev.includes(rowId) ? prev.filter((id) => id !== rowId) : [...prev, rowId],
    );
  }, []);

  const focusGridCell = useCallback(
    (rowIdx: number, colIdx: number, extendRange: boolean): void => {
      const clampedRow = Math.max(0, Math.min(flattenedRows.length - 1, rowIdx));
      const clampedCol = Math.max(0, Math.min(orderedColumns.length - 1, colIdx));
      const targetRow = flattenedRows[clampedRow];
      const targetCol = orderedColumns[clampedCol];
      if (targetRow === undefined || targetCol === undefined) {
        return;
      }
      setActiveCell({ rowIdx: clampedRow, colIdx: clampedCol });
      if (!extendRange) {
        setCellRangeAnchor({ rowIdx: clampedRow, colIdx: clampedCol });
      }
      focusedRowIdRef.current = targetRow.rowId;
      DomInteractionController.focusDomElement(
        cellRefs.current.get(`${targetRow.rowId}:${targetCol.id}`),
      );
    },
    [flattenedRows, orderedColumns],
  );

  const commitCellEdit = useCallback(
    (advanceDelta?: -1 | 1): void => {
      if (editingCell === null) {
        return;
      }
      const { rowId, columnId, rowIdx, colIdx, draft } = editingCell;
      setEditingCell(null);
      props.onCellCommit?.(rowId, columnId, draft);
      if (advanceDelta !== undefined) {
        focusGridCell(rowIdx, colIdx + advanceDelta, false);
      } else {
        DomInteractionController.focusDomElement(cellRefs.current.get(`${rowId}:${columnId}`));
      }
    },
    [editingCell, focusGridCell, props],
  );

  const buildSelectedTsv = useCallback((): string => {
    if (activeCell === null) {
      return "";
    }
    const anchor = cellRangeAnchor ?? activeCell;
    const rStart = Math.min(anchor.rowIdx, activeCell.rowIdx);
    const rEnd = Math.max(anchor.rowIdx, activeCell.rowIdx);
    const cStart = Math.min(anchor.colIdx, activeCell.colIdx);
    const cEnd = Math.max(anchor.colIdx, activeCell.colIdx);
    const lines: string[] = [];
    for (let r = rStart; r <= rEnd; r += 1) {
      const entry = flattenedRows[r];
      if (entry === undefined) {
        continue;
      }
      const cells: string[] = [];
      for (let c = cStart; c <= cEnd; c += 1) {
        const col = orderedColumns[c];
        if (col !== undefined) {
          cells.push(formatCellValue(entry.row[col.id]));
        }
      }
      lines.push(cells.join("\t"));
    }
    return lines.join("\n");
  }, [activeCell, cellRangeAnchor, flattenedRows, orderedColumns]);

  const applyTsvPaste = useCallback(
    (rawTsv: string): void => {
      if (activeCell === null || rawTsv.length === 0) {
        return;
      }
      const lines = rawTsv.replaceAll("\r\n", "\n").split("\n");
      const edits: Array<{
        readonly rowId: string;
        readonly columnId: string;
        readonly value: string;
      }> = [];
      for (let rOffset = 0; rOffset < lines.length; rOffset += 1) {
        const line = lines[rOffset];
        if (line === undefined || (rOffset === lines.length - 1 && line.length === 0)) {
          continue;
        }
        const entry = flattenedRows[activeCell.rowIdx + rOffset];
        if (entry === undefined) {
          break;
        }
        const vals = line.split("\t");
        for (let cOffset = 0; cOffset < vals.length; cOffset += 1) {
          const col = orderedColumns[activeCell.colIdx + cOffset];
          const val = vals[cOffset];
          if (col !== undefined && val !== undefined && col.editable !== false) {
            edits.push({ rowId: entry.rowId, columnId: col.id, value: val });
          }
        }
      }
      if (edits.length > 0) {
        if (props.onPasteCells !== undefined) {
          props.onPasteCells(edits);
        } else if (props.onCellCommit !== undefined) {
          for (const edit of edits) {
            props.onCellCommit(edit.rowId, edit.columnId, edit.value);
          }
        }
      }
    },
    [activeCell, flattenedRows, orderedColumns, props],
  );

  const renderRowCells = (
    row: T,
    rowId: string,
    rowMeta?: {
      readonly rowIdx: number;
      readonly level: number;
      readonly hasSubRows: boolean;
      readonly isTreeExpanded: boolean;
      readonly parentId: string | null;
    },
  ): ReactElement => {
    const isSelected = selectedIdSet.has(rowId);
    const isExpanded = state.expandedIds.includes(rowId);
    const isRowHovered = state.hoveredRowId === rowId;
    const isRowDragging = state.draggingRowId === rowId;
    const isRowDropTarget =
      state.rowDropTargetId === rowId && state.draggingRowId !== null && !isRowDragging;
    let rowBgColor = "transparent";
    if (isSelected) {
      rowBgColor = schemeTokens.ramps.brand.step2;
    } else if (isRowHovered) {
      rowBgColor = schemeTokens.ramps.neutral.step2;
    }
    const pinnedRowBgColor =
      rowBgColor === "transparent" ? schemeTokens.ramps.neutral.step1 : rowBgColor;

    const rowIdx = rowMeta?.rowIdx ?? 0;
    const treeLevel = rowMeta?.level ?? 1;
    const hasSubRows = rowMeta?.hasSubRows === true;
    const isTreeExpanded = rowMeta?.isTreeExpanded === true;

    return (
      <Box
        ariaExpanded={isTreeGrid && hasSubRows ? isTreeExpanded : undefined}
        ariaLevel={isTreeGrid ? treeLevel : undefined}
        ariaSelected={props.selectable === true ? isSelected : undefined}
        dataAttributes={{ "data-row-hover": isRowHovered ? "true" : undefined }}
        key={rowId}
        onFocus={() => {
          focusedRowIdRef.current = rowId;
        }}
        onKeyDown={
          isTreeGrid
            ? (event) => {
                const expandKey = isRtl ? "ArrowLeft" : "ArrowRight";
                const collapseKey = isRtl ? "ArrowRight" : "ArrowLeft";
                if (event.key === expandKey && hasSubRows) {
                  event.preventDefault();
                  if (!isTreeExpanded) {
                    toggleTreeRow(rowId);
                  } else {
                    const nextRow = flattenedRows[rowIdx + 1];
                    if (nextRow !== undefined) {
                      DomInteractionController.focusDomElement(rowRefs.current.get(nextRow.rowId));
                    }
                  }
                } else if (event.key === collapseKey) {
                  event.preventDefault();
                  if (hasSubRows && isTreeExpanded) {
                    toggleTreeRow(rowId);
                  } else if (rowMeta?.parentId !== null && rowMeta?.parentId !== undefined) {
                    DomInteractionController.focusDomElement(rowRefs.current.get(rowMeta.parentId));
                  }
                }
              }
            : undefined
        }
        onPointerEnter={() => {
          controller.setHoveredRowId(rowId);
        }}
        onPointerLeave={() => {
          controller.clearHoveredRowId(rowId);
          setHoveredCell((prev) => (prev?.rowId === rowId ? null : prev));
        }}
        ref={(el) => {
          if (el === null) {
            rowRefs.current.delete(rowId);
          } else {
            rowRefs.current.set(rowId, el);
          }
        }}
        role="row"
        tabIndex={isTreeGrid ? 0 : undefined}
        style={{
          display: "flex",
          flexDirection: "column",
          borderWidth: 0,
          borderStyle: "solid",
          // The dragged row takes the target's index: below it when moving down, above
          // it when moving up. Draw the line on the edge it will actually land on.
          borderTopWidth: isRowDropTarget && !state.rowDropsAfterTarget ? 2 : 0,
          borderTopColor:
            isRowDropTarget && !state.rowDropsAfterTarget
              ? schemeTokens.ramps.brand.step9
              : undefined,
          borderBottomWidth: isRowDropTarget && state.rowDropsAfterTarget ? 2 : 1,
          borderBottomColor:
            isRowDropTarget && state.rowDropsAfterTarget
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
                controller.handleRowGripKeyDown(rowId, event, {
                  onRowOrderChange,
                  onTactile: tactile.trigger,
                });
              }}
              onLostPointerCapture={() => {
                controller.handleRowDragCancel();
              }}
              onPointerCancel={(event) => {
                controller.handleRowDragCancel(event);
              }}
              onPointerDown={
                canReorderRows
                  ? (event) => {
                      controller.handleRowDragPointerDown(rowId, event);
                    }
                  : undefined
              }
              onPointerMove={
                canReorderRows
                  ? (event) => {
                      controller.handleRowDragPointerMove(rowId, event, {
                        activationDistancePx,
                        rowNodes: rowRefs.current,
                        onTactile: tactile.trigger,
                      });
                    }
                  : undefined
              }
              onPointerUp={
                canReorderRows
                  ? (event) => {
                      controller.handleRowDragPointerUp(rowId, event, {
                        onRowOrderChange,
                        onTactile: tactile.trigger,
                      });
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
                controller.recordRowShiftKey(event.shiftKey);
              }}
              onPointerDown={(event: unknown) => {
                controller.recordRowPointerShiftKey(event);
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
                  controller.clearFocusedControlKey(`select-${rowId}`);
                }}
                onFocus={() => {
                  controller.focusControl(`select-${rowId}`, focusModality.shouldShowFocusRing());
                }}
                onPress={() => {
                  controller.handleToggleRowSelection(rowId, {
                    onSelectionChange,
                    onTactile: tactile.trigger,
                  });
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
                  boxShadow:
                    state.focusedControlKey === `select-${rowId}` ? focusRingShadow : undefined,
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
                  controller.clearFocusedControlKey(`expand-${rowId}`);
                }}
                onFocus={() => {
                  controller.focusControl(`expand-${rowId}`, focusModality.shouldShowFocusRing());
                }}
                onHoverIn={() => {
                  controller.setHoveredControlKey(`expand-${rowId}`);
                }}
                onHoverOut={() => {
                  controller.clearHoveredControlKey(`expand-${rowId}`);
                }}
                onPress={() => {
                  controller.handleToggleExpand(rowId, tactile.trigger);
                }}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: tokens.radii.sm,
                  borderWidth: 0,
                  outlineStyle: "none",
                  backgroundColor:
                    state.hoveredControlKey === `expand-${rowId}`
                      ? schemeTokens.ramps.neutral.step3
                      : "transparent",
                  boxShadow:
                    state.focusedControlKey === `expand-${rowId}` ? focusRingShadow : undefined,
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

          {columnVirtualInfo.leadingSpacerPx > 0 ? (
            <Box
              ariaHidden
              style={{
                width: columnVirtualInfo.leadingSpacerPx,
                minWidth: columnVirtualInfo.leadingSpacerPx,
                flexShrink: 0,
              }}
            />
          ) : null}

          {columnVirtualInfo.columns.map((col, visibleColIdx) => {
            const colIdx = orderedColumns.indexOf(col);
            const width = controller.getColumnWidth(col.id);
            const pinnedStyle = DataTableStyleResolver.resolvePinnedStyle({
              col,
              isHeader: false,
              rowBgColor,
              pinLayout: state.pinLayout,
              showLeftShadow: state.showLeftShadow,
              showRightShadow: state.showRightShadow,
              dirSign,
              scheme,
              schemeTokens,
            });
            const isFlexible = col.id === state.flexibleColumnId;
            const colAlign = col.align ?? "start";
            let textAlign: "start" | "center" | "end" = "start";
            if (colAlign === "center") {
              textAlign = "center";
            } else if (colAlign === "end") {
              textAlign = "end";
            }
            const isEditableCol = col.editable === true || props.onCellCommit !== undefined;
            const isCellHovered = hoveredCell?.rowId === rowId && hoveredCell.columnId === col.id;
            const isActiveGridCell =
              isGridNav && activeCell?.rowIdx === rowIdx && activeCell.colIdx === colIdx;
            let isInGridRange = false;
            if (isGridNav && activeCell !== null && cellRangeAnchor !== null) {
              const rMin = Math.min(activeCell.rowIdx, cellRangeAnchor.rowIdx);
              const rMax = Math.max(activeCell.rowIdx, cellRangeAnchor.rowIdx);
              const cMin = Math.min(activeCell.colIdx, cellRangeAnchor.colIdx);
              const cMax = Math.max(activeCell.colIdx, cellRangeAnchor.colIdx);
              isInGridRange = rowIdx >= rMin && rowIdx <= rMax && colIdx >= cMin && colIdx <= cMax;
            }
            const isEditingThisCell =
              editingCell?.rowId === rowId && editingCell.columnId === col.id;
            const isFirstColumn = visibleColIdx === 0;
            let cellTabIndex: number | undefined;
            if (isGridNav) {
              const isDefaultFirst = activeCell === null && rowIdx === 0 && colIdx === 0;
              cellTabIndex = isDefaultFirst || isActiveGridCell ? 0 : -1;
            }
            let cellBgColor: string | undefined;
            if (isInGridRange) {
              cellBgColor = schemeTokens.ramps.brand.step3;
            } else if (isCellHovered && isEditableCol) {
              cellBgColor = schemeTokens.ramps.neutral.step3;
            }

            return (
              <Box
                dataAttributes={{
                  "data-cell-hover": isCellHovered ? "true" : undefined,
                  "data-grid-active": isActiveGridCell ? "true" : undefined,
                  "data-grid-selected": isInGridRange ? "true" : undefined,
                }}
                key={col.id}
                onClick={
                  isGridNav
                    ? (event) => {
                        focusGridCell(
                          rowIdx,
                          colIdx,
                          "shiftKey" in event && event.shiftKey === true,
                        );
                      }
                    : undefined
                }
                onDoubleClick={
                  isGridNav && isEditableCol && col.editable !== false
                    ? () => {
                        setEditingCell({
                          rowId,
                          columnId: col.id,
                          rowIdx,
                          colIdx,
                          draft: formatCellValue(row[col.id]),
                        });
                      }
                    : undefined
                }
                onFocus={
                  isGridNav
                    ? () => {
                        focusedRowIdRef.current = rowId;
                        setActiveCell({ rowIdx, colIdx });
                        setCellRangeAnchor((prev) => prev ?? { rowIdx, colIdx });
                      }
                    : undefined
                }
                onKeyDown={
                  isGridNav && !isEditingThisCell
                    ? (event) => {
                        if (isComposingKeyEvent(event)) {
                          return;
                        }
                        const isMod = event.metaKey || event.ctrlKey;
                        if (isMod && event.key.toLowerCase() === "c") {
                          event.preventDefault();
                          const tsv = buildSelectedTsv();
                          lastCopiedTsvRef.current = tsv;
                          void clipboard.copy(tsv);
                          return;
                        }
                        if (isMod && event.key.toLowerCase() === "v") {
                          event.preventDefault();
                          const nav: unknown = Reflect.get(globalThis, "navigator");
                          const navClip: unknown =
                            typeof nav === "object" && nav !== null
                              ? Reflect.get(nav, "clipboard")
                              : undefined;
                          const readFn: unknown =
                            typeof navClip === "object" && navClip !== null
                              ? Reflect.get(navClip, "readText")
                              : undefined;
                          if (typeof readFn === "function") {
                            const runPaste = async (): Promise<void> => {
                              try {
                                const result: unknown = await Promise.resolve(
                                  Reflect.apply(readFn, navClip, []),
                                );
                                if (typeof result === "string" && result.length > 0) {
                                  applyTsvPaste(result);
                                } else if (lastCopiedTsvRef.current.length > 0) {
                                  applyTsvPaste(lastCopiedTsvRef.current);
                                }
                              } catch {
                                if (lastCopiedTsvRef.current.length > 0) {
                                  applyTsvPaste(lastCopiedTsvRef.current);
                                }
                              }
                            };
                            void runPaste();
                          } else if (lastCopiedTsvRef.current.length > 0) {
                            applyTsvPaste(lastCopiedTsvRef.current);
                          }
                          return;
                        }
                        if (isMod && event.key.toLowerCase() === "a" && props.selectable === true) {
                          event.preventDefault();
                          controller.handleSelectAllVisible({
                            onSelectionChange,
                            onTactile: tactile.trigger,
                          });
                          return;
                        }
                        if (
                          (event.key === "Enter" || event.key === "F2") &&
                          isEditableCol &&
                          col.editable !== false
                        ) {
                          event.preventDefault();
                          setEditingCell({
                            rowId,
                            columnId: col.id,
                            rowIdx,
                            colIdx,
                            draft: formatCellValue(row[col.id]),
                          });
                          return;
                        }
                        const extend = event.shiftKey;
                        if (event.key === "ArrowDown") {
                          event.preventDefault();
                          focusGridCell(rowIdx + 1, colIdx, extend);
                        } else if (event.key === "ArrowUp") {
                          event.preventDefault();
                          focusGridCell(rowIdx - 1, colIdx, extend);
                        } else if (event.key === "ArrowRight") {
                          event.preventDefault();
                          focusGridCell(rowIdx, colIdx + dirSign, extend);
                        } else if (event.key === "ArrowLeft") {
                          event.preventDefault();
                          focusGridCell(rowIdx, colIdx - dirSign, extend);
                        } else if (event.key === "Home") {
                          event.preventDefault();
                          focusGridCell(isMod ? 0 : rowIdx, 0, extend);
                        } else if (event.key === "End") {
                          event.preventDefault();
                          focusGridCell(
                            isMod ? flattenedRows.length - 1 : rowIdx,
                            orderedColumns.length - 1,
                            extend,
                          );
                        } else if (event.key === "PageDown") {
                          event.preventDefault();
                          focusGridCell(rowIdx + 10, colIdx, extend);
                        } else if (event.key === "PageUp") {
                          event.preventDefault();
                          focusGridCell(rowIdx - 10, colIdx, extend);
                        }
                      }
                    : undefined
                }
                onPointerEnter={() => {
                  setHoveredCell({ rowId, columnId: col.id });
                }}
                onPointerLeave={() => {
                  setHoveredCell((prev) =>
                    prev?.rowId === rowId && prev.columnId === col.id ? null : prev,
                  );
                }}
                ref={(node) => {
                  const key = `${rowId}:${col.id}`;
                  if (node === null) {
                    cellRefs.current.delete(key);
                  } else {
                    cellRefs.current.set(key, node);
                  }
                }}
                role="gridcell"
                style={{
                  width,
                  minWidth: isFlexible ? width : (col.minWidthPx ?? 64),
                  flexGrow: isFlexible ? 1 : 0,
                  flexShrink: 0,
                  paddingInline: tokens.spacing["3"] ?? 12,
                  paddingInlineStart:
                    isTreeGrid && isFirstColumn
                      ? (tokens.spacing["3"] ?? 12) + (treeLevel - 1) * 16
                      : (tokens.spacing["3"] ?? 12),
                  paddingBlock: tokens.spacing["2"] ?? 8,
                  boxSizing: "border-box",
                  overflow: "hidden",
                  textAlign,
                  fontVariantNumeric: tabularNums,
                  backgroundColor: cellBgColor,
                  boxShadow: isActiveGridCell ? focusRingShadow : undefined,
                  outline: "none",
                  ...pinnedStyle,
                }}
                tabIndex={cellTabIndex}
                testId={
                  props.testId !== undefined ? `${props.testId}-cell-${rowId}-${col.id}` : undefined
                }
              >
                {isEditingThisCell ? (
                  <TextInputPrimitive
                    ariaLabel={`Edit ${col.header}`}
                    onBlur={() => {
                      commitCellEdit();
                    }}
                    onChangeText={(nextDraft) => {
                      setEditingCell((prev) =>
                        prev !== null ? { ...prev, draft: nextDraft } : null,
                      );
                    }}
                    onKeyDown={(event) => {
                      if (isComposingKeyEvent(event)) {
                        return;
                      }
                      if (event.key === "Enter") {
                        event.preventDefault();
                        commitCellEdit();
                      } else if (event.key === "Escape") {
                        event.preventDefault();
                        setEditingCell(null);
                        DomInteractionController.focusDomElement(
                          cellRefs.current.get(`${rowId}:${col.id}`),
                        );
                      } else if (event.key === "Tab") {
                        event.preventDefault();
                        commitCellEdit(event.shiftKey ? -1 : 1);
                      }
                    }}
                    style={{
                      width: "100%",
                      borderWidth: 0,
                      outline: "none",
                      backgroundColor: "transparent",
                      color: schemeTokens.foreground,
                      fontFamily,
                      fontSize: tokens.typography.sm.fontSize,
                      padding: 0,
                    }}
                    testId={
                      props.testId !== undefined
                        ? `${props.testId}-editor-${rowId}-${col.id}`
                        : undefined
                    }
                    value={editingCell.draft}
                  />
                ) : (
                  <Box
                    style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 4 }}
                  >
                    {isTreeGrid && isFirstColumn && hasSubRows ? (
                      <PressablePrimitive
                        ariaExpanded={isTreeExpanded}
                        ariaLabel={isTreeExpanded ? `Collapse ${rowId}` : `Expand ${rowId}`}
                        onPress={() => {
                          toggleTreeRow(rowId);
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 20,
                          height: 20,
                          padding: 0,
                          borderWidth: 0,
                          backgroundColor: "transparent",
                          color: schemeTokens.foregroundMuted,
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                        testId={
                          props.testId !== undefined
                            ? `${props.testId}-tree-toggle-${rowId}`
                            : undefined
                        }
                        type="button"
                      >
                        <Box
                          ariaHidden
                          as="span"
                          style={{
                            display: "inline-flex",
                            transform: isTreeExpanded ? "rotate(90deg)" : "rotate(0deg)",
                          }}
                        >
                          <Icon mirrorInRtl name="chevron-right" size={12} />
                        </Box>
                      </PressablePrimitive>
                    ) : null}
                    {col.renderCell !== undefined ? (
                      col.renderCell(row)
                    ) : (
                      <TextSlot
                        content={formatCellValue(row[col.id])}
                        style={{
                          display: "block",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          textAlign,
                          fontVariantNumeric: tabularNums,
                          fontFamily,
                          fontSize: tokens.typography.sm.fontSize,
                          lineHeight: `${tokens.typography.sm.lineHeight}px`,
                          color: schemeTokens.foreground,
                        }}
                      />
                    )}
                  </Box>
                )}
              </Box>
            );
          })}

          {columnVirtualInfo.trailingSpacerPx > 0 ? (
            <Box
              ariaHidden
              style={{
                width: columnVirtualInfo.trailingSpacerPx,
                minWidth: columnVirtualInfo.trailingSpacerPx,
                flexShrink: 0,
              }}
            />
          ) : null}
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

  let bodyRows: ReactElement;
  if (state.displayedRows.length === 0) {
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
                fontFamily,
                fontSize: tokens.typography.sm.fontSize,
                lineHeight: `${tokens.typography.sm.lineHeight}px`,
                color: schemeTokens.foregroundMuted,
              }}
            >
              {state.activeFilterText.trim().length > 0 ? "No matching rows" : "No rows available"}
            </TextPrimitive>
          </Box>
        </Box>
      </Box>
    );
  } else if (canVirtualize) {
    const slots: ReactElement[] = [];
    for (const slot of state.virtualWindow.items) {
      const row = state.displayedRows[slot.index];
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
          {renderRowCells(row, rowId, {
            rowIdx: slot.index,
            level: 1,
            hasSubRows: false,
            isTreeExpanded: false,
            parentId: null,
          })}
        </Box>,
      );
    }
    bodyRows = (
      <Box
        role="rowgroup"
        style={{ position: "relative", height: state.virtualWindow.totalHeight, width: "100%" }}
      >
        {slots}
      </Box>
    );
  } else {
    bodyRows = (
      <Box role="rowgroup" style={{ display: "flex", flexDirection: "column", width: "100%" }}>
        {flattenedRows.map((entry, idx) =>
          renderRowCells(entry.row, entry.rowId, {
            rowIdx: idx,
            level: entry.level,
            hasSubRows: entry.hasSubRows,
            isTreeExpanded: entry.isExpanded,
            parentId: entry.parentId,
          }),
        )}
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
                  borderRadius: InputSurfaceStyleResolver.resolvePartRadius(tokens),
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: schemeTokens.borderStrong,
                  backgroundColor: schemeTokens.canvas,
                  // The input drops its own outline, so the field frame carries the ring.
                  boxShadow: state.filterFocused ? focusRingShadow : undefined,
                  boxSizing: "border-box",
                }}
              >
                <Icon color={schemeTokens.foregroundMuted} name="search" size={14} />
                <TextInputPrimitive
                  ariaLabel="Filter rows"
                  inputType="search"
                  onBlur={() => {
                    controller.setFilterFocused(false);
                  }}
                  onChangeText={(nextValue) => {
                    controller.handleFilterChange(nextValue, onFilterChange);
                  }}
                  onFocus={() => {
                    controller.setFilterFocused(true);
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
                    fontFamily,
                    fontSize: tokens.typography.sm.fontSize,
                    boxSizing: "border-box",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-filter` : undefined}
                  value={state.activeFilterText}
                />
                {state.activeFilterText.length > 0 ? (
                  <PressablePrimitive
                    ariaLabel="Clear filter"
                    onBlur={() => {
                      controller.clearFocusedControlKey("filter-clear");
                    }}
                    onFocus={() => {
                      controller.focusControl("filter-clear", focusModality.shouldShowFocusRing());
                    }}
                    onHoverIn={() => {
                      controller.setHoveredControlKey("filter-clear");
                    }}
                    onHoverOut={() => {
                      controller.clearHoveredControlKey("filter-clear");
                    }}
                    onPress={() => {
                      controller.handleFilterChange("", onFilterChange);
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
                        state.hoveredControlKey === "filter-clear"
                          ? schemeTokens.ramps.neutral.step3
                          : "transparent",
                      boxShadow:
                        state.focusedControlKey === "filter-clear" ? focusRingShadow : undefined,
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
                    fontFamily,
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
                    fontVariantNumeric: tabularNums,
                    color: schemeTokens.foregroundMuted,
                    whiteSpace: "nowrap",
                  }}
                >
                  {`${String(state.visibleRows.length)} of ${String(props.rows.length)} rows`}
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
                controller.clearFocusedControlKey("export-csv");
              }}
              onFocus={() => {
                controller.focusControl("export-csv", focusModality.shouldShowFocusRing());
              }}
              onHoverIn={() => {
                controller.setHoveredControlKey("export-csv");
              }}
              onHoverOut={() => {
                controller.clearHoveredControlKey("export-csv");
              }}
              onPress={() => {
                controller.handleExportCsv(onExportCsv);
              }}
              style={{
                display: "inline-flex",
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.spacing["1.5"] ?? 6,
                height: tokens.controlHeights.sm,
                paddingInline: tokens.spacing["3"] ?? 12,
                borderRadius: ButtonRadiusResolver.resolve(tokens),
                borderWidth: 1,
                borderStyle: "solid",
                borderColor: schemeTokens.borderStrong,
                outlineStyle: "none",
                backgroundColor:
                  state.hoveredControlKey === "export-csv"
                    ? schemeTokens.ramps.neutral.step3
                    : schemeTokens.canvas,
                boxShadow: state.focusedControlKey === "export-csv" ? focusRingShadow : undefined,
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
                  fontFamily,
                  fontSize: tokens.typography.xs.fontSize,
                  lineHeight: `${tokens.typography.xs.lineHeight}px`,
                  fontWeight: weights.medium,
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
        onKeyDown={
          props.selectable === true && !isGridNav
            ? (event) => {
                if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a") {
                  event.preventDefault();
                  controller.handleSelectAllVisible({
                    onSelectionChange,
                    onTactile: tactile.trigger,
                  });
                }
              }
            : undefined
        }
        ref={gridContainerRef}
        role={isTreeGrid ? "treegrid" : "grid"}
        style={{ display: "flex", flexDirection: "column", width: "100%" }}
        testId={props.testId !== undefined ? `${props.testId}-grid` : undefined}
      >
        <ScrollViewPrimitive
          onScroll={(metrics) => {
            controller.handleScroll(metrics, canVirtualize);
            if (shouldVirtualizeColumns) {
              setScrollLeft(metrics.offsetX);
            }
          }}
          style={{ maxHeight: viewportHeight, width: "100%", overflowY: "auto", overflowX: "auto" }}
        >
          <Box
            style={{
              display: "flex",
              flexDirection: "column",
              minWidth: state.totalTableWidth,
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
                    ariaChecked={state.selectAllChecked}
                    ariaLabel="Select all rows"
                    onPress={() => {
                      controller.handleToggleSelectAll({
                        onSelectionChange,
                        onTactile: tactile.trigger,
                      });
                    }}
                    role="checkbox"
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: tokens.radii.sm,
                      borderWidth: 1,
                      borderStyle: "solid",
                      borderColor:
                        state.allVisibleSelected || state.someVisibleSelected
                          ? schemeTokens.ramps.brand.step9
                          : schemeTokens.borderStrong,
                      backgroundColor:
                        state.allVisibleSelected || state.someVisibleSelected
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
                    {state.allVisibleSelected ? (
                      <Icon color={schemeTokens.ramps.brand.onSolid} name="check-lg" size={12} />
                    ) : null}
                    {state.someVisibleSelected ? (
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

              {columnVirtualInfo.leadingSpacerPx > 0 ? (
                <Box
                  ariaHidden
                  style={{
                    width: columnVirtualInfo.leadingSpacerPx,
                    minWidth: columnVirtualInfo.leadingSpacerPx,
                    flexShrink: 0,
                  }}
                />
              ) : null}

              {columnVirtualInfo.columns.map((col) => {
                const colIndex = orderedColumns.indexOf(col);
                const sortIndex = state.sortDescriptors.findIndex((d) => d.columnId === col.id);
                const sortDesc = sortIndex !== -1 ? state.sortDescriptors[sortIndex] : undefined;
                const isSortable = col.sortable !== false;
                const width = controller.getColumnWidth(col.id);
                const defaultColWidth = col.widthPx ?? 160;
                const pinnedStyle = DataTableStyleResolver.resolvePinnedStyle({
                  col,
                  isHeader: true,
                  pinLayout: state.pinLayout,
                  showLeftShadow: state.showLeftShadow,
                  showRightShadow: state.showRightShadow,
                  dirSign,
                  scheme,
                  schemeTokens,
                });
                const isFlexible = col.id === state.flexibleColumnId;
                const isColDragging = state.draggingColumnId === col.id;
                const isColDropTarget =
                  state.columnDropTargetId === col.id &&
                  state.draggingColumnId !== null &&
                  !isColDragging;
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
                      controller.handleColumnHeaderKeyDown(col.id, colIndex, event, {
                        reorderableColumns: props.reorderableColumns === true,
                        isRtl,
                        onColumnOrderChange,
                        onTactile: tactile.trigger,
                      });
                    }}
                    onLostPointerCapture={() => {
                      controller.handleColumnDragCancel();
                    }}
                    onPointerCancel={(event) => {
                      controller.handleColumnDragCancel(event);
                    }}
                    onPointerDown={
                      canReorderColumns
                        ? (event) => {
                            controller.handleColumnDragPointerDown(col.id, event);
                          }
                        : undefined
                    }
                    onPointerMove={
                      canReorderColumns
                        ? (event) => {
                            controller.handleColumnDragPointerMove(col.id, event, {
                              activationDistancePx,
                              headerNodes: headerRefs.current,
                              onTactile: tactile.trigger,
                            });
                          }
                        : undefined
                    }
                    onPointerUp={
                      canReorderColumns
                        ? (event) => {
                            controller.handleColumnDragPointerUp(col.id, event, {
                              onColumnOrderChange,
                              onTactile: tactile.trigger,
                            });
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
                      ...(isColDropTarget && !state.columnDropsAfterTarget
                        ? {
                            borderInlineStartWidth: 2,
                            borderInlineStartStyle: "solid",
                            borderInlineStartColor: schemeTokens.ramps.brand.step9,
                          }
                        : {}),
                      ...(isColDropTarget && state.columnDropsAfterTarget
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
                          controller.clearFocusedControlKey(`sort-${col.id}`);
                        }}
                        onFocus={() => {
                          controller.focusControl(
                            `sort-${col.id}`,
                            focusModality.shouldShowFocusRing(),
                          );
                        }}
                        onHoverIn={() => {
                          controller.setHoveredControlKey(`sort-${col.id}`);
                        }}
                        onHoverOut={() => {
                          controller.clearHoveredControlKey(`sort-${col.id}`);
                        }}
                        onPress={() => {
                          controller.handleToggleSort(col.id, undefined, tactile.trigger);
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
                            state.hoveredControlKey === `sort-${col.id}`
                              ? schemeTokens.ramps.neutral.step3
                              : "transparent",
                          boxShadow:
                            state.focusedControlKey === `sort-${col.id}`
                              ? focusRingShadow
                              : undefined,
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
                            fontFamily,
                            fontSize: tokens.typography.xs.fontSize,
                            lineHeight: `${tokens.typography.xs.lineHeight}px`,
                            fontWeight: weights.semibold,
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
                              opacity: state.hoveredControlKey === `sort-${col.id}` ? 0.7 : 0.35,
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
                          fontFamily,
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${tokens.typography.xs.lineHeight}px`,
                          fontWeight: weights.semibold,
                          color: schemeTokens.foregroundMuted,
                        }}
                      >
                        {col.header}
                      </TextPrimitive>
                    )}

                    {resizingConfig.enabled ? (
                      <Box
                        ariaLabel={`${messages.resizeColumn} ${col.header}`}
                        ariaOrientation="vertical"
                        onClick={(event) => {
                          event.stopPropagation();
                          controller.handleResizeClick(col.id, defaultColWidth, {
                            doubleClickReset: resizingConfig.doubleClickReset,
                            doubleClickResetMs,
                            onColumnWidthsChange,
                            onTactile: tactile.trigger,
                          });
                        }}
                        onKeyDown={(event) => {
                          event.stopPropagation();
                          controller.handleResizeKeyDown(col.id, event, {
                            dirSign,
                            minWidthPx: col.minWidthPx ?? 64,
                            onColumnWidthsChange,
                            onTactile: tactile.trigger,
                          });
                        }}
                        role="separator"
                        tabIndex={0}
                        onLostPointerCapture={() => {
                          controller.handleResizePointerEnd();
                        }}
                        onPointerCancel={(event) => {
                          controller.handleResizePointerEnd(event);
                        }}
                        onPointerDown={(event) => {
                          controller.handleResizePointerDown(col.id, width, event, tactile.trigger);
                        }}
                        onPointerMove={(event) => {
                          controller.handleResizePointerMove(col.id, event, {
                            dirSign,
                            snapToGridPx: resizingConfig.snapToGridPx,
                            onColumnWidthsChange,
                            onTactile: tactile.trigger,
                          });
                        }}
                        onPointerUp={(event) => {
                          controller.handleResizePointerEnd(event);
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
                              state.resizingColumnId === col.id
                                ? schemeTokens.ramps.brand.step9
                                : "transparent",
                            transition: reducedMotion
                              ? undefined
                              : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                          }}
                        />
                        {state.resizingColumnId === col.id && resizingConfig.showDimensionHud ? (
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
                                fontFamily,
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

              {columnVirtualInfo.trailingSpacerPx > 0 ? (
                <Box
                  ariaHidden
                  style={{
                    width: columnVirtualInfo.trailingSpacerPx,
                    minWidth: columnVirtualInfo.trailingSpacerPx,
                    flexShrink: 0,
                  }}
                />
              ) : null}
            </Box>

            {bodyRows}
          </Box>
        </ScrollViewPrimitive>
      </Box>

      {state.isPaginated ? (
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
              fontFamily,
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
              fontVariantNumeric: tabularNums,
              color: schemeTokens.foregroundMuted,
            }}
            testId={props.testId !== undefined ? `${props.testId}-range-summary` : undefined}
          >
            {state.visibleRows.length === 0
              ? "Showing 0 of 0"
              : `Showing ${String(state.pageStartIndex + 1)}–${String(Math.min(state.pageStartIndex + state.pageSize, state.visibleRows.length))} of ${String(state.visibleRows.length)}`}
          </TextPrimitive>
          <Pagination
            compact
            onPageChange={(nextPage) => {
              controller.handlePageChange(nextPage, onPageChange);
            }}
            page={state.currentPage}
            testId={props.testId !== undefined ? `${props.testId}-pagination` : undefined}
            totalPages={state.totalPages}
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
          <TextPrimitive as="span">{state.announcement}</TextPrimitive>
        </Box>
      ) : null}
    </SurfaceFrame>
  );
}
