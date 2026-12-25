import { useState } from "react";

import { formatMessage, useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useVolouxContext } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { UiLabelStyleResolver } from "../../../shared/index.js";
import { DataTableStyleResolver } from "../styles/data_table_style_resolver.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { DataTableHeaderCellProps } from "../types/data_table_header_cell_props.js";

export function DataTableHeaderCell<T extends Readonly<Record<string, unknown>>>(
  props: DataTableHeaderCellProps<T>,
): ReactElement {
  const { column, controller, index, onTactile, state, table, width } = props;
  const { config, direction, scheme, tokens } = useVolouxContext();
  const { messages } = useVolouxMessages();
  const reducedMotion = useReducedMotion();
  const [isSortHovered, setIsSortHovered] = useState(false);
  const [isHandleHovered, setIsHandleHovered] = useState(false);
  const schemeTokens = tokens[scheme];
  const isRtl = direction === "rtl";
  const dirSign: -1 | 1 = isRtl ? -1 : 1;
  const { align, header, id } = column;
  const { onColumnOrderChange, onColumnWidthsChange, testId } = table;
  const { dragAndDrop, gestures, resizing } = config.interaction;

  const minWidth = column.minWidthPx ?? 64;
  const isReorderable = table.reorderableColumns === true;
  const canDrag = isReorderable && dragAndDrop.enabled;
  const isDragging = state.draggingColumnId === id;
  const isDropTarget =
    state.columnDropTargetId === id && state.draggingColumnId !== null && !isDragging;
  const isResizing = state.resizingColumnId === id;
  const isSortable = column.sortable !== false;
  const sort = state.sortDescriptors.find((descriptor) => descriptor.columnId === id);
  let ariaSort: "ascending" | "descending" | "none" | undefined;
  if (isSortable) {
    ariaSort = "none";
    if (sort !== undefined) {
      ariaSort = sort.direction === "asc" ? "ascending" : "descending";
    }
  }
  let handleColor = "transparent";
  if (isResizing) {
    handleColor = schemeTokens.ramps.brand.step9;
  } else if (isHandleHovered) {
    handleColor = schemeTokens.borderStrong;
  }

  const fontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const captionStyle: PrimitiveStyle = {
    fontFamily,
    fontSize: tokens.typography.xs.fontSize,
    lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
  };
  const label = (
    <TextPrimitive
      as="span"
      style={{
        ...captionStyle,
        fontWeight: DataTableStyleResolver.resolveFontWeights(config).semibold,
        ...UiLabelStyleResolver.resolve(config),
        minWidth: 0,
        // Labels wrap between words. A word that is wider than the column ends in an ellipsis.
        overflow: "hidden",
        overflowWrap: "normal",
        textOverflow: "ellipsis",
        textAlign: align,
        color: sort !== undefined ? schemeTokens.foreground : schemeTokens.foregroundMuted,
      }}
    >
      {header}
    </TextPrimitive>
  );

  return (
    <Box
      ariaColIndex={props.ariaColIndex}
      ariaSort={ariaSort}
      focusRing="inside"
      onKeyDown={(event) => {
        controller.handleColumnHeaderKeyDown(id, index, event, {
          reorderableColumns: isReorderable,
          isRtl,
          onColumnOrderChange,
          onTactile,
        });
      }}
      onLostPointerCapture={() => {
        controller.handleColumnDragCancel();
      }}
      onPointerCancel={(event) => {
        controller.handleColumnDragCancel(event);
      }}
      onPointerDown={(event) => {
        controller.recordHeaderShiftKey(event.shiftKey === true);
        if (canDrag) {
          controller.handleColumnDragPointerDown(id, event);
        }
      }}
      onPointerMove={
        canDrag
          ? (event) => {
              controller.handleColumnDragPointerMove(id, event, {
                activationDistancePx: Math.max(0, dragAndDrop.activationDistancePx),
                onTactile,
              });
            }
          : undefined
      }
      onPointerUp={
        canDrag
          ? (event) => {
              controller.handleColumnDragPointerUp(id, event, { onColumnOrderChange, onTactile });
            }
          : undefined
      }
      ref={(node) => {
        controller.setNode("column", id, node);
      }}
      role="columnheader"
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: DataTableStyleResolver.resolveJustifyContent(align),
        ...DataTableStyleResolver.resolveColumnStyle(column, width, id === state.flexibleColumnId),
        paddingInline: tokens.spacing["3"] ?? 12,
        paddingBlock: tokens.spacing["2.5"] ?? 10,
        opacity: isDragging ? 0.65 : 1,
        ...DataTableStyleResolver.resolvePinnedStyle({
          column,
          isHeader: true,
          background: DataTableStyleResolver.resolveHeaderBackground(schemeTokens),
          pinLayout: state.pinLayout,
        }),
        boxShadow: DataTableStyleResolver.resolvePinnedShadow({
          columnId: id,
          pinLayout: state.pinLayout,
          showLeftShadow: state.showLeftShadow,
          showRightShadow: state.showRightShadow,
          isRtl,
          scheme,
        }),
      }}
      tabIndex={isReorderable ? 0 : undefined}
      testId={testId !== undefined ? `${testId}-header-${id}` : undefined}
    >
      {isSortable ? (
        <PressablePrimitive
          ariaLabel={formatMessage(messages.sortBy, { column: header })}
          expandHitTarget
          onHoverIn={() => {
            setIsSortHovered(true);
          }}
          onHoverOut={() => {
            setIsSortHovered(false);
          }}
          onPress={() => {
            controller.handleToggleSort(id, undefined, onTactile);
          }}
          style={{
            display: "inline-flex",
            // The arrow stands on the inner side, so that the label lines up with its column.
            flexDirection: align === "end" ? "row-reverse" : "row",
            alignItems: "center",
            flexShrink: 1,
            minWidth: 0,
            gap: tokens.spacing["1"] ?? 4,
            borderRadius: tokens.radii.xs,
            borderWidth: 0,
            backgroundColor: isSortHovered
              ? TonalFillResolver.resolve(schemeTokens, "medium")
              : "transparent",
            paddingInline: tokens.spacing["1"] ?? 4,
            paddingBlock: tokens.spacing["0.5"] ?? 2,
            marginInline: -(tokens.spacing["1"] ?? 4),
            color: schemeTokens.foregroundMuted,
            transition: DataTableStyleResolver.resolveFillTransition(reducedMotion),
          }}
          testId={testId !== undefined ? `${testId}-sort-${id}` : undefined}
          type="button"
        >
          {label}
          <Box
            ariaHidden
            as="span"
            style={{
              display: "inline-flex",
              flexShrink: 0,
              alignItems: "center",
              justifyContent: "center",
              ...(sort === undefined
                ? { opacity: isSortHovered ? 0.7 : 0.35 }
                : {
                    transform: sort.direction === "desc" ? "rotate(180deg)" : "rotate(0deg)",
                    transition: reducedMotion
                      ? undefined
                      : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                  }),
            }}
          >
            <Icon
              color={
                sort === undefined ? schemeTokens.foregroundMuted : schemeTokens.ramps.brand.step9
              }
              name={sort === undefined ? "chevron-expand" : "chevron-up"}
              size="xs"
            />
          </Box>
        </PressablePrimitive>
      ) : (
        label
      )}

      {/* The dragged column takes the place of this one: after it when moving on, else before it. */}
      {isDropTarget ? (
        <Box
          ariaHidden
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            ...(state.columnDropsAfterTarget ? { insetInlineEnd: 0 } : { insetInlineStart: 0 }),
            width: 2,
            backgroundColor: schemeTokens.ramps.brand.step9,
            pointerEvents: "none",
          }}
        />
      ) : null}

      {resizing.enabled ? (
        <Box
          ariaLabel={formatMessage(messages.resizeColumn, { column: header })}
          ariaOrientation="vertical"
          ariaValueMax={Math.max(width, state.totalTableWidth)}
          ariaValueMin={minWidth}
          ariaValueNow={Math.round(width)}
          ariaValueText={`${String(Math.round(width))}px`}
          focusRing="inside"
          onClick={(event) => {
            event.stopPropagation();
            controller.handleResizeClick(id, column.widthPx ?? props.defaultWidth, {
              doubleClickReset: resizing.doubleClickReset,
              doubleClickResetMs: gestures.doubleTapWindowMs,
              onColumnWidthsChange,
              onTactile,
            });
          }}
          onKeyDown={(event) => {
            event.stopPropagation();
            controller.handleResizeKeyDown(id, event, {
              dirSign,
              minWidthPx: minWidth,
              onColumnWidthsChange,
              onTactile,
            });
          }}
          onLostPointerCapture={() => {
            controller.handleResizePointerEnd();
          }}
          onPointerCancel={(event) => {
            controller.handleResizePointerEnd(event);
          }}
          onPointerDown={(event) => {
            controller.handleResizePointerDown(id, width, event, onTactile);
          }}
          onPointerEnter={() => {
            setIsHandleHovered(true);
          }}
          onPointerLeave={() => {
            setIsHandleHovered(false);
          }}
          onPointerMove={(event) => {
            controller.handleResizePointerMove(id, event, {
              dirSign,
              snapToGridPx: resizing.snapToGridPx,
              onColumnWidthsChange,
              onTactile,
            });
          }}
          onPointerUp={(event) => {
            controller.handleResizePointerEnd(event);
          }}
          role="separator"
          style={{
            position: "absolute",
            top: 0,
            insetInlineEnd: 0,
            bottom: 0,
            width: Math.max(6, resizing.handleHitWidthPx),
            cursor: "ew-resize",
            touchAction: "none",
            display: "flex",
            justifyContent: "flex-end",
          }}
          tabIndex={0}
          testId={testId !== undefined ? `${testId}-resize-${id}` : undefined}
        >
          <Box
            style={{
              width: 2,
              height: "100%",
              backgroundColor: handleColor,
              transition: DataTableStyleResolver.resolveFillTransition(reducedMotion),
            }}
          />
          {isResizing && resizing.showDimensionHud ? (
            <SurfaceFrame
              emphasis="solid"
              radius={tokens.radii.sm}
              style={{
                position: "absolute",
                // Below the header: the area in which the table scrolls cuts off what is above it.
                top: "100%",
                marginTop: tokens.spacing["1"] ?? 4,
                insetInlineEnd: 0,
                zIndex: config.layout.zIndex.tooltip,
                paddingInline: tokens.spacing["1.5"] ?? 6,
                paddingBlock: tokens.spacing["0.5"] ?? 2,
                pointerEvents: "none",
                whiteSpace: "nowrap",
              }}
              testID={testId !== undefined ? `${testId}-resize-hud-${id}` : undefined}
              tier="floating"
              tone="neutral"
            >
              <TextPrimitive
                as="span"
                style={{
                  ...captionStyle,
                  fontVariantNumeric: config.typography.tabularNumerals
                    ? "tabular-nums"
                    : undefined,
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
}
