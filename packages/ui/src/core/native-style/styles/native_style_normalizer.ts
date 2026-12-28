import { BaseStyleResolver } from "../../mvc/styles/base_style_resolver.js";
import { CssValueReader } from "../../mvc/utils/css_value_reader.js";
import { StyleCascade } from "../../mvc/utils/style_cascade.js";
import { CssVariableResolver } from "../utils/css_variable_resolver.js";
import { NativeGradientReader } from "../utils/native_gradient_reader.js";
import { NativeShadowReader } from "../utils/native_shadow_reader.js";
import { NativeFlowResolver } from "./native_flow_resolver.js";
import { NativeLengthResolver } from "./native_length_resolver.js";
import { NativeTextStyleResolver } from "./native_text_style_resolver.js";
import { NativeTransformResolver } from "./native_transform_resolver.js";

import type { CssTextStyle } from "../types/css_text_style.js";
import type { NativeFlow } from "../types/native_flow.js";
import type { NativeFlowStyle } from "../types/native_flow_style.js";
import type { NormalizedNativeStyle } from "../types/normalized_native_style.js";

/**
 * Turns a web style into one React Native lays out the same way: it maps logical properties, reads
 * CSS lengths and transforms, leaves out what React Native does not know, and adds the defaults in
 * which the two differ.
 */
