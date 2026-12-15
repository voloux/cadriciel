import { useCallback, useMemo, useRef, useState } from "react";

import { createDataTableController, createVirtualWindow } from "@voloux/core";
import { useCollapsible, useHaptics, useReducedMotion } from "@voloux/motion";
import {
  Box,
  PressablePrimitive,
  ScrollViewPrimitive,
  StructuralIcon,
  TextInputPrimitive,
  TextPrimitive,
} from "@voloux/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/surface";

import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { Pagination } from "../../pagination/index.js";

import type { ReactElement, ReactNode } from "react";

import type { PrimitiveStyle } from "@voloux/primitives";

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
  const haptics = useHaptics(config.interaction.haptics);
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";
  const animateLayout = config.motion.layoutTransitions && !reducedMotion;

  const [filterText, setFilterText] = useState("");
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [resizingColumnId, setResizingColumnId] = useState<string | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [maxScrollLeft, setMaxScrollLeft] = useState(0);
  const [uncontrolledPage, setUncontrolledPage] = useState(() =>
    Math.max(1, Math.floor(props.defaultPage ?? 1)),
  );
  const [expandedIds, setExpandedIds] = useState<readonly string[]>([]);
  const [sortState, setSortState] = useState<readonly SortStateDescriptor[]>([]);
  const [selectedState, setSelectedState] = useState<readonly string[]>([]);
  const [columnWidths, setColumnWidths] = useState<Readonly<Record<string, number>>>({});

  const shiftKeyRef = useRef(false);
  const resizeDragRef = useRef<ResizeDragState | null>(null);

  const activeFilterText = props.filterValue ?? filterText;
  const isFilterControlled = props.filterValue !== undefined;
  const isPageControlled = props.page !== undefined;

  const controller = useMemo(() => {
    const nextController = createDataTableController<T>({
      rows: props.rows,
      columns: props.columns,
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
    props.columns,
    props.getRowId,
    activeFilterText,
    sortState,
    selectedState,
    columnWidths,
  ]);

  const { onSelectionChange, onExportCsv, onFilterChange, onPageChange, getRowId } = props;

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
      haptics.trigger("selection");
    },
    [controller, haptics],
  );

  const handleToggleRowSelection = useCallback(
    (rowId: string): void => {
      const nextSelected = controller.toggleRowSelection(rowId);
      setSelectedState(nextSelected);
      haptics.trigger("selection");
      if (onSelectionChange !== undefined) {
        onSelectionChange(nextSelected);
      }
    },
    [controller, haptics, onSelectionChange],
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
    haptics.trigger("selection");
    if (onSelectionChange !== undefined) {
      onSelectionChange(nextSelected);
    }
  }, [controller, getRowId, haptics, onSelectionChange]);

  const handleColumnResize = useCallback(
    (columnId: string, widthPx: number): void => {
      controller.setColumnWidth(columnId, widthPx);
      const nextWidth = controller.getColumnWidth(columnId);
      setColumnWidths((prev) => ({ ...prev, [columnId]: nextWidth }));
    },
    [controller],
  );

  const handleToggleExpand = useCallback(
    (rowId: string): void => {
      setExpandedIds((prev) =>
        prev.includes(rowId) ? prev.filter((id) => id !== rowId) : [...prev, rowId],
      );
      haptics.trigger("selection");
    },
    [haptics],
  );

  const handleExportCsv = useCallback((): void => {
    if (onExportCsv !== undefined) {
      onExportCsv(controller.exportCsv());
    }
  }, [controller, onExportCsv]);

  const visibleRows = controller.getRows();
  const sortDescriptors = controller.getSortDescriptors();
  const selectedIds = controller.getSelectedRowIds();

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
    let leftCursor =
      (props.selectable === true ? 44 : 0) + (props.renderExpandedRow !== undefined ? 36 : 0);
    let lastLeftPinnedId: string | undefined;

    for (const col of props.columns) {
      if (col.pinned === "left") {
        leftOffsets.set(col.id, leftCursor);
        leftCursor += controller.getColumnWidth(col.id);
        lastLeftPinnedId = col.id;
      }
    }

    let rightCursor = 0;
    let firstRightPinnedId: string | undefined;
    for (let index = props.columns.length - 1; index >= 0; index -= 1) {
      const col = props.columns[index];
      if (col?.pinned === "right") {
        rightOffsets.set(col.id, rightCursor);
        rightCursor += controller.getColumnWidth(col.id);
        firstRightPinnedId = col.id;
      }
    }

    return { leftOffsets, rightOffsets, lastLeftPinnedId, firstRightPinnedId };
  }, [props.columns, props.selectable, props.renderExpandedRow, controller]);

  const hasLeftPinned = pinLayout.lastLeftPinnedId !== undefined;
  const showLeftShadow = scrollLeft > 0;
  const showRightShadow = maxScrollLeft > 0 && scrollLeft < maxScrollLeft - 1;
  const pinnedShadowColor = scheme === "dark" ? "rgba(0, 0, 0, 0.45)" : "rgba(0, 0, 0, 0.12)";

  const getPinnedStyle = (
    col: DataTableColumn<T>,
    isHeader: boolean,
    rowBgColor?: string,
  ): PrimitiveStyle => {
    const bgColor = isHeader
      ? schemeTokens.ramps.neutral.step2
      : (rowBgColor ?? schemeTokens.canvas);
    if (col.pinned === "left") {
      return {
        position: "sticky",
        left: pinLayout.leftOffsets.get(col.id) ?? 0,
        zIndex: isHeader ? 3 : 2,
        backgroundColor: bgColor,
        boxShadow:
          col.id === pinLayout.lastLeftPinnedId && showLeftShadow
            ? `4px 0 8px -2px ${pinnedShadowColor}`
            : undefined,
      };
    }
    if (col.pinned === "right") {
      return {
        position: "sticky",
        right: pinLayout.rightOffsets.get(col.id) ?? 0,
        zIndex: isHeader ? 3 : 2,
        backgroundColor: bgColor,
        boxShadow:
          col.id === pinLayout.firstRightPinnedId && showRightShadow
            ? `-4px 0 8px -2px ${pinnedShadowColor}`
            : undefined,
      };
    }
    return {};
  };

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

  const renderRowCells = (row: T, rowId: string): ReactElement => {
    const isSelected = selectedIds.includes(rowId);
    const isExpanded = expandedIds.includes(rowId);
    const isRowHovered = hoveredRowId === rowId;
    let rowBgColor = schemeTokens.canvas;
    if (isSelected) {
      rowBgColor = schemeTokens.ramps.brand.step2;
    } else if (isRowHovered) {
      rowBgColor = schemeTokens.ramps.neutral.step2;
    }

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
        role="row"
        style={{
          display: "flex",
          flexDirection: "column",
          borderWidth: 0,
          borderStyle: "solid",
          borderBottomWidth: 1,
          borderBottomColor: schemeTokens.borderSubtle,
          backgroundColor: rowBgColor,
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
          {props.selectable === true ? (
            <Box
              role="gridcell"
              style={{
                width: 44,
                minWidth: 44,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                ...(hasLeftPinned
                  ? { position: "sticky", left: 0, zIndex: 2, backgroundColor: rowBgColor }
                  : {}),
              }}
            >
              <PressablePrimitive
                ariaChecked={isSelected}
                ariaLabel={`Select row ${rowId}`}
                onPress={() => {
                  handleToggleRowSelection(rowId);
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
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 0,
                }}
                testId={props.testId !== undefined ? `${props.testId}-select-${rowId}` : undefined}
                type="button"
              >
                {isSelected ? (
                  <StructuralIcon color={schemeTokens.ramps.brand.onSolid} name="check" size={12} />
                ) : null}
              </PressablePrimitive>
            </Box>
          ) : null}

          {props.renderExpandedRow !== undefined ? (
            <Box
              role="gridcell"
              style={{
                width: 36,
                minWidth: 36,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                ...(hasLeftPinned
                  ? {
                      position: "sticky",
                      left: props.selectable === true ? 44 : 0,
                      zIndex: 2,
                      backgroundColor: rowBgColor,
                    }
                  : {}),
              }}
            >
              <PressablePrimitive
                ariaExpanded={isExpanded}
                ariaLabel={`Expand row ${rowId}`}
                onPress={() => {
                  handleToggleExpand(rowId);
                }}
                style={{
                  width: 24,
                  height: 24,
                  borderWidth: 0,
                  backgroundColor: "transparent",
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
                  <StructuralIcon
                    color={schemeTokens.foregroundMuted}
                    name="chevron-right"
                    size={14}
                  />
                </Box>
              </PressablePrimitive>
            </Box>
          ) : null}

          {props.columns.map((col) => {
            const width = controller.getColumnWidth(col.id);
            const pinnedStyle = getPinnedStyle(col, false, rowBgColor);
            return (
              <Box
                key={col.id}
                role="gridcell"
                style={{
                  width,
                  minWidth: col.minWidthPx ?? 64,
                  flexShrink: 0,
                  paddingInline: tokens.spacing["3"] ?? 12,
                  paddingBlock: tokens.spacing["2"] ?? 8,
                  boxSizing: "border-box",
                  overflow: "hidden",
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
                      fontFamily: config.typography.fontFamily.sans.join(", "),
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
    let sum = 0;
    if (props.selectable === true) {
      sum += 44;
    }
    if (props.renderExpandedRow !== undefined) {
      sum += 36;
    }
    for (const col of props.columns) {
      sum += controller.getColumnWidth(col.id);
    }
    return sum;
  }, [props.selectable, props.renderExpandedRow, props.columns, controller]);

  const allVisibleSelected =
    visibleRows.length > 0 && visibleRows.every((row) => selectedIds.includes(props.getRowId(row)));
  const someVisibleSelected =
    !allVisibleSelected && visibleRows.some((row) => selectedIds.includes(props.getRowId(row)));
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
            backgroundColor: schemeTokens.canvas,
          }}
          testId={props.testId !== undefined ? `${props.testId}-empty` : undefined}
        >
          <Box role="gridcell">
            <TextPrimitive
              as="span"
              style={{
                fontFamily: config.typography.fontFamily.sans.join(", "),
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
                  boxSizing: "border-box",
                }}
              >
                <StructuralIcon color={schemeTokens.foregroundMuted} name="search" size={14} />
                <TextInputPrimitive
                  ariaLabel="Filter rows"
                  inputType="search"
                  onChangeText={handleFilterChange}
                  placeholder={props.filterPlaceholder ?? "Filter rows…"}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: "100%",
                    borderWidth: 0,
                    outline: "none",
                    backgroundColor: "transparent",
                    color: schemeTokens.foreground,
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.sm.fontSize,
                    boxSizing: "border-box",
                  }}
                  testId={props.testId !== undefined ? `${props.testId}-filter` : undefined}
                  value={activeFilterText}
                />
                {activeFilterText.length > 0 ? (
                  <PressablePrimitive
                    ariaLabel="Clear filter"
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
                      borderWidth: 0,
                      backgroundColor: "transparent",
                      color: schemeTokens.foregroundMuted,
                    }}
                    testId={props.testId !== undefined ? `${props.testId}-filter-clear` : undefined}
                    type="button"
                  >
                    <StructuralIcon name="close" size={12} />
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
                    fontFamily: config.typography.fontFamily.sans.join(", "),
                    fontSize: tokens.typography.xs.fontSize,
                    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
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
                backgroundColor: schemeTokens.canvas,
                color: schemeTokens.foreground,
              }}
              testId={props.testId !== undefined ? `${props.testId}-export-csv` : undefined}
              type="button"
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: config.typography.fontFamily.sans.join(", "),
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
            setScrollTop(metrics.offsetY);
            setScrollLeft(metrics.offsetX);
            setMaxScrollLeft(Math.max(0, metrics.contentWidth - metrics.viewportWidth));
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
              {props.selectable === true ? (
                <Box
                  role="columnheader"
                  style={{
                    width: 44,
                    minWidth: 44,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    ...(hasLeftPinned
                      ? {
                          position: "sticky",
                          left: 0,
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
                      <StructuralIcon
                        color={schemeTokens.ramps.brand.onSolid}
                        name="check"
                        size={12}
                      />
                    ) : null}
                    {someVisibleSelected ? (
                      <StructuralIcon
                        color={schemeTokens.ramps.brand.onSolid}
                        name="minus"
                        size={12}
                      />
                    ) : null}
                  </PressablePrimitive>
                </Box>
              ) : null}
              {props.renderExpandedRow !== undefined ? (
                <Box
                  role="columnheader"
                  style={{
                    width: 36,
                    minWidth: 36,
                    ...(hasLeftPinned
                      ? {
                          position: "sticky",
                          left: props.selectable === true ? 44 : 0,
                          zIndex: 3,
                          backgroundColor: schemeTokens.ramps.neutral.step2,
                        }
                      : {}),
                  }}
                />
              ) : null}

              {props.columns.map((col) => {
                const sortIndex = sortDescriptors.findIndex((d) => d.columnId === col.id);
                const sortDesc = sortIndex !== -1 ? sortDescriptors[sortIndex] : undefined;
                const isSortable = col.sortable !== false;
                const width = controller.getColumnWidth(col.id);
                const pinnedStyle = getPinnedStyle(col, true);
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
                    }}
                    role="columnheader"
                    style={{
                      position: "relative",
                      width,
                      minWidth: col.minWidthPx ?? 64,
                      flexShrink: 0,
                      paddingInline: tokens.spacing["3"] ?? 12,
                      paddingBlock: tokens.spacing["2.5"] ?? 10,
                      boxSizing: "border-box",
                      ...pinnedStyle,
                    }}
                  >
                    {isSortable ? (
                      <PressablePrimitive
                        ariaLabel={`Sort by ${col.header}`}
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
                          borderWidth: 0,
                          backgroundColor: "transparent",
                          padding: 0,
                          color: schemeTokens.foregroundMuted,
                        }}
                        testId={
                          props.testId !== undefined ? `${props.testId}-sort-${col.id}` : undefined
                        }
                        type="button"
                      >
                        <TextPrimitive
                          as="span"
                          style={{
                            fontFamily: config.typography.fontFamily.sans.join(", "),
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
                            <StructuralIcon
                              color={schemeTokens.ramps.brand.step9}
                              name="chevron-up"
                              size={12}
                            />
                          </Box>
                        ) : null}
                      </PressablePrimitive>
                    ) : (
                      <TextPrimitive
                        as="span"
                        style={{
                          fontFamily: config.typography.fontFamily.sans.join(", "),
                          fontSize: tokens.typography.xs.fontSize,
                          lineHeight: `${tokens.typography.xs.lineHeight}px`,
                          fontWeight: resolveFontWeight(config.typography.weights.semibold),
                          color: schemeTokens.foregroundMuted,
                        }}
                      >
                        {col.header}
                      </TextPrimitive>
                    )}

                    <Box
                      ariaHidden
                      onClick={(event) => {
                        event.stopPropagation();
                      }}
                      onPointerCancel={(event) => {
                        const drag = resizeDragRef.current;
                        if (drag?.pointerId !== undefined) {
                          event.currentTarget?.releasePointerCapture?.(drag.pointerId);
                        }
                        resizeDragRef.current = null;
                        setResizingColumnId(null);
                      }}
                      onPointerDown={(event) => {
                        event.stopPropagation();
                        if (event.pointerId !== undefined) {
                          event.currentTarget?.setPointerCapture?.(event.pointerId);
                        }
                        resizeDragRef.current = {
                          columnId: col.id,
                          startX: event.clientX,
                          startWidth: width,
                          pointerId: event.pointerId,
                        };
                        setResizingColumnId(col.id);
                      }}
                      onPointerMove={(event) => {
                        const drag = resizeDragRef.current;
                        if (drag === null || drag.columnId !== col.id) {
                          return;
                        }
                        const delta = event.clientX - drag.startX;
                        handleColumnResize(col.id, drag.startWidth + delta);
                      }}
                      onPointerUp={(event) => {
                        const drag = resizeDragRef.current;
                        if (drag?.pointerId !== undefined) {
                          event.currentTarget?.releasePointerCapture?.(drag.pointerId);
                        }
                        resizeDragRef.current = null;
                        setResizingColumnId(null);
                      }}
                      style={{
                        position: "absolute",
                        top: 0,
                        right: 0,
                        bottom: 0,
                        width: 6,
                        cursor: "ew-resize",
                        touchAction: "none",
                        display: "flex",
                        justifyContent: "flex-end",
                      }}
                      testId={
                        props.testId !== undefined ? `${props.testId}-resize-${col.id}` : undefined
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
                          boxShadow:
                            resizingColumnId === col.id
                              ? `0 0 8px ${schemeTokens.ramps.brand.step8}`
                              : undefined,
                          transition: reducedMotion
                            ? undefined
                            : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                        }}
                      />
                    </Box>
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
              fontFamily: config.typography.fontFamily.sans.join(", "),
              fontSize: tokens.typography.xs.fontSize,
              lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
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
    </SurfaceFrame>
  );
}
