import { useState } from "react";

import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box } from "@voloux/ui/primitives";
import { useVolouxContext } from "@voloux/ui/surface";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { SurfaceEffectsResolver, TextSlot } from "../../../shared/index.js";
import { TREE_TOGGLE_SIZE } from "../constants/tree_toggle_size.js";
import { DataTableController } from "../controllers/data_table_controller.js";
import { DataTableStyleResolver } from "../styles/data_table_style_resolver.js";
import { formatCellValue } from "../utils/format_cell_value.js";
import { DataTableCellEditor } from "./DataTableCellEditor.js";
import { DataTableExpandButton } from "./DataTableExpandButton.js";

import type { ReactElement } from "react";

import type { DataTableCellProps } from "../types/data_table_cell_props.js";

export function DataTableCell<T extends Readonly<Record<string, unknown>>>(
  props: DataTableCellProps<T>,
): ReactElement {
  const { column, columnIndex, columnLayout, controller, entry, isActive, isEditing } = props;
  const { onTactile, rowIndex, table } = props;
  const { config, direction, scheme, tokens } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const schemeTokens = tokens[scheme];
  const isRtl = direction === "rtl";
  const { row, rowId } = entry;
  const position = { rowId, columnId: column.id };
  const { align = "start" } = column;

  const isGridNav = table.gridNavigation === true;
  const isEditable = isGridNav && (column.editable ?? table.onCellCommit !== undefined);
  const isTreeColumn = table.getSubRows !== undefined && columnIndex === 0;

  let tabIndex: number | undefined;
  if (isGridNav) {
    tabIndex = props.isTabStop ? 0 : -1;
  }
  const fill = DataTableStyleResolver.resolveCellFill(schemeTokens, {
    isEditing,
    isInRange: props.isInRange,
    isRowSelected: props.isRowSelected,
    isHovered: isHovered && isEditable,
  });
  const shadows = [
    isActive
      ? SurfaceEffectsResolver.resolveInsetFocusRingShadow(
          config.interaction.focusRing,
          schemeTokens,
        )
      : undefined,
    DataTableStyleResolver.resolvePinnedShadow({
      columnId: column.id,
      pinLayout: columnLayout.pinLayout,
      showLeftShadow: columnLayout.showLeftShadow,
      showRightShadow: columnLayout.showRightShadow,
      isRtl,
      scheme,
    }),
  ].filter((shadow) => shadow !== undefined);
  const paddingInline = tokens.spacing["3"] ?? 12;
  const treeIndent = isTreeColumn ? (entry.level - 1) * (tokens.spacing["4"] ?? 16) : 0;
  const treeToggleSize = TextScaleResolver.resolveRoom(tokens, TREE_TOGGLE_SIZE);
  const textStyle = DataTableStyleResolver.resolveCellTextStyle(config, tokens, schemeTokens);

  const gridHandlers = isGridNav
    ? {
        onClick: (event: object): void => {
          if (!isEditing) {
            controller.handleCellClick(rowIndex, columnIndex, event);
          }
        },
        onDoubleClick: (event: object): void => {
          if (isEditable && !isEditing) {
            controller.handleCellDoubleClick(position, event);
          }
        },
        onFocus: (): void => {
          controller.handleCellFocus(position);
        },
        onMouseDown: (event: { readonly preventDefault: () => void }): void => {
          if (!isEditing) {
            controller.handleCellMouseDown(event);
          }
        },
      }
    : {};

  return (
    <Box
      {...gridHandlers}
      ariaColIndex={props.ariaColIndex}
      dataAttributes={{
        "data-cell-hover": isHovered ? "true" : undefined,
        "data-grid-active": isActive ? "true" : undefined,
        "data-grid-selected": props.isInRange ? "true" : undefined,
      }}
      onKeyDown={
        isGridNav && !isEditing
          ? (event) => {
              controller.handleCellKeyDown(rowIndex, column, event, {
                isRtl,
                isEditable,
                table,
                onCopy: props.onCopy,
                onTactile,
              });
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
        controller.setNode("cell", DataTableController.toCellKey(position), node);
      }}
      role="gridcell"
      style={{
        ...DataTableStyleResolver.resolveColumnStyle(
          column,
          props.width,
          column.id === columnLayout.flexibleColumnId,
        ),
        display: "flex",
        flexDirection: "column",
        justifyContent: "safe center",
        maxHeight: props.maxHeight,
        paddingBlock: tokens.spacing["2"] ?? 8,
        paddingInlineStart: paddingInline + treeIndent,
        paddingInlineEnd: paddingInline,
        overflow: "hidden",
        outline: "none",
        backgroundColor: fill,
        ...DataTableStyleResolver.resolvePinnedStyle({
          column,
          isHeader: false,
          background:
            fill ??
            DataTableStyleResolver.resolveRowBackground(schemeTokens, {
              isSelected: props.isRowSelected,
              isHovered: props.isRowHovered,
              hasPinnedColumns: true,
            }),
          pinLayout: columnLayout.pinLayout,
        }),
        boxShadow: shadows.length > 0 ? shadows.join(", ") : undefined,
        transition: DataTableStyleResolver.resolveFillTransition(reducedMotion),
      }}
      tabIndex={tabIndex}
      testId={table.testId !== undefined ? `${table.testId}-cell-${rowId}-${column.id}` : undefined}
    >
      {isEditing ? (
        <DataTableCellEditor
          align={align}
          ariaLabel={`Edit ${column.header}`}
          initialValue={formatCellValue(row[column.id])}
          onSettle={(value, columnStep) => {
            controller.settleCellEdit(position, value, columnStep, table.onCellCommit);
          }}
          testId={
            table.testId !== undefined ? `${table.testId}-editor-${rowId}-${column.id}` : undefined
          }
        />
      ) : (
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: DataTableStyleResolver.resolveJustifyContent(align),
            gap: tokens.spacing["1"] ?? 4,
            minWidth: 0,
            textAlign: align,
            ...textStyle,
          }}
        >
          {isTreeColumn && entry.hasSubRows ? (
            <DataTableExpandButton
              ariaLabel={formatMessage(messages.expandRow, { id: rowId })}
              isExpanded={entry.isExpanded}
              onPress={() => {
                controller.handleToggleTreeRow(rowId, onTactile);
                if (isGridNav) {
                  controller.focusCell(rowIndex, columnIndex, false);
                } else {
                  controller.focusRow(rowId);
                }
              }}
              size={treeToggleSize}
              tabIndex={-1}
              testId={
                table.testId !== undefined ? `${table.testId}-tree-toggle-${rowId}` : undefined
              }
            />
          ) : null}
          {isTreeColumn && !entry.hasSubRows ? (
            <Box
              ariaHidden
              style={DataTableStyleResolver.resolveSpaceStyle({ width: treeToggleSize })}
            />
          ) : null}
          <TextSlot
            content={
              column.renderCell === undefined
                ? formatCellValue(row[column.id])
                : column.renderCell(row)
            }
            style={{
              display: "block",
              flexShrink: 1,
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              textAlign: align,
              ...textStyle,
            }}
          />
        </Box>
      )}
    </Box>
  );
}
