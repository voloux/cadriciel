import { useMemo, useState } from "react";

import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon } from "@voloux/ui/primitives";
import { useVolouxContext } from "@voloux/ui/surface";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import { BorderStyleResolver, TextSlot } from "../../../shared/index.js";
import { Checkbox } from "../../checkbox/index.js";
import { EXPAND_COLUMN_WIDTH } from "../constants/expand_column_width.js";
import { GRIP_COLUMN_WIDTH } from "../constants/grip_column_width.js";
import { SELECT_COLUMN_WIDTH } from "../constants/select_column_width.js";
import { DataTableStyleResolver } from "../styles/data_table_style_resolver.js";
import { DataTableCell } from "./DataTableCell.js";
import { DataTableExpandButton } from "./DataTableExpandButton.js";
import { DataTableExpandedRow } from "./DataTableExpandedRow.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DataTableRowProps } from "../types/data_table_row_props.js";

export function DataTableRow<T extends Readonly<Record<string, unknown>>>(
  props: DataTableRowProps<T>,
): ReactElement {
  const { cellRange, columnLayout, columnSlots, controller, entry, hasDivider, index } = props;
  const { isSelected, onCopy, onTactile, state, table } = props;
  const { config, direction, scheme, tokens } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const schemeTokens = tokens[scheme];
  const isRtl = direction === "rtl";
  const { row, rowId } = entry;
  const { onRowOrderChange, onSelectionChange, renderExpandedRow, testId } = table;
  const { activationDistancePx, enabled: isDragEnabled } = config.interaction.dragAndDrop;

  const isTree = table.getSubRows !== undefined;
  const isGridNav = table.gridNavigation === true;
  const hasGrip = table.reorderableRows === true;
  const canDrag = hasGrip && isDragEnabled;
  const isExpanded = state.expandedIds.includes(rowId);
  const isDragging = state.draggingRowId === rowId;
  const isDropTarget =
    state.rowDropTargetId === rowId && state.draggingRowId !== null && !isDragging;
  const hasPinnedStart = state.pinLayout.lastLeftPinnedId !== undefined;
  const rowBackground = DataTableStyleResolver.resolveRowBackground(schemeTokens, {
    isSelected,
    isHovered,
    hasPinnedColumns: hasPinnedStart || state.pinLayout.firstRightPinnedId !== undefined,
  });
  const contentHeight =
    props.rowHeight - (hasDivider ? BorderStyleResolver.resolveWidth(tokens) : 0);
  const cellTextStyle = DataTableStyleResolver.resolveCellTextStyle(config, tokens, schemeTokens);

  const gripWidth = hasGrip ? GRIP_COLUMN_WIDTH : 0;
  const selectWidth = table.selectable === true ? SELECT_COLUMN_WIDTH : 0;
  const resolveControlCellStyle = (width: number, offset: number): PrimitiveStyle => ({
    ...DataTableStyleResolver.resolveControlCellStyle({
      width,
      pinnedOffset: hasPinnedStart ? offset : undefined,
      background: rowBackground,
      isHeader: false,
    }),
    transition: DataTableStyleResolver.resolveFillTransition(reducedMotion),
  });

  let tabIndex: number | undefined;
  if (isTree && !isGridNav) {
    tabIndex = props.isTabStop ? 0 : -1;
  }

  // An arrow key or a press changes one or two rows. The others keep the cells they have.
  const activeColumnId = isGridNav && state.activeRowId === rowId ? state.activeColumnId : null;
  const editingColumnId = state.editingCell?.rowId === rowId ? state.editingCell.columnId : null;
  const tabStopColumnId = props.isTabStop ? props.tabStopColumnId : undefined;
  const isInRange = cellRange !== null && index >= cellRange.rowStart && index <= cellRange.rowEnd;
  const rangeStart = isInRange ? cellRange.columnStart : -1;
  const rangeEnd = isInRange ? cellRange.columnEnd : -1;
  const maxCellHeight = state.isWindowed ? contentHeight : undefined;
  const cells = useMemo(
    () =>
      columnSlots.map((slot) =>
        slot.kind === "space" ? (
          <Box
            ariaHidden
            key={slot.key}
            style={DataTableStyleResolver.resolveSpaceStyle({ width: slot.width })}
          />
        ) : (
          <DataTableCell
            ariaColIndex={slot.ariaColIndex}
            column={slot.column}
            columnIndex={slot.index}
            columnLayout={columnLayout}
            controller={controller}
            entry={entry}
            isActive={slot.column.id === activeColumnId}
            isEditing={slot.column.id === editingColumnId}
            isInRange={slot.index >= rangeStart && slot.index <= rangeEnd}
            isRowHovered={isHovered}
            isRowSelected={isSelected}
            isTabStop={slot.column.id === tabStopColumnId}
            key={slot.key}
            maxHeight={maxCellHeight}
            onCopy={onCopy}
            onTactile={onTactile}
            rowIndex={index}
            table={table}
            width={slot.width}
          />
        ),
      ),
    [
      activeColumnId,
      columnLayout,
      columnSlots,
      controller,
      editingColumnId,
      entry,
      index,
      isHovered,
      isSelected,
      maxCellHeight,
      onCopy,
      onTactile,
      rangeEnd,
      rangeStart,
      table,
      tabStopColumnId,
    ],
  );

  return (
    <Box
      ariaExpanded={isTree && entry.hasSubRows ? entry.isExpanded : undefined}
      ariaLevel={isTree ? entry.level : undefined}
      ariaRowIndex={props.ariaRowIndex}
      ariaSelected={table.selectable === true ? isSelected : undefined}
      dataAttributes={{ "data-row-hover": isHovered ? "true" : undefined }}
      focusRing="inside"
      onFocus={() => {
        controller.handleRowFocus(rowId);
      }}
      onKeyDown={
        isTree && !isGridNav
          ? (event) => {
              controller.handleRowKeyDown(index, event, { isRtl, table, onTactile });
            }
          : undefined
      }
      onPointerEnter={() => {
        setIsHovered(true);
      }}
      onPointerLeave={() => {
        setIsHovered(false);
      }}
      ref={(node) => {
        controller.setNode("row", rowId, node);
      }}
      role="row"
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        ...DataTableStyleResolver.resolveDividerStyle(tokens, schemeTokens, hasDivider),
        backgroundColor: rowBackground,
        opacity: isDragging ? 0.65 : 1,
        transition: DataTableStyleResolver.resolveFillTransition(reducedMotion),
      }}
      tabIndex={tabIndex}
      testId={testId !== undefined ? `${testId}-row-${rowId}` : undefined}
    >
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "stretch",
          ...(state.isWindowed ? { height: contentHeight } : { minHeight: contentHeight }),
        }}
      >
        {hasGrip ? (
          <Box
            ariaLabel={`Reorder row ${rowId}`}
            focusRing="inside"
            onKeyDown={(event) => {
              controller.handleRowGripKeyDown(rowId, event, { onRowOrderChange, onTactile });
            }}
            onLostPointerCapture={() => {
              controller.handleRowDragCancel();
            }}
            onPointerCancel={(event) => {
              controller.handleRowDragCancel(event);
            }}
            onPointerDown={
              canDrag
                ? (event) => {
                    controller.handleRowDragPointerDown(rowId, event);
                  }
                : undefined
            }
            onPointerMove={
              canDrag
                ? (event) => {
                    controller.handleRowDragPointerMove(rowId, event, {
                      activationDistancePx: Math.max(0, activationDistancePx),
                      onTactile,
                    });
                  }
                : undefined
            }
            onPointerUp={
              canDrag
                ? (event) => {
                    controller.handleRowDragPointerUp(rowId, event, {
                      onRowOrderChange,
                      onTactile,
                    });
                  }
                : undefined
            }
            ref={(node) => {
              controller.setNode("grip", rowId, node);
            }}
            role="gridcell"
            style={{
              ...resolveControlCellStyle(GRIP_COLUMN_WIDTH, 0),
              cursor: canDrag ? "grab" : undefined,
              color: schemeTokens.foregroundMuted,
              touchAction: canDrag ? "none" : undefined,
            }}
            tabIndex={0}
            testId={testId !== undefined ? `${testId}-row-grip-${rowId}` : undefined}
          >
            <Icon name="grip-vertical" size="sm" />
          </Box>
        ) : null}

        {table.selectable === true ? (
          <Box
            onKeyDown={(event) => {
              controller.recordRowShiftKey(event.shiftKey);
            }}
            onPointerDown={(event) => {
              controller.recordRowShiftKey(event.shiftKey === true);
            }}
            role="gridcell"
            style={resolveControlCellStyle(SELECT_COLUMN_WIDTH, gripWidth)}
          >
            <Checkbox
              ariaLabel={formatMessage(messages.selectRow, { id: rowId })}
              checked={isSelected}
              onCheckedChange={() => {
                controller.handleToggleRowSelection(rowId, { onSelectionChange });
              }}
              size="sm"
              testId={testId !== undefined ? `${testId}-select-${rowId}` : undefined}
            />
          </Box>
        ) : null}

        {renderExpandedRow !== undefined ? (
          <Box
            role="gridcell"
            style={resolveControlCellStyle(EXPAND_COLUMN_WIDTH, gripWidth + selectWidth)}
          >
            <DataTableExpandButton
              ariaLabel={formatMessage(messages.expandRow, { id: rowId })}
              isExpanded={isExpanded}
              onPress={() => {
                controller.handleToggleExpand(rowId, onTactile);
              }}
              size={Math.min(EXPAND_COLUMN_WIDTH, TextScaleResolver.resolveRoom(tokens, 24))}
              testId={testId !== undefined ? `${testId}-expand-${rowId}` : undefined}
            />
          </Box>
        ) : null}

        {cells}
      </Box>

      {renderExpandedRow !== undefined ? (
        <DataTableExpandedRow
          animateLayout={config.motion.layoutTransitions && !reducedMotion}
          backgroundColor={TonalFillResolver.resolve(schemeTokens)}
          borderTopColor={schemeTokens.borderSubtle}
          open={isExpanded}
          padding={tokens.spacing["3"] ?? 12}
          renderContent={() => (
            <Box style={cellTextStyle}>
              <TextSlot content={renderExpandedRow(row)} style={cellTextStyle} />
            </Box>
          )}
          testId={testId !== undefined ? `${testId}-expanded-${rowId}` : undefined}
        />
      ) : null}

      {/* The dragged row takes the place of this one: below it when moving down, else above it. */}
      {isDropTarget ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            insetInlineStart: 0,
            insetInlineEnd: 0,
            ...(state.rowDropsAfterTarget ? { bottom: 0 } : { top: 0 }),
            height: 2,
            zIndex: 3,
            backgroundColor: schemeTokens.ramps.brand.step9,
            pointerEvents: "none",
          }}
        />
      ) : null}
    </Box>
  );
}