export class NativeStyleNormalizer extends BaseStyleResolver<object, NormalizedNativeStyle> {
  static readonly #WEB_ONLY_KEYS: ReadonlySet<string> = new Set([
    "anchorName",
    "boxDecorationBreak",
    "boxSizing",
    "clipPath",
    "colorScheme",
    "containerName",
    "containerType",
    "cursor",
    "fieldSizing",
    "filter",
    "fontOpticalSizing",
    "interpolateSize",
    "justifyItems",
    "justifySelf",
    "listStyle",
    "maskComposite",
    "maskImage",
    "minContentWidth",
    "objectFit",
    "order",
    "overflowWrap",
    "overflowX",
    "overflowY",
    "perspective",
    "positionAnchor",
    "positionTryFallbacks",
    "resize",
    "scrollBehavior",
    "scrollPaddingBottom",
    "scrollPaddingInlineEnd",
    "scrollPaddingInlineStart",
    "scrollPaddingTop",
    "scrollbarWidth",
    "textDecorationColor",
    "textDecorationThickness",
    "textOverflow",
    "textUnderlineOffset",
    "textWrap",
    "touchAction",
    "userSelect",
    "verticalAlign",
    "whiteSpace",
    "willChange",
    "wordBreak",
  ]);
  static readonly #WEB_ONLY_PREFIX =
    /^(?:--|Webkit|animation|backdrop|background(?!Color)|grid|outline|transition)/u;
  static readonly #SIDE_BORDER_STYLE = /^border.+Style$/u;

  static readonly #LOGICAL_KEYS: Readonly<Record<string, string>> = {
    borderBlockEndColor: "borderBottomColor",
    borderBlockEndWidth: "borderBottomWidth",
    borderBlockStartColor: "borderTopColor",
    borderBlockStartWidth: "borderTopWidth",
    borderEndEndRadius: "borderBottomEndRadius",
    borderEndStartRadius: "borderBottomStartRadius",
    borderInlineEndColor: "borderEndColor",
    borderInlineEndWidth: "borderEndWidth",
    borderInlineStartColor: "borderStartColor",
    borderInlineStartWidth: "borderStartWidth",
    borderStartEndRadius: "borderTopEndRadius",
    borderStartStartRadius: "borderTopStartRadius",
    insetBlockEnd: "bottom",
    insetBlockStart: "top",
    insetInlineEnd: "end",
    insetInlineStart: "start",
    marginBlock: "marginVertical",
    marginBlockEnd: "marginBottom",
    marginBlockStart: "marginTop",
    marginInline: "marginHorizontal",
    marginInlineEnd: "marginEnd",
    marginInlineStart: "marginStart",
    paddingBlock: "paddingVertical",
    paddingBlockEnd: "paddingBottom",
    paddingBlockStart: "paddingTop",
    paddingInline: "paddingHorizontal",
    paddingInlineEnd: "paddingEnd",
    paddingInlineStart: "paddingStart",
  };
  /**
   * Each shorthand with the sides it sets, unless the style has one of the other keys. React Native
   * does not know `inset`, and reads the other shorthands only when they have a single value.
   */
  static readonly #SHORTHANDS: ReadonlyMap<
    string,
    ReadonlyArray<readonly [string, readonly string[]]>
  > = new Map([
    [
      "inset",
      [
        ["top", ["top"]],
        ["right", ["right"]],
        ["bottom", ["bottom"]],
        ["left", ["left"]],
      ],
    ],
    [
      "insetInline",
      [
        ["start", ["insetInlineStart"]],
        ["end", ["insetInlineEnd"]],
      ],
    ],
    [
      "insetBlock",
      [
        ["top", ["insetBlockStart", "top"]],
        ["bottom", ["insetBlockEnd", "bottom"]],
      ],
    ],
    [
      "padding",
      [
        ["paddingTop", ["paddingBlock"]],
        ["paddingRight", ["paddingInline"]],
        ["paddingBottom", ["paddingBlock"]],
        ["paddingLeft", ["paddingInline"]],
      ],
    ],
    [
      "paddingBlock",
      [
        ["paddingTop", []],
        ["paddingBottom", []],
      ],
    ],
    [
      "paddingInline",
      [
        ["paddingStart", []],
        ["paddingEnd", []],
      ],
    ],
    [
      "margin",
      [
        ["marginTop", ["marginBlock"]],
        ["marginRight", ["marginInline"]],
        ["marginBottom", ["marginBlock"]],
        ["marginLeft", ["marginInline"]],
      ],
    ],
    [
      "marginBlock",
      [
        ["marginTop", []],
        ["marginBottom", []],
      ],
    ],
    [
      "marginInline",
      [
        ["marginStart", []],
        ["marginEnd", []],
      ],
    ],
    [
      "borderColor",
      [
        ["borderTopColor", []],
        ["borderRightColor", []],
        ["borderBottomColor", []],
        ["borderLeftColor", []],
      ],
    ],
    [
      "borderRadius",
      [
        ["borderTopLeftRadius", []],
        ["borderTopRightRadius", []],
        ["borderBottomRightRadius", []],
        ["borderBottomLeftRadius", []],
      ],
    ],
    [
      "gap",
      [
        ["rowGap", []],
        ["columnGap", []],
      ],
    ],
  ]);
  static readonly #OFFSET = /^(?:top|right|bottom|left|inset.*)$/u;

  static readonly #NUMBER = /^-?(?:\d*\.)?\d+$/;
  /** As good as nothing for React Native, but still enough to shrink an item. */
  static readonly #LEAST_SHRINK = 5e-5;
  static readonly #PERCENT = /^-?(?:\d*\.)?\d+%$/;
  /** Lengths relative to the viewport, the font, or the smallest content. */
  static readonly #UNKNOWN_LENGTH =
    /^(?:min-content|-?(?:\d*\.)?\d+(?:[dsl]?v[hwib]|vmin|vmax|cq[whib]|ch|em|ex|cap|ic|lh))$/i;
  static readonly #UNKNOWN_FUNCTION =
    /^(?:calc|min|max|clamp|env|var|anchor|anchor-size|oklch|oklab|lch|lab|color|color-mix|light-dark)\(/i;
  static readonly #CSS_KEYWORD = /^(?:inherit|initial|unset|currentcolor)$/i;

  /** Physical sides, and the logical ones that lie there when a layout reads from right to left. */
  static readonly #MIRRORED_KEYS: Readonly<Record<string, string>> = {
    left: "end",
    right: "start",
    marginLeft: "marginEnd",
    marginRight: "marginStart",
    paddingLeft: "paddingEnd",
    paddingRight: "paddingStart",
    borderLeftWidth: "borderEndWidth",
    borderRightWidth: "borderStartWidth",
    borderLeftColor: "borderEndColor",
    borderRightColor: "borderStartColor",
    borderTopLeftRadius: "borderTopEndRadius",
    borderTopRightRadius: "borderTopStartRadius",
    borderBottomLeftRadius: "borderBottomEndRadius",
    borderBottomRightRadius: "borderBottomStartRadius",
  };

  static readonly #SAME_SIDES: Readonly<Record<"ltr" | "rtl", ReadonlyMap<string, string>>> = {
    ltr: NativeStyleNormalizer.#pairNames("Start", "End"),
    rtl: NativeStyleNormalizer.#pairNames("End", "Start"),
  };

  /**
   * `variables` holds the custom properties of the nearest surface (`useSurfaceVariables`), and
   * `flow` tells how the container around the element places it (`NativeFlowContext`). The
   * direction of the flow replaces `direction`.
   */
  static normalize(
    style: object,
    direction: "ltr" | "rtl" = "ltr",
    variables?: Readonly<Record<string, string>>,
    flow?: NativeFlow,
  ): NormalizedNativeStyle {
    const layoutDirection = flow?.direction ?? direction;
    const source = NativeStyleNormalizer.#readSource(style, layoutDirection);
    const ownStyle = NativeStyleNormalizer.#expandShorthands(source, layoutDirection, variables);

    for (const [key, raw] of Object.entries(source)) {
      const value = NativeStyleNormalizer.#readValue(raw, variables);
      if (value !== undefined && value !== null && !NativeStyleNormalizer.#isLeftOut(key, value)) {
        Object.assign(ownStyle, NativeStyleNormalizer.#convert(key, value, flow));
      }
    }

    // A gradient that is resized or moves is a shimmer, which would stand still on React Native.
    if (source.backgroundSize === undefined && source.animation === undefined) {
      const gradient = NativeGradientReader.read(
        CssVariableResolver.resolve(source.backgroundImage, variables),
      );
      if (gradient !== undefined) {
        ownStyle.experimental_backgroundImage = gradient;
      }
    }
    const viewStyle = NativeStyleNormalizer.#addLayoutDefaults(ownStyle, source, flow);
    return {
      viewStyle:
        layoutDirection === "rtl" ? NativeStyleNormalizer.#keepSides(viewStyle) : viewStyle,
      extractedTextStyle: NativeTextStyleResolver.extract(
        NativeStyleNormalizer.#readTextStyle(style),
        layoutDirection,
        variables,
      ),
    };
  }

  /**
   * The style with a single name for each side, and without what would move a sticky box, which
   * scrolls along on React Native. The later name of a side wins in CSS, but start and end always
   * win over left and right on React Native.
   */
  static #readSource(style: object, direction: "ltr" | "rtl"): Readonly<Record<string, unknown>> {
    const source = StyleCascade.read(style);
    const isSticky = source.position === "sticky";
    const keys = Object.keys(source);
    for (const [index, key] of keys.entries()) {
      const otherName = NativeStyleNormalizer.#SAME_SIDES[direction].get(key);
      const isReplaced = otherName !== undefined && keys.indexOf(otherName) > index;
      if (isReplaced || (isSticky && NativeStyleNormalizer.#OFFSET.test(key))) {
        Reflect.deleteProperty(source, key);
      }
    }
    return source;
  }

  /** The physical and the logical name of each side, and of each corner, that can be mirrored. */
  static #pairNames(left: string, right: string): ReadonlyMap<string, string> {
    const names = [
      ["left", `insetInline${left}`],
      ["right", `insetInline${right}`],
      ["marginLeft", `marginInline${left}`],
      ["marginRight", `marginInline${right}`],
      ["paddingLeft", `paddingInline${left}`],
      ["paddingRight", `paddingInline${right}`],
      ["borderLeftWidth", `borderInline${left}Width`],
      ["borderRightWidth", `borderInline${right}Width`],
      ["borderLeftColor", `borderInline${left}Color`],
      ["borderRightColor", `borderInline${right}Color`],
      ["borderTopLeftRadius", `borderStart${left}Radius`],
      ["borderTopRightRadius", `borderStart${right}Radius`],
      ["borderBottomLeftRadius", `borderEnd${left}Radius`],
      ["borderBottomRightRadius", `borderEnd${right}Radius`],
    ] as const;
    return new Map(
      names.flatMap(([physical, logical]) => [
        [physical, logical],
        [logical, physical],
      ]),
    );
  }

  static #expandShorthands(
    source: Readonly<Record<string, unknown>>,
    direction: "ltr" | "rtl",
    variables: Readonly<Record<string, string>> | undefined,
  ): Record<string, unknown> {
    const ownStyle: Record<string, unknown> = {};
    const sameSides = NativeStyleNormalizer.#SAME_SIDES[direction];
    for (const [shorthand, sides] of NativeStyleNormalizer.#SHORTHANDS) {
      const value = CssVariableResolver.resolve(source[shorthand], variables);
      if (!NativeStyleNormalizer.#isExpanded(shorthand, value)) {
        continue;
      }
      const values = CssValueReader.readSides(value);
      for (const [index, [side, otherKeys]] of sides.entries()) {
        const length = NativeStyleNormalizer.#readLength(
          NativeStyleNormalizer.#readValue(values[index], variables),
        );
        if (
          length !== undefined &&
          !CssValueReader.hasSeveralValues(length) &&
          [...otherKeys, sameSides.get(`${shorthand}${index === 0 ? "Start" : "End"}`)].every(
            (key) => key === undefined || source[key] === undefined,
          )
        ) {
          ownStyle[side] = length;
        }
      }
    }
    return ownStyle;
  }

  /** Whether the sides of a shorthand are written one by one. */
  static #isExpanded(key: string, value: unknown): boolean {
    return (
      NativeStyleNormalizer.#SHORTHANDS.has(key) &&
      (key.startsWith("inset") || CssValueReader.hasSeveralValues(value))
    );
  }

  /**
   * React Native swaps left and right on devices that read from right to left. In CSS, and wherever
   * a position was measured, left stays left.
   */
  static #keepSides(style: Readonly<Record<string, unknown>>): Record<string, unknown> {
    return Object.fromEntries(
      Object.entries(style).flatMap(([key, value]) => {
        const logicalKey = NativeStyleNormalizer.#MIRRORED_KEYS[key];
        if (logicalKey === undefined) {
          return [[key, value]];
        }
        return style[logicalKey] === undefined ? [[logicalKey, value]] : [];
      }),
    );
  }

  /** The `justifyItems` or `alignItems` of a grid as a flex alignment. */
  static resolveAlignment(value: unknown): string | undefined {
    if (value === "start" || value === "end") {
      return `flex-${value}`;
    }
    return typeof value === "string" && value !== "normal" ? value : undefined;
  }

  static #readTextStyle(style: CssTextStyle): CssTextStyle {
    return style;
  }

  static #isLeftOut(key: string, value: unknown): boolean {
    return (
      NativeStyleNormalizer.#isExpanded(key, value) ||
      NativeTextStyleResolver.TEXT_KEYS.has(key) ||
      NativeStyleNormalizer.#WEB_ONLY_KEYS.has(key) ||
      NativeStyleNormalizer.#WEB_ONLY_PREFIX.test(key) ||
      (key !== "borderStyle" && NativeStyleNormalizer.#SIDE_BORDER_STYLE.test(key)) ||
      // React Native has no word for "no limit", and fails to read this one.
      (value === "none" && (key === "maxWidth" || key === "maxHeight")) ||
      (typeof value === "string" && NativeStyleNormalizer.#CSS_KEYWORD.test(value.trim()))
    );
  }

  static #convert(
    key: string,
    value: unknown,
    flow: NativeFlow | undefined,
  ): Readonly<Record<string, unknown>> {
    switch (key) {
      case "display": {
        return value === "none" || value === "contents" ? { display: value } : {};
      }
      case "position": {
        return { position: value === "absolute" || value === "fixed" ? "absolute" : "relative" };
      }
      case "overflow": {
        return { overflow: value === "auto" ? "scroll" : value };
      }
      case "borderStyle": {
        return value === "none" ? {} : { borderStyle: value };
      }
      case "visibility": {
        return {};
      }
      case "aspectRatio": {
        const ratio = NativeStyleNormalizer.#readRatio(value);
        return ratio === undefined ? {} : { aspectRatio: ratio };
      }
      case "flex": {
        return NativeStyleNormalizer.#readFlex(value, flow);
      }
      case "justifyContent": {
        return { justifyContent: value === "safe center" ? "center" : value };
      }
      case "transform": {
        const transform = typeof value === "string" ? NativeTransformResolver.read(value) : value;
        return transform === undefined ? {} : { transform };
      }
      case "transformOrigin": {
        const transformOrigin = NativeTransformResolver.readOrigin(value);
        return transformOrigin === undefined ? {} : { transformOrigin };
      }
      case "boxShadow": {
        const boxShadow = NativeShadowReader.read(value);
        return boxShadow === undefined ? {} : { boxShadow };
      }
      default: {
        const length = NativeStyleNormalizer.#readLength(value);
        return length === undefined
          ? {}
          : { [NativeStyleNormalizer.#LOGICAL_KEYS[key] ?? key]: length };
      }
    }
  }

  /** Where the defaults of CSS and React Native differ, the ones of CSS win. */
  static #addLayoutDefaults(
    ownStyle: Readonly<Record<string, unknown>>,
    source: Readonly<Record<string, unknown>>,
    flow: NativeFlow | undefined,
  ): Record<string, unknown> {
    const { display, visibility, minContentWidth } = source;
    const viewStyle = { ...ownStyle };
    if (typeof minContentWidth === "number") {
      viewStyle.minWidth ??= minContentWidth;
    }
    if (visibility === "hidden") {
      viewStyle.opacity = 0;
      viewStyle.pointerEvents = "none";
    }
    if (display === "flex" || display === "inline-flex") {
      viewStyle.display = "flex";
      viewStyle.flexDirection ??= "row";
    } else if (display === "grid" || display === "inline-grid") {
      // Items follow each other from top to bottom, so the axes trade places. `ContentLayout` adds
      // the columns.
      delete viewStyle.justifyContent;
      delete viewStyle.alignContent;
      delete viewStyle.alignItems;
      const alignItems = NativeStyleNormalizer.resolveAlignment(source.justifyItems);
      if (alignItems !== undefined) {
        viewStyle.alignItems = alignItems;
      }
    }
    if (viewStyle.flexWrap === "wrap") {
      viewStyle.alignContent ??= "stretch";
      // React Native leaves the last line out of the height of a container that wraps its items and
      // aligns them by their baseline.
      if (viewStyle.alignItems === "baseline") {
        viewStyle.alignItems = "flex-end";
      }
    }
    if (
      flow !== undefined &&
      (NativeFlowResolver.isInline(source, flow) || NativeFlowResolver.hugsColumn(source, flow))
    ) {
      viewStyle.alignSelf ??= "flex-start";
    }
    const fitted =
      flow === undefined ? viewStyle : NativeStyleNormalizer.#fitIntoFlow(viewStyle, source, flow);
    // Items shrink by default on the web, and `minWidth: 0` lets them get narrower than their
    // content. Nothing shrinks by default on React Native.
    const item =
      fitted.minWidth === 0 && fitted.flex === undefined ? { flexShrink: 1, ...fitted } : fitted;
    return flow?.lineAlignment === undefined
      ? item
      : NativeStyleNormalizer.#fitIntoLine(item, flow.lineAlignment);
  }

  /** What React Native treats differently as soon as a container wraps its items. */
  static #fitIntoLine(
    item: Readonly<Record<string, unknown>>,
    lineAlignment: string,
  ): Record<string, unknown> {
    const viewStyle: Record<string, unknown> = { ...item };
    // Whether there are several lines depends on what the items start from, without their limits. If
    // these do not add up to more than a line, each line gets as tall as the whole container.
    const { flex, minWidth } = viewStyle;
    if (typeof flex === "number" && typeof minWidth === "number" && flex > 0 && minWidth > 0) {
      delete viewStyle.flex;
      Object.assign(viewStyle, { flexGrow: flex, flexShrink: 1, flexBasis: minWidth });
    }
    // The only item that can both grow and shrink starts from nothing, whatever its basis is, so
    // that nothing would ever go on in the next line. A line only is too narrow for its items if
    // there is a single one, for which any factor will do.
    if (Number(viewStyle.flexShrink) > 0) {
      viewStyle.flexShrink = NativeStyleNormalizer.#LEAST_SHRINK;
    }
    // At the start of a line, only an offset moves an item, but not its margin.
    const alignment =
      viewStyle.alignSelf ?? NativeStyleNormalizer.resolveAlignment(lineAlignment) ?? "stretch";
    const { margin = 0, marginVertical = margin, top = 0 } = viewStyle;
    const { marginTop = marginVertical, marginBottom = marginVertical } = viewStyle;
    if (
      alignment === "flex-start" &&
      typeof marginTop === "number" &&
      typeof marginBottom === "number" &&
      typeof top === "number" &&
      marginTop !== 0
    ) {
      viewStyle.top = top + marginTop;
      viewStyle.marginTop = 0;
      viewStyle.marginBottom = marginBottom + marginTop;
    }
    return viewStyle;
  }

  /** Sizes that React Native would take from the screen, or leave out, come from the container. */
  static #fitIntoFlow(
    ownStyle: Readonly<Record<string, unknown>>,
    source: Readonly<Record<string, unknown>>,
    flow: NativeFlow,
  ): Record<string, unknown> {
    const isInFlow = ownStyle.position !== "absolute";
    const isInCell = isInFlow && flow.cell !== undefined;
    const { height, minHeight, ...rest } = isInCell
      ? NativeStyleNormalizer.#fitIntoCell(ownStyle, source, flow)
      : ownStyle;
    const viewStyle: Record<string, unknown> = isInFlow
      ? {
          ...NativeStyleNormalizer.#fitHeight("height", height, flow),
          ...NativeStyleNormalizer.#fitHeight("minHeight", minHeight, flow),
          ...rest,
        }
      : { ...ownStyle };
    // The width of the content is that of the container, not all the width that is available.
    if (viewStyle.width === "100%" && flow.hugsWidth && isInFlow) {
      delete viewStyle.width;
      if (flow.axis === "column") {
        viewStyle.alignSelf ??= "stretch";
      } else {
        viewStyle.flexShrink ??= 1;
      }
    }
    // React Native ignores a basis as long as the container has no size, and content that scrolls
    // has none to begin with.
    if (flow.scrolls && typeof viewStyle.flexBasis === "number") {
      viewStyle[flow.axis === "row" ? "width" : "height"] ??= viewStyle.flexBasis;
      delete viewStyle.flexBasis;
    }
    if (NativeFlowResolver.hugsContent(flow)) {
      // A row that hugs its items has room for their own width, whatever they would grow from.
      if (flow.axis === "row" && Number(viewStyle.flexGrow) > 0) {
        delete viewStyle.flexBasis;
      }
      delete viewStyle.flexGrow;
    }
    return viewStyle;
  }

  /**
   * The cell of a grid is a column with one item, in which the axes trade places: growing makes the
   * item as tall as its cell, and automatic margins align it from top to bottom.
   */
  static #fitIntoCell(
    ownStyle: Readonly<Record<string, unknown>>,
    source: NativeFlowStyle,
    flow: NativeFlow,
  ): Record<string, unknown> {
    const { alignSelf } = source;
    const viewStyle = { ...ownStyle };
    delete viewStyle.alignSelf;
    delete viewStyle.flexBasis;
    const justifySelf = NativeStyleNormalizer.resolveAlignment(source.justifySelf);
    if (justifySelf !== undefined) {
      viewStyle.alignSelf = justifySelf;
    }
    if (NativeFlowResolver.fillsCell(source, flow)) {
      viewStyle.flexGrow = 1;
    } else if (alignSelf === "center") {
      viewStyle.marginVertical ??= "auto";
    } else if (alignSelf === "end" || alignSelf === "flex-end") {
      viewStyle.marginTop ??= "auto";
    }
    return viewStyle;
  }

  static #fitHeight(
    key: "height" | "minHeight",
    value: unknown,
    flow: NativeFlow,
  ): Readonly<Record<string, unknown>> {
    if (value === undefined) {
      return {};
    }
    return typeof value === "string" && NativeStyleNormalizer.#PERCENT.test(value)
      ? NativeFlowResolver.resolveHeightPercentage(key, value, flow)
      : { [key]: value };
  }

  /** The value without custom properties and, where possible, without the size of the window. */
  static #readValue(
    raw: unknown,
    variables: Readonly<Record<string, string>> | undefined,
  ): unknown {
    const value = CssVariableResolver.resolve(raw, variables);
    return typeof value === "string" && NativeStyleNormalizer.#isUnknown(value.trim())
      ? (NativeLengthResolver.resolve(value, variables) ?? value)
      : value;
  }

  static #isUnknown(value: string): boolean {
    return (
      NativeStyleNormalizer.#UNKNOWN_LENGTH.test(value) ||
      NativeStyleNormalizer.#UNKNOWN_FUNCTION.test(value)
    );
  }

  static #readLength(value: unknown): unknown {
    if (typeof value !== "string") {
      return value;
    }
    const trimmed = value.trim();
    if (NativeStyleNormalizer.#isUnknown(trimmed)) {
      return undefined;
    }
    return NativeTextStyleResolver.parsePixels(trimmed) ?? value;
  }

  static #readRatio(value: unknown): number | undefined {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : undefined;
    }
    const [width = "", height, ...rest] = String(value)
      .split("/")
      .map((part) => part.trim());
    const ratio =
      height === undefined || height.length === 0 ? Number(width) : Number(width) / Number(height);
    return rest.length === 0 && width.length > 0 && Number.isFinite(ratio) ? ratio : undefined;
  }

  static #readFlex(
    value: unknown,
    flow: NativeFlow | undefined,
  ): Readonly<Record<string, unknown>> {
    if (typeof value === "number") {
      return NativeFlowResolver.resolveFlex(value, flow);
    }
    const parts = String(value).trim().split(/\s+/);
    const [first = "", second, third] = parts;
    if (first === "none") {
      return { flexGrow: 0, flexShrink: 0 };
    }
    if (first === "auto") {
      return { flexGrow: 1, flexShrink: 1 };
    }
    if (second === undefined) {
      return NativeStyleNormalizer.#NUMBER.test(first)
        ? NativeFlowResolver.resolveFlex(Number(first), flow)
        : {};
    }
    const result: Record<string, unknown> = {};
    if (Number.isFinite(Number(first))) {
      result.flexGrow = Number(first);
    }
    const isShrink = NativeStyleNormalizer.#NUMBER.test(second);
    if (isShrink) {
      result.flexShrink = Number(second);
    }
    const basis = NativeStyleNormalizer.#readLength(isShrink ? third : second);
    if (basis !== undefined) {
      result.flexBasis = basis;
    }
    return result;
  }

  resolve(style: object): NormalizedNativeStyle {
    return NativeStyleNormalizer.normalize(style);
  }
}
