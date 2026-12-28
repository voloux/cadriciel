import { BackdropColorResolver } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import { BorderStyleResolver, FontWeightStyleResolver } from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

import type { DataTableColumn } from "../types/data_table_column.js";
import type { DataTableColumnDescriptor } from "../types/data_table_column_descriptor.js";
import type { DataTablePinLayout } from "../types/data_table_pin_layout.js";

export class DataTableStyleResolver {
  static resolveContainerStyle(style?: PrimitiveStyle): PrimitiveStyle {
    const base: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      width: "100%",
      boxSizing: "border-box",
      overflow: "hidden",
    };
    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }

  /** Whether the app gave the table a height, which its rows then fill. */
  static isSizedByApp(style: PrimitiveStyle | undefined): boolean {
    return (
      style?.height !== undefined ||
      style?.flex !== undefined ||
      style?.flexGrow !== undefined ||
      style?.flexBasis !== undefined
    );
  }

  /**
   * The area in which the rows scroll. It is as tall as the rows, up to `viewportHeight`. In a
   * table with a height of its own it takes the room that the other parts leave.
   */
  static resolveScrollAreaStyle(options: {
    readonly explicitViewportHeight: number | undefined;
    readonly viewportHeight: number;
    readonly isTallerThanViewport: boolean;
    readonly style: PrimitiveStyle | undefined;
  }): PrimitiveStyle {
    const { explicitViewportHeight, isTallerThanViewport, style, viewportHeight } = options;
    const base: PrimitiveStyle = {
      width: "100%",
      minHeight: 0,
      flexShrink: 1,
      overflowX: "auto",
      overflowY: "auto",
    };
    if (explicitViewportHeight === undefined) {
      if (isTallerThanViewport && DataTableStyleResolver.isSizedByApp(style)) {
        return { ...base, height: viewportHeight, flexGrow: 1 };
      }
      // A percentage has no effect in a parent without a height, which would show all rows.
      const maxHeight = style?.maxHeight;
      const isLimitedByApp = maxHeight !== undefined && !String(maxHeight).includes("%");
      if (isLimitedByApp && !DataTableStyleResolver.isSizedByApp(style)) {
        return base;
      }
    }
    return { ...base, maxHeight: viewportHeight };
  }

  static resolveFontWeights(config: ResolvedVolouxConfig): {
    readonly medium: NonNullable<PrimitiveStyle["fontWeight"]>;
    readonly semibold: NonNullable<PrimitiveStyle["fontWeight"]>;
  } {
    return {
      medium: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      semibold: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
    };
  }

  /** Text in cells, also in those that the app renders. */
  static resolveCellTextStyle(
    config: ResolvedVolouxConfig,
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
  ): PrimitiveStyle {
    return {
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: tokens.typography.sm.fontSize,
      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
      fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
      color: schemeTokens.foreground,
    };
  }

  static resolveJustifyContent(
    align: DataTableColumn["align"],
  ): "center" | "flex-end" | "flex-start" {
    if (align === "center") {
      return "center";
    }
    return align === "end" ? "flex-end" : "flex-start";
  }

  /** Fades hovered and selected rows in, together with their pinned cells. */
  static resolveFillTransition(reducedMotion: boolean): string | undefined {
    return reducedMotion
      ? undefined
      : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
  }

  /** Room for a column of the app. The flexible one takes what the others leave. */
  static resolveColumnStyle(
    column: DataTableColumnDescriptor,
    width: number,
    isFlexible: boolean,
  ): PrimitiveStyle {
    return {
      width,
      minWidth: isFlexible ? width : (column.minWidthPx ?? 64),
      flexGrow: isFlexible ? 1 : 0,
      flexShrink: 0,
      boxSizing: "border-box",
    };
  }

  /** Grips, check boxes, and expand buttons come before the columns of the app. */
  static resolveControlCellStyle(options: {
    readonly width: number;
    /** Where the cell sticks, or `undefined` when it scrolls with the columns. */
    readonly pinnedOffset: number | undefined;
    readonly background: string;
    readonly isHeader: boolean;
  }): PrimitiveStyle {
    const { background, isHeader, pinnedOffset, width } = options;
    return {
      width,
      minWidth: width,
      flexShrink: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      userSelect: "none",
      ...(pinnedOffset === undefined
        ? {}
        : {
            position: "sticky",
            insetInlineStart: pinnedOffset,
            zIndex: isHeader ? 3 : 2,
            backgroundColor: background,
          }),
    };
  }

  /** Stands in for rows or columns that are out of view. */
  static resolveSpaceStyle(
    size: { readonly width: number } | { readonly height: number },
  ): PrimitiveStyle {
    return "width" in size
      ? { width: size.width, minWidth: size.width, flexShrink: 0 }
      : { height: size.height, flexShrink: 0 };
  }

  /** The line between the header and the rows, and below each row. */
  static resolveDividerStyle(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
    isVisible = true,
  ): PrimitiveStyle {
    return {
      borderWidth: 0,
      borderStyle: "solid",
      borderBottomWidth: isVisible ? BorderStyleResolver.resolveWidth(tokens) : 0,
      borderBottomColor: schemeTokens.borderSubtle,
    };
  }

  static resolveHeaderBackground(schemeTokens: SchemeTokenSet): string {
    return TonalFillResolver.resolve(schemeTokens);
  }

  /**
   * The fill of a row and its cells. Pinned cells cover what scrolls below them and must not be
   * see-through, so with pinned columns the whole row is solid, on glass and patterns as well.
   */
  static resolveRowBackground(
    schemeTokens: SchemeTokenSet,
    row: {
      readonly isSelected: boolean;
      readonly isHovered: boolean;
      readonly hasPinnedColumns: boolean;
    },
  ): string {
    if (row.isSelected) {
      return TonalFillResolver.resolve(schemeTokens, "subtle", "brand");
    }
    if (row.isHovered) {
      return TonalFillResolver.resolve(schemeTokens);
    }
    return row.hasPinnedColumns ? BackdropColorResolver.resolve(schemeTokens) : "transparent";
  }

  /** The fill of a cell that stands out from its row, or `undefined` for the fill of the row. */
  static resolveCellFill(
    schemeTokens: SchemeTokenSet,
    cell: {
      readonly isEditing: boolean;
      readonly isInRange: boolean;
      readonly isRowSelected: boolean;
      readonly isHovered: boolean;
    },
  ): string | undefined {
    if (cell.isEditing) {
      return BackdropColorResolver.resolve(schemeTokens);
    }
    if (cell.isInRange) {
      // One step stronger than the fill of a selected row, so that the range shows in it as well.
      return TonalFillResolver.resolve(
        schemeTokens,
        cell.isRowSelected ? "medium" : "subtle",
        "brand",
      );
    }
    return cell.isHovered ? TonalFillResolver.resolve(schemeTokens, "medium") : undefined;
  }

  /** Where a pinned column sticks. Other columns scroll and need no style. */
  static resolvePinnedStyle(options: {
    readonly column: DataTableColumnDescriptor;
    readonly isHeader: boolean;
    readonly background: string;
    readonly pinLayout: DataTablePinLayout;
  }): PrimitiveStyle {
    const { background, column, isHeader, pinLayout } = options;
    if (column.pinned === undefined) {
      return {};
    }
    return {
      position: "sticky",
      ...(column.pinned === "left"
        ? { insetInlineStart: pinLayout.leftOffsets.get(column.id) ?? 0 }
        : { insetInlineEnd: pinLayout.rightOffsets.get(column.id) ?? 0 }),
      zIndex: isHeader ? 3 : 2,
      backgroundColor: background,
    };
  }

  /** The shadow of the outermost pinned column on the columns that are scrolled below it. */
  static resolvePinnedShadow(options: {
    readonly columnId: string;
    readonly pinLayout: DataTablePinLayout;
    readonly showLeftShadow: boolean;
    readonly showRightShadow: boolean;
    readonly isRtl: boolean;
    readonly scheme: "light" | "dark";
  }): string | undefined {
    const { columnId, isRtl, pinLayout, scheme, showLeftShadow, showRightShadow } = options;
    const color = scheme === "dark" ? "rgba(0, 0, 0, 0.45)" : "rgba(0, 0, 0, 0.12)";
    const direction = isRtl ? -1 : 1;
    if (columnId === pinLayout.lastLeftPinnedId && showLeftShadow) {
      return `${String(4 * direction)}px 0 8px -2px ${color}`;
    }
    if (columnId === pinLayout.firstRightPinnedId && showRightShadow) {
      return `${String(-4 * direction)}px 0 8px -2px ${color}`;
    }
    return undefined;
  }
}
