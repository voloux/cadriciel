import { CssValueReader } from "../utils/css_value_reader.js";
import { BaseStyleResolver } from "./base_style_resolver.js";

import type { CSSProperties } from "react";

export class WebStyleNormalizer extends BaseStyleResolver<CSSProperties, CSSProperties> {
  /** Where the logical sides, and corners, are in the order of a shorthand from left to right. */
  static readonly #LOGICAL_SIDES = [0, 2, 3, 1] as const;
  static readonly #LOGICAL_CORNERS = [0, 1, 3, 2] as const;

  /** Each shorthand with its longhands, and which of its values they get when not in this order. */
  static readonly #SHORTHAND_GROUPS: ReadonlyArray<
    readonly [string, readonly string[], (readonly number[])?]
  > = [
    ["borderWidth", ["borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"]],
    [
      "borderWidth",
      [
        "borderBlockStartWidth",
        "borderBlockEndWidth",
        "borderInlineStartWidth",
        "borderInlineEndWidth",
      ],
      WebStyleNormalizer.#LOGICAL_SIDES,
    ],
    ["borderStyle", ["borderTopStyle", "borderRightStyle", "borderBottomStyle", "borderLeftStyle"]],
    [
      "borderStyle",
      [
        "borderBlockStartStyle",
        "borderBlockEndStyle",
        "borderInlineStartStyle",
        "borderInlineEndStyle",
      ],
      WebStyleNormalizer.#LOGICAL_SIDES,
    ],
    ["borderColor", ["borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor"]],
    [
      "borderColor",
      [
        "borderBlockStartColor",
        "borderBlockEndColor",
        "borderInlineStartColor",
        "borderInlineEndColor",
      ],
      WebStyleNormalizer.#LOGICAL_SIDES,
    ],
    [
      "borderRadius",
      [
        "borderTopLeftRadius",
        "borderTopRightRadius",
        "borderBottomRightRadius",
        "borderBottomLeftRadius",
      ],
    ],
    [
      "borderRadius",
      [
        "borderStartStartRadius",
        "borderStartEndRadius",
        "borderEndStartRadius",
        "borderEndEndRadius",
      ],
      WebStyleNormalizer.#LOGICAL_CORNERS,
    ],
    ["gap", ["rowGap", "columnGap"]],
    ["overflow", ["overflowX", "overflowY"]],
    ["inset", ["top", "right", "bottom", "left"]],
    [
      "inset",
      ["insetBlockStart", "insetBlockEnd", "insetInlineStart", "insetInlineEnd"],
      WebStyleNormalizer.#LOGICAL_SIDES,
    ],
    ["insetInline", ["insetInlineStart", "insetInlineEnd"]],
    ["insetBlock", ["insetBlockStart", "insetBlockEnd"]],
  ];

  /** Matches properties that take up space inside the box: any padding, and border widths. */
  static readonly #BOX_INSET_KEY =
    /^(?:padding|border(?:Top|Right|Bottom|Left|Block|Inline|BlockStart|BlockEnd|InlineStart|InlineEnd)?(?:Width)?$)/u;

  /**
   * Cleans a web style: drops `undefined` entries and what only React Native needs, expands
   * shorthands that conflict with a longhand, and sizes padded or bordered boxes with
   * `border-box`.
   *
   * React Native always lays out with `border-box`, so a web box using the browser's `content-box`
   * default would grow past the size it was given (`width: "100%"` plus padding overflows its
   * parent). An explicit `boxSizing` is kept.
   */
  static normalize(style: CSSProperties): CSSProperties {
    const out: CSSProperties = {};
    let hasKey = false;
    let hasBoxInset = false;

    for (const [key, value] of Object.entries(style)) {
      if (value !== undefined && key !== "minContentWidth") {
        Reflect.set(out, key, value);
        hasKey = true;
        hasBoxInset ||= WebStyleNormalizer.#BOX_INSET_KEY.test(key);
      }
    }

    if (!hasKey) {
      return out;
    }

    if (hasBoxInset && out.boxSizing === undefined) {
      out.boxSizing = "border-box";
    }

    if (out.userSelect !== undefined && out.WebkitUserSelect === undefined) {
      // Safari only knows the prefixed property.
      Reflect.set(out, "WebkitUserSelect", out.userSelect);
    }

    for (const [shorthand, longhands, order] of WebStyleNormalizer.#SHORTHAND_GROUPS) {
      WebStyleNormalizer.#expandGroup(out, shorthand, longhands, order);
    }

    WebStyleNormalizer.#expandBoxSpacing(out, "padding");
    WebStyleNormalizer.#expandBoxSpacing(out, "margin");
    WebStyleNormalizer.#expandBorderShorthand(out);

    return out;
  }

