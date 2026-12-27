import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";

import {
  DevDiagnosticsController,
  useMvcController,
  ViewportWindowController,
} from "@voloux/ui/core";
import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import { Box, Icon, ScrollViewPrimitive, TextPrimitive, useClipboard } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxContext } from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { useFocusRecovery } from "../../../hooks/use-focus-recovery/index.js";
import { useTactileFeedback } from "../../../hooks/use-tactile-feedback/index.js";
import {
  BorderStyleResolver,
  DomInteractionController,
  PillRadiusResolver,
  RowHeightStyleResolver,
  literalTextInput,
} from "../../../shared/index.js";
import { Button } from "../../button/index.js";
import { Checkbox } from "../../checkbox/index.js";
import { FormFieldContext } from "../../form-field/index.js";
import { Pagination } from "../../pagination/index.js";
import { TextField } from "../../text-field/index.js";
import { EXPAND_COLUMN_WIDTH } from "../constants/expand_column_width.js";
import { GRIP_COLUMN_WIDTH } from "../constants/grip_column_width.js";
import { SELECT_COLUMN_WIDTH } from "../constants/select_column_width.js";
import { DataTableController } from "../controllers/data_table_controller.js";
import { DataTableStyleResolver } from "../styles/data_table_style_resolver.js";
import { DataTableHeaderCell } from "./DataTableHeaderCell.js";
import { DataTableRow } from "./DataTableRow.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DataTableProps } from "../types/data_table_props.js";
import type { DataTableViewState } from "../types/data_table_view_state.js";

export function DataTable<
  T extends Readonly<Record<string, unknown>> = Readonly<Record<string, unknown>>,
