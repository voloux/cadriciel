import { Children, Fragment, isValidElement } from "react";

import { NativeFlowResolver } from "../styles/native_flow_resolver.js";
import { NativeStyleNormalizer } from "../styles/native_style_normalizer.js";
import { NativeTextStyleResolver } from "../styles/native_text_style_resolver.js";
import { CssVariableResolver } from "../utils/css_variable_resolver.js";
import { NativeGridTemplateParser } from "../utils/native_grid_template_parser.js";

import type { ReactNode } from "react";

import type { NativeFlow } from "../types/native_flow.js";
import type { NativeGridCell } from "../types/native_grid_cell.js";
import type { NativeGridItems } from "../types/native_grid_items.js";
import type { NativeGridPlan } from "../types/native_grid_plan.js";
import type { NativeGridRow } from "../types/native_grid_row.js";
import type { NativeGridStyle } from "../types/native_grid_style.js";

/** Lays out CSS grids with flex boxes, which is all React Native has. */
export class NativeGridController {
  /** `undefined` when the style is no grid, or one whose items simply follow each other. */
  static plan(
    style: NativeGridStyle | undefined,
    variables?: Readonly<Record<string, string>>,
  ): NativeGridPlan | undefined {
    if (style?.display !== "grid" && style?.display !== "inline-grid") {
      return undefined;
    }
    const template = NativeGridTemplateParser.parse(style.gridTemplateColumns);
    if (template === undefined) {
      return undefined;
    }
    const [firstTrack] = template.tracks;
    if (template.tracks.length === 1 && firstTrack?.kind === "content") {
      return undefined;
    }
    const readGap = (gap: number | string | undefined): number =>
      NativeTextStyleResolver.parsePixels(CssVariableResolver.resolve(gap, variables)) ?? 0;
    return {
      ...template,
      hugsContent:
        style.display === "inline-grid" || NativeFlowResolver.hasContentSize(style.width),
      alignItems: NativeStyleNormalizer.resolveAlignment(style.alignItems),
      justifyItems: NativeStyleNormalizer.resolveAlignment(style.justifyItems),
      columnGap: readGap(style.columnGap ?? style.gap),
      rowGap: readGap(style.rowGap ?? style.gap),
    };
  }

  /** Whether every column is a share of the grid's width, which React Native can express in percent. */
  static hasSharedWidth(plan: NativeGridPlan): boolean {
    return (
      !plan.hugsContent &&
      plan.tracks.every((track) => track.kind === "flex" || track.kind === "percent")
    );
  }

  /** Whether the items stand below each other, so that the grid can hug the widest one. */
  static isColumn(plan: NativeGridPlan): boolean {
    return (
      NativeGridController.hasSharedWidth(plan) &&
      plan.minColumnWidth === undefined &&
      plan.tracks.length === 1
    );
  }

  /** `gridWidth` includes one column gap, half of it on each side. */
  static countColumns(plan: NativeGridPlan, gridWidth: number, itemCount: number): number {
    if (plan.minColumnWidth === undefined) {
      return plan.tracks.length;
    }
    const fitting = Math.max(1, Math.floor(gridWidth / (plan.minColumnWidth + plan.columnGap)));
    return plan.collapsesEmptyTracks === true ? Math.max(1, Math.min(fitting, itemCount)) : fitting;
  }

  /** Separates the items of a grid from the children that are positioned over or under it. */
  static collectItems(children: ReactNode): NativeGridItems {
    const before: ReactNode[] = [];
    const after: ReactNode[] = [];
    const items: Array<{ key: string; node: ReactNode; gridColumn: unknown }> = [];
    const visit = (nodes: ReactNode, prefix: string): void => {
      for (const [index, node] of Children.toArray(nodes).entries()) {
        const key = `${prefix}${isValidElement(node) ? (node.key ?? "") : `text-${String(index)}`}`;
        if (isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment) {
          visit(node.props.children, `${key}/`);
          continue;
        }
        const style = NativeGridController.#readStyle(node);
        if (style.position === "absolute" || style.position === "fixed") {
          (items.length === 0 ? before : after).push(node);
        } else {
          items.push({ key, node, gridColumn: style.gridColumn });
        }
      }
    };
    visit(children, "");
    return { before, items, after };
  }

  /** Puts the items into rows and columns, from left to right and top to bottom. */
  static placeItems(
    items: NativeGridItems["items"],
    columnCount: number,
  ): readonly NativeGridCell[] {
    let row = 0;
    let column = 0;
    return items.map((item) => {
      const span = NativeGridTemplateParser.parseSpan(item.gridColumn, columnCount);
      if (column + span > columnCount) {
        row += 1;
        column = 0;
      }
      const cell = { key: item.key, node: item.node, row, column, span };
      column += span;
      return cell;
    });
  }