  static #expandGroup(
    target: CSSProperties,
    shorthand: string,
    longhands: readonly string[],
    order: readonly number[] = [0, 1, 2, 3],
  ): void {
    const shorthandValue: unknown = Reflect.get(target, shorthand);
    if (shorthandValue === undefined) {
      return;
    }

    let hasConflict = false;
    for (const longhand of longhands) {
      if (Reflect.get(target, longhand) !== undefined) {
        hasConflict = true;
        break;
      }
    }

    if (!hasConflict) {
      return;
    }

    Reflect.deleteProperty(target, shorthand);
    const values = CssValueReader.readSides(shorthandValue);
    for (const [index, longhand] of longhands.entries()) {
      WebStyleNormalizer.#setUnlessGiven(target, longhand, values[order[index] ?? 0]);
    }
  }

  static #setUnlessGiven(target: CSSProperties, key: string, value: unknown): void {
    if (Reflect.get(target, key) === undefined) {
      Reflect.set(target, key, value);
    }
  }

  static #expandBoxSpacing(target: CSSProperties, prefix: "padding" | "margin"): void {
    const topKey = `${prefix}Top`;
    const rightKey = `${prefix}Right`;
    const bottomKey = `${prefix}Bottom`;
    const leftKey = `${prefix}Left`;
    const inlineKey = `${prefix}Inline`;
    const blockKey = `${prefix}Block`;
    const inlineStartKey = `${prefix}InlineStart`;
    const inlineEndKey = `${prefix}InlineEnd`;
    const blockStartKey = `${prefix}BlockStart`;
    const blockEndKey = `${prefix}BlockEnd`;

    const allVal: unknown = Reflect.get(target, prefix);
    const inlineVal: unknown = Reflect.get(target, inlineKey);
    const blockVal: unknown = Reflect.get(target, blockKey);

    const hasPhysical =
      Reflect.get(target, topKey) !== undefined ||
      Reflect.get(target, rightKey) !== undefined ||
      Reflect.get(target, bottomKey) !== undefined ||
      Reflect.get(target, leftKey) !== undefined;
    const hasLogical = inlineVal !== undefined || blockVal !== undefined;
    const hasLogicalEdges =
      Reflect.get(target, inlineStartKey) !== undefined ||
      Reflect.get(target, inlineEndKey) !== undefined ||
      Reflect.get(target, blockStartKey) !== undefined ||
      Reflect.get(target, blockEndKey) !== undefined;

    const [top, right, bottom, left] = CssValueReader.readSides(allVal);
    if (allVal !== undefined && hasPhysical) {
      Reflect.deleteProperty(target, prefix);
      if (blockVal !== undefined) {
        const [blockStart, blockEnd] = CssValueReader.readSides(blockVal);
        Reflect.deleteProperty(target, blockKey);
        WebStyleNormalizer.#setUnlessGiven(target, topKey, blockStart);
        WebStyleNormalizer.#setUnlessGiven(target, bottomKey, blockEnd);
      }
      if (inlineVal !== undefined) {
        const [inlineStart, inlineEnd] = CssValueReader.readSides(inlineVal);
        Reflect.deleteProperty(target, inlineKey);
        WebStyleNormalizer.#setUnlessGiven(target, leftKey, inlineStart);
        WebStyleNormalizer.#setUnlessGiven(target, rightKey, inlineEnd);
      }
      WebStyleNormalizer.#setUnlessGiven(target, topKey, top);
      WebStyleNormalizer.#setUnlessGiven(target, rightKey, right);
      WebStyleNormalizer.#setUnlessGiven(target, bottomKey, bottom);
      WebStyleNormalizer.#setUnlessGiven(target, leftKey, left);
      return;
    }

    if (allVal !== undefined && (hasLogical || hasLogicalEdges)) {
      Reflect.deleteProperty(target, prefix);
      if (inlineVal === undefined && !hasLogicalEdges && left === right) {
        Reflect.set(target, inlineKey, left);
      } else if (inlineVal === undefined) {
        WebStyleNormalizer.#setUnlessGiven(target, inlineStartKey, left);
        WebStyleNormalizer.#setUnlessGiven(target, inlineEndKey, right);
      }
      if (blockVal === undefined && !hasLogicalEdges && top === bottom) {
        Reflect.set(target, blockKey, top);
      } else if (blockVal === undefined) {
        WebStyleNormalizer.#setUnlessGiven(target, blockStartKey, top);
        WebStyleNormalizer.#setUnlessGiven(target, blockEndKey, bottom);
      }
    }

    WebStyleNormalizer.#expandGroup(target, inlineKey, [inlineStartKey, inlineEndKey]);
    WebStyleNormalizer.#expandGroup(target, blockKey, [blockStartKey, blockEndKey]);
  }

  static #expandBorderShorthand(target: CSSProperties): void {
    const borderVal: unknown = Reflect.get(target, "border");
    if (borderVal !== "none" && borderVal !== 0) {
      return;
    }

    const borderKeys = [
      "borderWidth",
      "borderStyle",
      "borderColor",
      "borderTopWidth",
      "borderRightWidth",
      "borderBottomWidth",
      "borderLeftWidth",
      "borderTopStyle",
      "borderRightStyle",
      "borderBottomStyle",
      "borderLeftStyle",
      "borderTopColor",
      "borderRightColor",
      "borderBottomColor",
      "borderLeftColor",
      "borderInlineStartWidth",
      "borderInlineEndWidth",
      "borderBlockStartWidth",
      "borderBlockEndWidth",
      "borderInlineStartStyle",
      "borderInlineEndStyle",
      "borderBlockStartStyle",
      "borderBlockEndStyle",
      "borderInlineStartColor",
      "borderInlineEndColor",
      "borderBlockStartColor",
      "borderBlockEndColor",
    ];
    const hasConflict = borderKeys.some((key) => Reflect.get(target, key) !== undefined);
    if (!hasConflict) {
      return;
    }

    Reflect.deleteProperty(target, "border");
    if (Reflect.get(target, "borderWidth") === undefined) {
      for (const key of [
        "borderTopWidth",
        "borderRightWidth",
        "borderBottomWidth",
        "borderLeftWidth",
      ]) {
        if (Reflect.get(target, key) === undefined) {
          Reflect.set(target, key, 0);
        }
      }
    }
    if (Reflect.get(target, "borderStyle") === undefined) {
      for (const key of [
        "borderTopStyle",
        "borderRightStyle",
        "borderBottomStyle",
        "borderLeftStyle",
      ]) {
        if (Reflect.get(target, key) === undefined) {
          Reflect.set(target, key, "none");
        }
      }
    }
  }

  resolve(input: CSSProperties): CSSProperties {
    return WebStyleNormalizer.normalize(input);
  }
}