>(props: DataTableProps<T>): ReactElement {
  const { config, scheme, tokens } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const clipboard = useClipboard();
  const tactile = useTactileFeedback();
  const schemeTokens = tokens[scheme];
  const { onExportCsv, onFilterChange, onPageChange, onSelectionChange, testId } = props;

  const scrollRef = useRef<unknown>(null);
  const headerRef = useRef<unknown>(null);
  const contentRef = useRef<unknown>(null);
  const gridRef = useRef<unknown>(null);
  const prevRenderCellMapRef = useRef<Map<string, unknown>>(new Map());
  const renderCellChangeCountRef = useRef(0);

  // Columns without a width of their own hold about the same number of letters at any text size.
  const defaultColumnWidth = Math.round(160 * Math.max(1, tokens.typography.sm.fontSize / 14));
  const columnDescriptors = useMemo(
    () =>
      props.columns.map((col) => ({
        id: col.id,
        header: col.header,
        sortable: col.sortable,
        pinned: col.pinned,
        align: col.align,
        widthPx: col.widthPx ?? defaultColumnWidth,
        minWidthPx: col.minWidthPx,
      })),
    [props.columns, defaultColumnWidth],
  );
  const isTree = props.getSubRows !== undefined;
  const isGridNav = props.gridNavigation === true;
  const hasExpandedRow = props.renderExpandedRow !== undefined;
  const rowHeight = props.rowHeight ?? RowHeightStyleResolver.resolve(tokens, ["sm"], "3");
  const viewportHeight = props.viewportHeight ?? 360;

  const modelOptions = {
    columns: columnDescriptors,
    rows: props.rows,
    getRowId: props.getRowId,
    getSubRows: props.getSubRows,
    filterValue: props.filterValue,
    paginated: props.paginated,
    pageSize: props.pageSize,
    page: props.page,
    defaultPage: props.defaultPage,
    rowHeight,
    viewportHeight,
    viewportWidth: props.viewportWidth,
    virtualizeColumns: props.virtualizeColumns,
    reorderableRows: props.reorderableRows,
    selectable: props.selectable,
    selectedRowIds: props.selectedRowIds,
    defaultSelectedRowIds: props.defaultSelectedRowIds,
    hasExpandedRow,
  };
  const [state, controller] = useMvcController<DataTableViewState<T>, DataTableController<T>>(
    () => new DataTableController<T>(modelOptions),
    (ctrl) => {
      ctrl.syncOptions(modelOptions);
    },
  );

  // The focus follows a row or column that was moved, and a cell that was out of view.
  useLayoutEffect(() => {
    controller.flushPendingFocus();
  });
  useFocusRecovery(gridRef);

  useLayoutEffect(() => {
    const nodes = {
      scrollNode: scrollRef.current,
      headerNode: headerRef.current,
      contentNode: contentRef.current,
    };
    const measure = (): void => {
      controller.measureLayout(nodes);
    };
    measure();
    const ResizeObserverCtor =
      "ResizeObserver" in globalThis && typeof globalThis.ResizeObserver === "function"
        ? globalThis.ResizeObserver
        : undefined;
    if (ResizeObserverCtor === undefined) {
      return undefined;
    }
    const observer = new ResizeObserverCtor(measure);
    for (const node of Object.values(nodes)) {
      if (DomInteractionController.isHtmlElement(node)) {
        observer.observe(node);
      }
    }
    return (): void => {
      observer.disconnect();
    };
  }, [controller]);

  const shownPageRef = useRef(state.currentPage);
  useLayoutEffect(() => {
    if (shownPageRef.current !== state.currentPage) {
      shownPageRef.current = state.currentPage;
      DomInteractionController.scrollToTop(scrollRef.current);
    }
  }, [state.currentPage]);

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

  // Dev-only unstable virtual renderer diagnostic.
  useEffect(() => {
    if (!state.isWindowed) {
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

  const { copy } = clipboard;
  const handleCopy = useCallback(
    (text: string): void => {
      void copy(text);
    },
    [copy],
  );

  const { activeColumnId, columnWindow, draggingColumnId, flexibleColumnId, orderedColumnIds } =
    state;
  const { orderedColumnWidths, pinLayout, resizingColumnId, showLeftShadow, showRightShadow } =
    state;
  const controlColumnCount = [props.reorderableRows, props.selectable, hasExpandedRow].filter(
    (isShown) => isShown === true,
  ).length;
  const tabStopColumnId =
    orderedColumnIds.find((id) => id === activeColumnId) ?? orderedColumnIds[0];
  const keptColumnId = isGridNav && columnWindow !== null ? tabStopColumnId : undefined;
  const columnSlots = useMemo(
    () =>
      DataTableController.resolveColumnSlots({
        columns: controller.resolveOrderedColumns(props.columns, orderedColumnIds),
        columnWidths: orderedColumnWidths,
        columnWindow,
        keptColumnIds: [keptColumnId, draggingColumnId, resizingColumnId],
        controlColumnCount,
      }),
    [
      columnWindow,
      controlColumnCount,
      controller,
      draggingColumnId,
      keptColumnId,
      orderedColumnIds,
      orderedColumnWidths,
      props.columns,
      resizingColumnId,
    ],
  );
  const columnLayout = useMemo(
    () => ({ flexibleColumnId, pinLayout, showLeftShadow, showRightShadow }),
    [flexibleColumnId, pinLayout, showLeftShadow, showRightShadow],
  );

  const { rowEntries } = state;
  const lastRowIndex = rowEntries.length - 1;
  const activeRowIndex = rowEntries.findIndex((entry) => entry.rowId === state.activeRowId);
  const tabStopRowIndex = Math.max(0, activeRowIndex);
  const selectedIdSet = useMemo(() => new Set(state.selectedRowIds), [state.selectedRowIds]);
  const cellRange = isGridNav ? DataTableController.resolveCellRange(state) : null;
  // Assistive technology counts the rendered rows and columns, unless there are more.
  const hasMoreRows = !isTree && (state.isWindowed || state.isPaginated);
  // An app that sized the table may leave room below the last row, which then needs its line.
  const hasLastDivider =
    DataTableStyleResolver.isSizedByApp(props.style) && !state.isTallerThanViewport;

  const captionStyle: PrimitiveStyle = {
    fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
    fontSize: tokens.typography.xs.fontSize,
    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
    fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
    color: schemeTokens.foregroundMuted,
  };
  const headerBackground = DataTableStyleResolver.resolveHeaderBackground(schemeTokens);
  const gripWidth = props.reorderableRows === true ? GRIP_COLUMN_WIDTH : 0;
  const selectWidth = props.selectable === true ? SELECT_COLUMN_WIDTH : 0;
  const hasPinnedStart = state.pinLayout.lastLeftPinnedId !== undefined;
  const resolveControlHeaderStyle = (width: number, offset: number): PrimitiveStyle =>
    DataTableStyleResolver.resolveControlCellStyle({
      width,
      pinnedOffset: hasPinnedStart ? offset : undefined,
      background: headerBackground,
      isHeader: true,
    });

  const rows: ReactElement[] = [];
  let nextIndex = 0;
  const addSpaceBefore = (index: number, key: string): void => {
    if (index > nextIndex) {
      rows.push(
        <Box
          ariaHidden
          key={key}
          style={DataTableStyleResolver.resolveSpaceStyle({
            height: (index - nextIndex) * rowHeight,
          })}
        />,
      );
    }
  };
  const renderedIndices = state.isWindowed
    ? ViewportWindowController.resolveRenderedIndices(
        state.virtualWindow,
        isGridNav ? tabStopRowIndex : activeRowIndex,
      )
    : rowEntries.keys();
  for (const index of renderedIndices) {
    const entry = rowEntries[index];
    if (entry !== undefined) {
      addSpaceBefore(index, nextIndex === 0 ? "space-start" : "space-between");
      rows.push(
        <DataTableRow
          ariaRowIndex={hasMoreRows ? state.pageStartIndex + index + 2 : undefined}
          cellRange={cellRange}
          columnLayout={columnLayout}
          columnSlots={columnSlots}
          controller={controller}
          entry={entry}
          hasDivider={index < lastRowIndex || hasLastDivider}
          index={index}
          isSelected={selectedIdSet.has(entry.rowId)}
          isTabStop={index === tabStopRowIndex}
          key={entry.rowId}
          onCopy={handleCopy}
          onTactile={tactile.trigger}
          rowHeight={rowHeight}
          state={state}
          table={props}
          tabStopColumnId={tabStopColumnId}
        />,
      );
      nextIndex = index + 1;
    }
  }
  addSpaceBefore(rowEntries.length, "space-end");

  // The filter and the check boxes are not the control of a field around the table.
  return (
    <FormFieldContext value={undefined}>
      <SurfaceFrame
        emphasis="soft"
        id={props.id}
        padding={0}
        radius={tokens.radii.lg}
        ref={props.ref}
        style={DataTableStyleResolver.resolveContainerStyle(props.style)}
        testID={testId}
        tier="raised"
        tone="neutral"
      >
        {props.filterable === true || onExportCsv !== undefined ? (
          <Box
            style={{
              display: "flex",
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              flexShrink: 0,
              gap: tokens.spacing["2"] ?? 8,
              padding: tokens.spacing["3"] ?? 12,
              ...DataTableStyleResolver.resolveDividerStyle(tokens, schemeTokens),
            }}
          >
            {props.filterable === true ? (
              <Box
                onKeyDown={DomInteractionController.keepEnter}
                style={{
                  display: "flex",
                  flexDirection: "row",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: tokens.spacing["2"] ?? 8,
                  flexGrow: 1,
                  flexShrink: 1,
                  // The export button moves below the filter before the filter gets too short.
                  flexBasis: TextScaleResolver.resolveRoom(tokens, 260),
                  minWidth: 0,
                }}
              >
                <TextField
                  {...literalTextInput}
                  ariaLabel={messages.filterRows}
                  clearable
                  clearLabel={messages.clearFilter}
                  enterKeyHint="search"
                  inputType="search"
                  onChange={(nextValue) => {
                    controller.handleFilterChange(nextValue, onFilterChange);
                  }}
                  placeholder={props.filterPlaceholder ?? `${messages.filterRows}…`}
                  prefix={<Icon name="search" size="sm" />}
                  size="sm"
                  style={{
                    flexGrow: 1,
                    flexShrink: 1,
                    flexBasis: TextScaleResolver.resolveRoom(tokens, 140),
                    maxWidth: TextScaleResolver.resolveRoom(tokens, 280),
                  }}
                  testId={testId !== undefined ? `${testId}-filter` : undefined}
                  value={state.activeFilterText}
                />
                <Box
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    paddingInline: tokens.spacing["2"] ?? 8,
                    paddingBlock: tokens.spacing["0.5"] ?? 2,
                    borderRadius: PillRadiusResolver.resolveBadge(tokens),
                    backgroundColor: TonalFillResolver.resolve(schemeTokens),
                  }}
                  testId={testId !== undefined ? `${testId}-match-count` : undefined}
                >
                  <TextPrimitive as="span" style={{ ...captionStyle, whiteSpace: "nowrap" }}>
                    {formatMessage(messages.rowCount, {
                      visible: state.visibleRows.length,
                      total: props.rows.length,
                    })}
                  </TextPrimitive>
                </Box>
              </Box>
            ) : (
              <Box />
            )}

            {onExportCsv !== undefined ? (
              <Button
                emphasis="outline"
                onPress={() => {
                  controller.handleExportCsv(onExportCsv);
                }}
                size="sm"
                testId={testId !== undefined ? `${testId}-export-csv` : undefined}
              >
                {messages.exportCsv}
              </Button>
            ) : null}
          </Box>
        ) : null}

        <Box
          ariaColCount={
            columnWindow === null ? undefined : controlColumnCount + orderedColumnIds.length
          }
          ariaLabel={props.ariaLabel}
          ariaMultiSelectable={props.selectable === true ? true : undefined}
          ariaRowCount={hasMoreRows ? state.visibleRows.length + 1 : undefined}
          onKeyDown={
            props.selectable === true
              ? (event) => {
                  controller.handleTableKeyDown(event, {
                    table: props,
                    onTactile: tactile.trigger,
                  });
                }
              : undefined
          }
          ref={gridRef}
          role={isTree ? "treegrid" : "grid"}
          style={{
            display: "flex",
            flexDirection: "column",
            flexGrow: 1,
            flexShrink: 1,
            minHeight: 0,
            width: "100%",
          }}
          testId={testId !== undefined ? `${testId}-grid` : undefined}
        >
          <ScrollViewPrimitive
            minContentWidth={state.totalTableWidth}
            onScroll={(metrics) => {
              controller.handleScroll(metrics);
            }}
            ref={scrollRef}
            role="rowgroup"
            style={{
              ...DataTableStyleResolver.resolveScrollAreaStyle({
                explicitViewportHeight: props.viewportHeight,
                viewportHeight,
                isTallerThanViewport: state.isTallerThanViewport,
                style: props.style,
              }),
              // Keeps what gets the focus clear of the header and of pinned columns.
              scrollPaddingTop: state.headerHeight ?? undefined,
              scrollPaddingInlineStart: state.pinLayout.leftWidth,
              scrollPaddingInlineEnd: state.pinLayout.rightWidth,
            }}
            tabIndex={isGridNav || isTree ? -1 : undefined}
          >
            <Box
              ref={contentRef}
              style={{ display: "flex", flexDirection: "column", width: "100%" }}
            >
              <Box
                ariaRowIndex={hasMoreRows ? 1 : undefined}
                ref={headerRef}
                role="row"
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 4,
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "stretch",
                  flexShrink: 0,
                  userSelect: "none",
                  backgroundColor: headerBackground,
                  ...DataTableStyleResolver.resolveDividerStyle(tokens, schemeTokens),
                }}
              >
                {props.reorderableRows === true ? (
                  <Box
                    role="columnheader"
                    style={resolveControlHeaderStyle(GRIP_COLUMN_WIDTH, 0)}
                  />
                ) : null}

                {props.selectable === true ? (
                  <Box
                    role="columnheader"
                    style={resolveControlHeaderStyle(SELECT_COLUMN_WIDTH, gripWidth)}
                  >
                    <Checkbox
                      ariaLabel={messages.selectAllRows}
                      checked={state.selectAllChecked === true}
                      indeterminate={state.selectAllChecked === "mixed"}
                      onCheckedChange={() => {
                        controller.handleToggleSelectAll({ onSelectionChange });
                      }}
                      size="sm"
                      testId={testId !== undefined ? `${testId}-select-all` : undefined}
                    />
                  </Box>
                ) : null}

                {hasExpandedRow ? (
                  <Box
                    role="columnheader"
                    style={resolveControlHeaderStyle(EXPAND_COLUMN_WIDTH, gripWidth + selectWidth)}
                  />
                ) : null}

                {columnSlots.map((slot) =>
                  slot.kind === "space" ? (
                    <Box
                      ariaHidden
                      key={slot.key}
                      style={DataTableStyleResolver.resolveSpaceStyle({ width: slot.width })}
                    />
                  ) : (
                    <DataTableHeaderCell
                      ariaColIndex={slot.ariaColIndex}
                      column={slot.column}
                      controller={controller}
                      defaultWidth={defaultColumnWidth}
                      index={slot.index}
                      key={slot.key}
                      onTactile={tactile.trigger}
                      state={state}
                      table={props}
                      width={slot.width}
                    />
                  ),
                )}
              </Box>

              <Box style={{ display: "flex", flexDirection: "column", width: "100%" }}>
                {rows.length > 0 ? (
                  rows
                ) : (
                  <Box
                    role="row"
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: tokens.spacing["6"] ?? 24,
                    }}
                    testId={testId !== undefined ? `${testId}-empty` : undefined}
                  >
                    <Box role="gridcell">
                      <TextPrimitive
                        as="span"
                        style={{
                          ...DataTableStyleResolver.resolveCellTextStyle(
                            config,
                            tokens,
                            schemeTokens,
                          ),
                          color: schemeTokens.foregroundMuted,
                        }}
                      >
                        {state.activeFilterText.trim().length > 0
                          ? messages.noMatchingRows
                          : messages.noRowsAvailable}
                      </TextPrimitive>
                    </Box>
                  </Box>
                )}
              </Box>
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
              flexShrink: 0,
              gap: tokens.spacing["2"] ?? 8,
              paddingInline: tokens.spacing["3"] ?? 12,
              paddingBlock: tokens.spacing["2.5"] ?? 10,
              borderWidth: 0,
              borderStyle: "solid",
              borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
              borderTopColor: schemeTokens.borderSubtle,
              backgroundColor: headerBackground,
            }}
            testId={testId !== undefined ? `${testId}-footer` : undefined}
          >
            <TextPrimitive
              as="span"
              style={captionStyle}
              testId={testId !== undefined ? `${testId}-range-summary` : undefined}
            >
              {formatMessage(messages.showingRange, {
                start: state.visibleRows.length === 0 ? 0 : state.pageStartIndex + 1,
                end: Math.min(state.pageStartIndex + state.pageSize, state.visibleRows.length),
                total: state.visibleRows.length,
              })}
            </TextPrimitive>
            <Pagination
              compact
              onPageChange={(nextPage) => {
                controller.handlePageChange(nextPage, onPageChange);
              }}
              page={state.currentPage}
              testId={testId !== undefined ? `${testId}-pagination` : undefined}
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
            testId={testId !== undefined ? `${testId}-live` : undefined}
          >
            <TextPrimitive as="span">{state.announcement}</TextPrimitive>
          </Box>
        ) : null}
      </SurfaceFrame>
    </FormFieldContext>
  );
}
