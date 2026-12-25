import { BaseStyleResolver } from "./base_style_resolver.js";

import type { CSSProperties } from "react";

export class WebStyleNormalizer extends BaseStyleResolver<CSSProperties, CSSProperties> {
  static readonly #SHORTHAND_GROUPS: ReadonlyArray<readonly [string, readonly string[]]> = [
    ["borderWidth", ["borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"]],
    [
      "borderWidth",
      [
        "borderBlockStartWidth",
        "borderBlockEndWidth",
        "borderInlineStartWidth",
        "borderInlineEndWidth",
      ],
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
    ],
    ["gap", ["rowGap", "columnGap"]],
    ["overflow", ["overflowX", "overflowY"]],
    ["inset", ["top", "right", "bottom", "left"]],
    ["inset", ["insetBlockStart", "insetBlockEnd", "insetInlineStart", "insetInlineEnd"]],
    ["insetInline", ["insetInlineStart", "insetInlineEnd"]],
    ["insetBlock", ["insetBlockStart", "insetBlockEnd"]],
  ];

  /** Matches properties that take up space inside the box: any padding, and border widths. */
  static readonly #BOX_INSET_KEY =
    /^(?:padding|border(?:Top|Right|Bottom|Left|Block|Inline|BlockStart|BlockEnd|InlineStart|InlineEnd)?(?:Width)?$)/u;

  /**
   * Cleans a web style: drops `undefined` entries, expands shorthands that conflict with a
   * longhand, and sizes padded or bordered boxes with `border-box`.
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
      if (value !== undefined) {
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

    for (const [shorthand, longhands] of WebStyleNormalizer.#SHORTHAND_GROUPS) {
      WebStyleNormalizer.#expandGroup(out, shorthand, longhands);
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
    for (const longhand of longhands) {
      if (Reflect.get(target, longhand) === undefined) {
        Reflect.set(target, longhand, shorthandValue);
      }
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

    if (allVal !== undefined && hasPhysical) {
      Reflect.deleteProperty(target, prefix);
      if (blockVal !== undefined) {
        Reflect.deleteProperty(target, blockKey);
        if (Reflect.get(target, topKey) === undefined) {
          Reflect.set(target, topKey, blockVal);
        }
        if (Reflect.get(target, bottomKey) === undefined) {
          Reflect.set(target, bottomKey, blockVal);
        }
      }
      if (inlineVal !== undefined) {
        Reflect.deleteProperty(target, inlineKey);
        if (Reflect.get(target, leftKey) === undefined) {
          Reflect.set(target, leftKey, inlineVal);
        }
        if (Reflect.get(target, rightKey) === undefined) {
          Reflect.set(target, rightKey, inlineVal);
        }
      }
      for (const side of [topKey, rightKey, bottomKey, leftKey]) {
        if (Reflect.get(target, side) === undefined) {
          Reflect.set(target, side, allVal);
        }
      }
      return;
    }

    if (allVal !== undefined && (hasLogical || hasLogicalEdges)) {
      Reflect.deleteProperty(target, prefix);
      if (inlineVal === undefined && !hasLogicalEdges) {
        Reflect.set(target, inlineKey, allVal);
      } else if (inlineVal === undefined) {
        if (Reflect.get(target, inlineStartKey) === undefined) {
          Reflect.set(target, inlineStartKey, allVal);
        }
        if (Reflect.get(target, inlineEndKey) === undefined) {
          Reflect.set(target, inlineEndKey, allVal);
        }
      }
      if (blockVal === undefined && !hasLogicalEdges) {
        Reflect.set(target, blockKey, allVal);
      } else if (blockVal === undefined) {
        if (Reflect.get(target, blockStartKey) === undefined) {
          Reflect.set(target, blockStartKey, allVal);
        }
        if (Reflect.get(target, blockEndKey) === undefined) {
          Reflect.set(target, blockEndKey, allVal);
        }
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