  /** Rows for columns that cannot be sized in percent. Empty cells hold the place of missing items. */
  static groupRows(
    cells: readonly NativeGridCell[],
    columnCount: number,
  ): readonly NativeGridRow[] {
    const rows: Array<{ key: string; cells: NativeGridCell[] }> = [];
    for (const cell of cells) {
      rows[cell.row] ??= { key: cell.key, cells: [] };
      rows[cell.row]?.cells.push(cell);
    }
    for (const [index, row] of rows.entries()) {
      const last = row.cells.at(-1);
      const filled = last === undefined ? 0 : last.column + last.span;
      for (let column = filled; column < columnCount; column += 1) {
        row.cells.push({ key: `empty-${String(column)}`, node: null, row: index, column, span: 1 });
      }
    }
    return rows;
  }

  /** The width of some columns as a percentage of the grid, rounded down so that a row never wraps. */
  static resolvePercentWidth(
    plan: NativeGridPlan,
    columnCount: number,
    column: number,
    span: number,
  ): `${number}%` {
    if (plan.minColumnWidth !== undefined) {
      return NativeGridController.#toPercent((100 * span) / columnCount);
    }
    const all = NativeGridController.#addUpTracks(plan.tracks);
    const own = NativeGridController.#addUpTracks(plan.tracks.slice(column, column + span));
    const free = Math.max(0, 100 - all.percents);
    return NativeGridController.#toPercent(
      own.percents + (own.shares / Math.max(all.shares, Number.MIN_VALUE)) * free,
    );
  }

  /** The flex style of some columns in a row that is laid out by itself. */
  static resolveFlexWidth(
    plan: NativeGridPlan,
    column: number,
    span: number,
  ): Readonly<Record<string, unknown>> {
    const tracks = plan.tracks.slice(column, column + span);
    const shares = tracks.reduce(
      (sum, track) => sum + (track.kind === "flex" ? track.value : 0),
      0,
    );
    if (shares > 0) {
      return plan.hugsContent
        ? { flexGrow: shares, flexShrink: 1 }
        : { flexGrow: shares, flexShrink: 1, flexBasis: 0 };
    }
    const [track] = tracks;
    if (tracks.length === 1 && track?.kind === "percent") {
      return { width: `${String(track.value)}%`, flexShrink: 1 };
    }
    if (tracks.every((entry) => entry.kind === "fixed")) {
      const gaps = plan.columnGap * (tracks.length - 1);
      const width = tracks.reduce((sum, entry) => sum + entry.value, gaps);
      return tracks.some((entry) => entry.minimum !== undefined)
        ? {
            width,
            minWidth: tracks.reduce((sum, { minimum, value }) => sum + (minimum ?? value), gaps),
            maxWidth: "100%",
            flexShrink: 1,
          }
        : { width, flexShrink: 0 };
    }
    return { flexShrink: 1 };
  }

  /** The flow for the item in some columns of a grid that has the flow `grid`. */
  static resolveCellFlow(
    plan: NativeGridPlan,
    grid: NativeFlow,
    { column, span }: { readonly column: number; readonly span: number },
  ): NativeFlow {
    const { alignItems = "stretch" } = plan;
    const hugsWidth =
      !NativeGridController.hasSharedWidth(plan) &&
      plan.tracks
        .slice(column, column + span)
        .every(({ kind }) => kind === "content" || (kind === "flex" && plan.hugsContent));
    return NativeFlowResolver.resolveCell(grid, { fills: alignItems === "stretch", hugsWidth });
  }

  static #addUpTracks(tracks: NativeGridPlan["tracks"]): {
    readonly shares: number;
    readonly percents: number;
  } {
    let shares = 0;
    let percents = 0;
    for (const track of tracks) {
      if (track.kind === "percent") {
        percents += track.value;
      } else {
        shares += track.value;
      }
    }
    return { shares, percents };
  }

  static #readStyle(node: ReactNode): {
    readonly position?: unknown;
    readonly gridColumn?: unknown;
  } {
    if (!isValidElement<{ style?: unknown }>(node)) {
      return {};
    }
    const { style } = node.props;
    return typeof style === "object" && style !== null ? style : {};
  }

  static #toPercent(value: number): `${number}%` {
    return `${Math.floor(value * 10_000) / 10_000}%`;
  }
}
