import { CssValueReader } from "../utils/css_value_reader.js";
import { StyleCascade } from "../utils/style_cascade.js";
import { BaseStyleResolver } from "./base_style_resolver.js";

import type { CSSProperties } from "react";

import type { StyleSideGroup } from "../types/style_side_group.js";

export class WebStyleNormalizer extends BaseStyleResolver<CSSProperties, CSSProperties> {
  static readonly #SIDE_GROUPS: readonly StyleSideGroup[] = [
    WebStyleNormalizer.#nameSides("padding", "padding", ""),
    WebStyleNormalizer.#nameSides("margin", "margin", ""),
    WebStyleNormalizer.#nameSides("borderWidth", "border", "Width"),
    WebStyleNormalizer.#nameSides("borderStyle", "border", "Style"),
    WebStyleNormalizer.#nameSides("borderColor", "border", "Color"),
    {
      shorthand: "inset",
      pairs: [
        {
          shorthand: "insetBlock",
          physical: ["top", "bottom"],
          logical: ["insetBlockStart", "insetBlockEnd"],
          isMirrored: false,
          positions: [0, 2],
        },
        {
          shorthand: "insetInline",
          physical: ["left", "right"],
          logical: ["insetInlineStart", "insetInlineEnd"],
          isMirrored: true,
          positions: [3, 1],
        },
      ],
    },
    {
      shorthand: "borderRadius",
      pairs: [
        {
          physical: ["borderTopLeftRadius", "borderTopRightRadius"],
          logical: ["borderStartStartRadius", "borderStartEndRadius"],
          isMirrored: true,
          positions: [0, 1],
        },
        {
          physical: ["borderBottomLeftRadius", "borderBottomRightRadius"],
          logical: ["borderEndStartRadius", "borderEndEndRadius"],
          isMirrored: true,
          positions: [3, 2],
        },
      ],
    },
  ];

  /** Matches properties that take up space inside the box: any padding, and border widths. */
  static readonly #BOX_INSET_KEY =
    /^(?:padding|border(?:Top|Right|Bottom|Left|Block|Inline|BlockStart|BlockEnd|InlineStart|InlineEnd)?(?:Width)?$)/u;

  static readonly #BORDER_KEY =
    /^border(?:Top|Right|Bottom|Left|(?:Block|Inline)(?:Start|End)?)?(?:Width|Style|Color)$/u;

  /**
   * Cleans a web style: drops `undefined` entries, parts that a later shorthand replaces, and what
   * only React Native needs, expands shorthands that conflict with a longhand, and sizes padded or
   * bordered boxes with `border-box`.
   *
   * React Native always lays out with `border-box`, so a web box using the browser's `content-box`
   * default would grow past the size it was given (`width: "100%"` plus padding overflows its
   * parent). An explicit `boxSizing` is kept.
   */
  static normalize(style: CSSProperties): CSSProperties {
    const { minContentWidth: _nativeOnly, ...entries } = StyleCascade.read(style);
    const out: CSSProperties = entries;
    const keys = Object.keys(entries);
    if (keys.length === 0) {
      return out;
    }

    if (
      out.boxSizing === undefined &&
      keys.some((key) => WebStyleNormalizer.#BOX_INSET_KEY.test(key))
    ) {
      out.boxSizing = "border-box";
    }

    if (out.userSelect !== undefined && out.WebkitUserSelect === undefined) {
      // Safari only knows the prefixed property.
      Reflect.set(out, "WebkitUserSelect", out.userSelect);
    }

    WebStyleNormalizer.#expandBorderShorthand(out);
    const fills: CSSProperties = {};
    for (const group of WebStyleNormalizer.#SIDE_GROUPS) {
      WebStyleNormalizer.#expandSides(out, fills, group);
    }
    WebStyleNormalizer.#expandPair(out, "gap", ["rowGap", "columnGap"]);
    WebStyleNormalizer.#expandPair(out, "overflow", ["overflowX", "overflowY"]);

    // Fills stand first: left or start may be the same side, and what is given has to win.
    return Object.keys(fills).length === 0 ? out : { ...fills, ...out };
  }

  /**
   * `style` on top of `base`. A key of both stands where `style` has it: at its old place, a
   * shorthand such as `borderWidth` would lose to a side that `base` gives after it. Entries that
   * are `undefined` change nothing.
   */
  static layer(base: object, style: object): Record<string, unknown> {
    const out: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(style)) {
      if (value !== undefined) {
        Reflect.deleteProperty(out, key);
        out[key] = value;
      }
    }
    return out;
  }

  /**
   * The padding on the top, right, bottom, and left of a box, whatever names a style gives them.
   * Sides that it does not mention are `undefined`.
   */
  static readPadding(
    style: CSSProperties,
    direction: "ltr" | "rtl" = "ltr",
  ): readonly [unknown, unknown, unknown, unknown] {
    const [start, end] = direction === "rtl" ? ([1, 3] as const) : ([3, 1] as const);
    const positions: Readonly<Record<string, readonly number[]>> = {
      padding: [0, 1, 2, 3],
      paddingBlock: [0, 2],
      paddingBlockEnd: [2],
      paddingBlockStart: [0],
      paddingBottom: [2],
      paddingInline: [start, end],
      paddingInlineEnd: [end],
      paddingInlineStart: [start],
      paddingLeft: [3],
      paddingRight: [1],
      paddingTop: [0],
    };
    const sides: [unknown, unknown, unknown, unknown] = [
      undefined,
      undefined,
      undefined,
      undefined,
    ];
    for (const [key, value] of Object.entries(style)) {
      if (value !== undefined) {
        const values = CssValueReader.readSides(value);
        for (const [index, position] of (positions[key] ?? []).entries()) {
          sides[position] = values[index];
        }
      }
    }
    return sides;
  }

  static #nameSides(shorthand: string, prefix: string, suffix: string): StyleSideGroup {
    return {
      shorthand,
      pairs: [
        {
          shorthand: `${prefix}Block${suffix}`,
          physical: [`${prefix}Top${suffix}`, `${prefix}Bottom${suffix}`],
          logical: [`${prefix}BlockStart${suffix}`, `${prefix}BlockEnd${suffix}`],
          isMirrored: false,
          positions: [0, 2],
        },
        {
          shorthand: `${prefix}Inline${suffix}`,
          physical: [`${prefix}Left${suffix}`, `${prefix}Right${suffix}`],
          logical: [`${prefix}InlineStart${suffix}`, `${prefix}InlineEnd${suffix}`],
          isMirrored: true,
          positions: [3, 1],
        },
      ],
    };
  }

  static #hasAny(target: CSSProperties, keys: readonly string[]): boolean {
    return keys.some((key) => Reflect.get(target, key) !== undefined);
  }

  static #expandPair(
    target: CSSProperties,
    shorthand: string,
    longhands: readonly [string, string],
  ): void {
    const value: unknown = Reflect.get(target, shorthand);
    if (value === undefined || !WebStyleNormalizer.#hasAny(target, longhands)) {
      return;
    }
    Reflect.deleteProperty(target, shorthand);
    const [first, second] = CssValueReader.readSides(value);
    WebStyleNormalizer.#setUnlessGiven(target, longhands[0], first);
    WebStyleNormalizer.#setUnlessGiven(target, longhands[1], second);
  }

  /**
   * Takes shorthands apart where some of their sides are given as well, and puts what is left of
   * them into `fills`.
   */
  static #expandSides(
    target: CSSProperties,
    fills: CSSProperties,
    { shorthand, pairs }: StyleSideGroup,
  ): void {
    const all: unknown = Reflect.get(target, shorthand);
    const isExpanded =
      all !== undefined &&
      pairs.some(
        (pair) =>
          (pair.shorthand !== undefined && WebStyleNormalizer.#hasAny(target, [pair.shorthand])) ||
          WebStyleNormalizer.#hasAny(target, pair.physical) ||
          WebStyleNormalizer.#hasAny(target, pair.logical),
      );
    if (isExpanded) {
      Reflect.deleteProperty(target, shorthand);
    }

    for (const { shorthand: pairShorthand, physical, logical, isMirrored, positions } of pairs) {
      const both: unknown =
        pairShorthand === undefined ? undefined : Reflect.get(target, pairShorthand);
      const hasPhysical = WebStyleNormalizer.#hasAny(target, physical);
      const hasLogical = WebStyleNormalizer.#hasAny(target, logical);
      const isSplit = both === undefined ? isExpanded : hasPhysical || hasLogical;
      if (!isSplit) {
        continue;
      }
      const sides = CssValueReader.readSides(both ?? all);
      const values =
        both === undefined ? ([sides[positions[0]], sides[positions[1]]] as const) : sides;
      if (pairShorthand !== undefined) {
        Reflect.deleteProperty(target, pairShorthand);
      }

      // The names of what is given, unless only the shorthand's own say which side is meant.
      const isEitherName = !isMirrored || values[0] === values[1];
      const isLogical =
        isEitherName && !(hasPhysical && hasLogical) ? hasLogical : both !== undefined;
      for (const index of [0, 1] as const) {
        const name = isLogical ? logical[index] : physical[index];
        if (
          !WebStyleNormalizer.#hasAny(
            target,
            isMirrored ? [name] : [physical[index], logical[index]],
          )
        ) {
          Reflect.set(fills, name, values[index]);
        }
      }
    }
  }

  static #setUnlessGiven(target: CSSProperties, key: string, value: unknown): void {
    if (Reflect.get(target, key) === undefined) {
      Reflect.set(target, key, value);
    }
  }

  /** Takes `border: "none"` apart where single borders are given as well. */
  static #expandBorderShorthand(target: CSSProperties): void {
    const border: unknown = Reflect.get(target, "border");
    if (
      (border === "none" || border === 0) &&
      Object.keys(target).some((key) => WebStyleNormalizer.#BORDER_KEY.test(key))
    ) {
      Reflect.deleteProperty(target, "border");
      WebStyleNormalizer.#setUnlessGiven(target, "borderWidth", 0);
      WebStyleNormalizer.#setUnlessGiven(target, "borderStyle", "none");
    }
  }

  resolve(input: CSSProperties): CSSProperties {
    return WebStyleNormalizer.normalize(input);
  }
}
