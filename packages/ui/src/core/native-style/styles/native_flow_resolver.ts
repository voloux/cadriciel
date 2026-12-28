import { BaseStyleResolver } from "../../mvc/styles/base_style_resolver.js";
import { SCREEN_FLOW } from "../constants/screen_flow.js";
import { NativeScrollStyleResolver } from "./native_scroll_style_resolver.js";

import type { NativeFlow } from "../types/native_flow.js";
import type { NativeFlowStyle } from "../types/native_flow_style.js";

/** Reads from a web style how a React Native container places and sizes its content. */
export class NativeFlowResolver extends BaseStyleResolver<NativeFlowStyle | undefined, NativeFlow> {
  static readonly #CONTENT_SIZE = /^(?:auto|(?:fit|max|min)-content)$/i;
  static readonly #STRETCHING = /^(?:auto|normal|stretch)$/;
  /** One object per flow, so that a container that renders again does not change the context. */
  static readonly #FLOWS = new Map<string, NativeFlow>();

  /** `parent` is the flow of the container around this one. */
  static resolve(style: NativeFlowStyle = {}, parent: NativeFlow = SCREEN_FLOW): NativeFlow {
    const { display, flexDirection } = style;
    if (display === "contents") {
      // The box does not exist, so its children belong to the container around it.
      return parent;
    }
    const isFlex = display === "flex" || display === "inline-flex";
    const isGrid = display === "grid" || display === "inline-grid";
    const { alignItems = "stretch", justifyItems = "stretch" } = style;
    const alignment = isGrid ? justifyItems : alignItems;
    const axis = isFlex && flexDirection?.startsWith("column") !== true ? "row" : "column";
    const flow: NativeFlow = {
      axis,
      isBlock: !isFlex && !isGrid,
      stretches: (!isFlex && !isGrid) || alignment === "stretch" || alignment === "normal",
      scrolls: NativeFlowResolver.#scrolls(style, axis, parent),
      ...(isFlex && style.flexWrap?.startsWith("wrap") === true
        ? { lineAlignment: alignItems }
        : {}),
      hugsWidth: NativeFlowResolver.#hugsWidth(style, parent),
      hugsHeight: NativeFlowResolver.#hugsHeight(style, parent),
      // The items of a grid are in cells, which share the height.
      ownsHeight: !isGrid && NativeFlowResolver.#ownsHeight(style, parent),
      ...(parent.direction === undefined ? {} : { direction: parent.direction }),
    };
    return NativeFlowResolver.#share(flow);
  }

  /** The same flow in the given writing direction, for a container with a `dir` of its own. */
  static redirect(flow: NativeFlow, direction: "ltr" | "rtl" | "auto" | undefined): NativeFlow {
    if (direction === undefined || direction === "auto") {
      return flow;
    }
    if (direction === "rtl") {
      return NativeFlowResolver.#share({ ...flow, direction });
    }
    const { direction: _previous, ...rest } = flow;
    return NativeFlowResolver.#share(rest);
  }

  /** The flow in one cell of a grid that has the flow `grid`. */
  static resolveCell(
    grid: NativeFlow,
    cell: { readonly fills: boolean; readonly hugsWidth: boolean },
  ): NativeFlow {
    return NativeFlowResolver.#share({
      ...grid,
      cell: cell.fills ? "filled" : "aligned",
      scrolls: false,
      hugsWidth: cell.hugsWidth,
      hugsHeight: !cell.fills,
    });
  }

  /** Whether an item is as tall as its grid cell, because nothing gives it another height. */
  static fillsCell(style: NativeFlowStyle, flow: NativeFlow): boolean {
    const { alignSelf = "auto", aspectRatio = "auto", height = "auto" } = style;
    return (
      flow.cell === "filled" &&
      (height === "auto" || NativeFlowResolver.#isPercentage(height)) &&
      aspectRatio === "auto" &&
      NativeFlowResolver.#STRETCHING.test(alignSelf) &&
      !NativeFlowResolver.#isOutOfFlow(style)
    );
  }

  /** Whether the box only is as wide as its content because it is an inline box in a block. */
  static isInline(style: NativeFlowStyle, parent: NativeFlow): boolean {
    return (
      parent.isBlock &&
      style.display?.startsWith("inline") === true &&
      style.width === undefined &&
      !NativeFlowResolver.#isOutOfFlow(style)
    );
  }

  /**
   * Whether an item with a width such as `fit-content` would be stretched by its column. React
   * Native knows these widths since version 0.80.
   */
  static hugsColumn(style: NativeFlowStyle, parent: NativeFlow): boolean {
    return (
      parent.axis === "column" &&
      parent.stretches &&
      NativeFlowResolver.hasContentSize(style.width) &&
      !NativeFlowResolver.#isOutOfFlow(style)
    );
  }

  /** Whether the size in which the items follow each other comes from the items. */
  static hugsContent(flow: NativeFlow): boolean {
    return flow.axis === "row" ? flow.hugsWidth : flow.hugsHeight;
  }

  static hasContentSize(size: unknown): boolean {
    return typeof size === "string" && NativeFlowResolver.#CONTENT_SIZE.test(size.trim());
  }

  /**
   * `flex: 1` starts from nothing and shares out the size of the container. Where that size comes
   * from the content, a browser starts from the content and has nothing to share out. React Native
   * would let the item disappear, or let it grow until the container fills the screen. Content that
   * scrolls starts from its own size too, and shares out the room that is left.
   */
  static resolveFlex(
    factor: number,
    flow: NativeFlow | undefined,
  ): Readonly<Record<string, unknown>> {
    if (flow === undefined || factor <= 0) {
      return { flex: factor };
    }
    if (NativeFlowResolver.hugsContent(flow)) {
      return { flexShrink: 1 };
    }
    return flow.axis === "row" && !flow.scrolls
      ? { flex: factor }
      : { flexBasis: "auto", flexGrow: factor, flexShrink: 1 };
  }

  /**
   * How an item with a percentage as its height, or as its smallest height, fills the container. A
   * browser ignores percentages of a height that comes from the content, and lets an item of 100%
   * fill the row or the flexible box it is in. React Native would take the percentage of all the
   * height that is available, which often is that of the screen.
   */
  static resolveHeightPercentage(
    key: "height" | "minHeight",
    value: string,
    flow: NativeFlow,
  ): Readonly<Record<string, unknown>> {
    if (flow.ownsHeight) {
      return flow.axis === "row" ? { [key]: value } : { [key]: value, flexShrink: 1 };
    }
    if (flow.hugsHeight || Number.parseFloat(value) !== 100) {
      return {};
    }
    return flow.axis === "row" ? { alignSelf: "stretch" } : { flexGrow: 1, flexShrink: 1 };
  }

  static #share(flow: NativeFlow): NativeFlow {
    const key = JSON.stringify(flow);
    const known = NativeFlowResolver.#FLOWS.get(key);
    if (known !== undefined) {
      return known;
    }
    NativeFlowResolver.#FLOWS.set(key, flow);
    return flow;
  }

  static #scrolls(style: NativeFlowStyle, axis: NativeFlow["axis"], parent: NativeFlow): boolean {
    const ownAxis = NativeScrollStyleResolver.resolveAxis(style);
    if (ownAxis !== undefined) {
      return ownAxis === (axis === "row" ? "horizontal" : "vertical");
    }
    const size = axis === "row" ? style.width : style.height;
    return parent.scrolls && parent.axis === axis && size === undefined;
  }

  static #hugsWidth(style: NativeFlowStyle, parent: NativeFlow): boolean {
    const { inset, insetInline = inset, minWidth, width } = style;
    if (width === "100%" && !NativeFlowResolver.#isOutOfFlow(style)) {
      return parent.hugsWidth;
    }
    if (width !== undefined) {
      return NativeFlowResolver.hasContentSize(width);
    }
    if (NativeFlowResolver.#isPositive(minWidth)) {
      return false;
    }
    if (NativeFlowResolver.isInline(style, parent)) {
      return true;
    }
    if (NativeFlowResolver.#isOutOfFlow(style)) {
      const start = style.left ?? style.insetInlineStart ?? insetInline;
      const end = style.right ?? style.insetInlineEnd ?? insetInline;
      return start === undefined || end === undefined;
    }
    if (parent.axis === "row") {
      return parent.hugsWidth || !NativeFlowResolver.#isFlexible(style);
    }
    return parent.hugsWidth || !NativeFlowResolver.#isStretched(style, parent);
  }

  static #hugsHeight(style: NativeFlowStyle, parent: NativeFlow): boolean {
    const { height, minHeight } = style;
    if (NativeFlowResolver.#ownsHeight(style, parent)) {
      return false;
    }
    if (NativeFlowResolver.hasContentSize(height) || NativeFlowResolver.#isOutOfFlow(style)) {
      return true;
    }
    if (NativeFlowResolver.fillsCell(style, parent)) {
      return false;
    }
    const fills =
      NativeFlowResolver.#isPercentage(height) || NativeFlowResolver.#isPercentage(minHeight);
    if (!fills && NativeFlowResolver.#isPositive(minHeight)) {
      return false;
    }
    // An item that is stretched in a row is as tall as the row, whatever that depends on.
    return parent.axis === "row"
      ? !fills && !NativeFlowResolver.#isStretched(style, parent)
      : parent.hugsHeight || (!fills && !NativeFlowResolver.#isFlexible(style));
  }

  static #ownsHeight(style: NativeFlowStyle, parent: NativeFlow): boolean {
    const { aspectRatio, height, inset, insetBlock = inset } = style;
    if (height !== undefined && !NativeFlowResolver.hasContentSize(height)) {
      return (
        !NativeFlowResolver.#isPercentage(height) ||
        parent.ownsHeight ||
        NativeFlowResolver.#isOutOfFlow(style)
      );
    }
    if (aspectRatio !== undefined && aspectRatio !== "auto") {
      return true;
    }
    if (NativeFlowResolver.#isOutOfFlow(style)) {
      return (
        (style.top ?? style.insetBlockStart ?? insetBlock) !== undefined &&
        (style.bottom ?? style.insetBlockEnd ?? insetBlock) !== undefined
      );
    }
    // An item that grows in a column takes a share of the height that the column has.
    return (
      parent.ownsHeight &&
      parent.axis === "column" &&
      !parent.isBlock &&
      !parent.scrolls &&
      NativeFlowResolver.#isFlexible(style)
    );
  }

  static #isStretched(style: NativeFlowStyle, parent: NativeFlow): boolean {
    const { alignSelf = "auto", justifySelf = "auto" } = style;
    // Cells are laid out from top to bottom, so it is the other property that sets the width.
    const alignment = parent.cell === undefined ? alignSelf : justifySelf;
    return alignment === "stretch" || (alignment === "auto" && parent.stretches);
  }

  static #isFlexible({ flex, flexGrow = 0 }: NativeFlowStyle): boolean {
    const factor = Number.parseFloat(String(flex === "auto" ? 1 : (flex ?? flexGrow)));
    return factor > 0;
  }

  static #isOutOfFlow({ position }: NativeFlowStyle): boolean {
    return position === "absolute" || position === "fixed";
  }

  static #isPercentage(size: number | string | undefined): boolean {
    return typeof size === "string" && size.trim().endsWith("%");
  }

  static #isPositive(size: number | string | undefined): boolean {
    return Number.parseFloat(String(size ?? 0)) > 0;
  }

  resolve(style: NativeFlowStyle | undefined): NativeFlow {
    return NativeFlowResolver.resolve(style);
  }
}
