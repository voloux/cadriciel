import { CssVariableResolver } from "../utils/css_variable_resolver.js";

import type { CssTextStyle } from "../types/css_text_style.js";
import type { InheritedTextStyle } from "../types/inherited_text_style.js";

/** Turns CSS text styles into values React Native's `Text` accepts, and hands them down to content. */
export class NativeTextStyleResolver {
  static readonly DEFAULT_FONT_SIZE = 16;
  static readonly MAX_UNITLESS_LINE_HEIGHT = 4;
  /** Smaller line heights cut off the tops of letters on React Native. */
  static readonly MIN_LINE_HEIGHT_RATIO = 1.1;

  static readonly GENERIC_FONT_FAMILIES: ReadonlySet<string> = new Set([
    "sans-serif",
    "serif",
    "monospace",
    "system-ui",
    "-apple-system",
    "blinkmacsystemfont",
    "ui-sans-serif",
    "ui-serif",
    "ui-monospace",
    "ui-rounded",
    "cursive",
    "fantasy",
    "emoji",
    "math",
    "fangsong",
    "inherit",
    "initial",
    "unset",
  ]);

  static readonly TEXT_KEYS: ReadonlySet<string> = new Set([
    "color",
    "fontFamily",
    "fontSize",
    "fontStyle",
    "fontVariantNumeric",
    "fontWeight",
    "letterSpacing",
    "lineHeight",
    "textAlign",
    "textDecoration",
    "textTransform",
  ]);

  static readonly #PIXELS = /^(-?(?:\d*\.)?\d+)(?:px)?$/i;
  static readonly #EM = /^(-?(?:\d*\.)?\d+)em$/i;
  static readonly #REM = /^(-?(?:\d*\.)?\d+)rem$/i;
  static readonly #PERCENT = /^(-?(?:\d*\.)?\d+)%$/;
  /** Keywords that take a value from the parent. Leaving the style out does the same. */
  static readonly #INHERITING_KEYWORD = /^(?:inherit|initial|unset|currentcolor)$/i;

  /** The text part of a CSS style. `variables` holds the custom properties of the nearest surface. */
  static extract(
    style: CssTextStyle,
    direction: "ltr" | "rtl" = "ltr",
    variables?: Readonly<Record<string, string>>,
  ): Record<string, unknown> {
    const text: Record<string, unknown> = {};
    const ownFontSize = NativeTextStyleResolver.parsePixels(
      CssVariableResolver.resolve(style.fontSize, variables),
    );
    const fontSize = ownFontSize ?? NativeTextStyleResolver.DEFAULT_FONT_SIZE;
    // Web fades an underline in by coloring it; native has to add or remove the line itself.
    const decoration = style.textDecorationColor === "transparent" ? "none" : style.textDecoration;
    const values: ReadonlyArray<readonly [string, unknown]> = [
      ["color", NativeTextStyleResolver.#readKeyword(style.color, variables)],
      ["fontFamily", NativeTextStyleResolver.resolveFontFamily(style.fontFamily)],
      ["fontSize", ownFontSize],
      ["fontStyle", NativeTextStyleResolver.#readKeyword(style.fontStyle, variables)],
      [
        "fontVariant",
        style.fontVariantNumeric?.includes("tabular-nums") === true ? ["tabular-nums"] : undefined,
      ],
      ["fontWeight", NativeTextStyleResolver.resolveFontWeight(style.fontWeight)],
      ["letterSpacing", NativeTextStyleResolver.#resolveSpacing(style.letterSpacing, fontSize)],
      ["lineHeight", NativeTextStyleResolver.#resolveLineHeight(style.lineHeight, fontSize)],
      ["textAlign", NativeTextStyleResolver.#resolveAlignment(style.textAlign, direction)],
      [
        "textDecorationLine",
        style.textDecoration === undefined
          ? undefined
          : NativeTextStyleResolver.#resolveDecoration(String(decoration)),
      ],
      ["textTransform", NativeTextStyleResolver.#readKeyword(style.textTransform, variables)],
    ];
    for (const [key, value] of values) {
      if (value !== undefined) {
        text[key] = value;
      }
    }
    return text;
  }

  /** What the content of a container inherits: its own text style over the one from around it. */
  static inherit(
    parent: InheritedTextStyle | null,
    own: Readonly<Record<string, unknown>>,
  ): InheritedTextStyle {
    const fontSize = typeof own.fontSize === "number" ? own.fontSize : parent?.fontSize;
    return {
      color: typeof own.color === "string" ? own.color : parent?.color,
      fontFamily: typeof own.fontFamily === "string" ? own.fontFamily : parent?.fontFamily,
      fontSize,
      fontStyle: typeof own.fontStyle === "string" ? own.fontStyle : parent?.fontStyle,
      fontVariant: Array.isArray(own.fontVariant)
        ? own.fontVariant.map(String)
        : parent?.fontVariant,
      fontWeight:
        typeof own.fontWeight === "string" || typeof own.fontWeight === "number"
          ? own.fontWeight
          : parent?.fontWeight,
      lineHeight:
        typeof own.lineHeight === "number"
          ? own.lineHeight
          : NativeTextStyleResolver.#fittingLineHeight(parent?.lineHeight, fontSize),
      letterSpacing:
        typeof own.letterSpacing === "number" ? own.letterSpacing : parent?.letterSpacing,
      textAlign: typeof own.textAlign === "string" ? own.textAlign : parent?.textAlign,
      // An underline or a line through a container goes through all of its text.
      textDecorationLine:
        typeof own.textDecorationLine === "string"
          ? own.textDecorationLine
          : parent?.textDecorationLine,
      textTransform:
        typeof own.textTransform === "string" ? own.textTransform : parent?.textTransform,
      whiteSpace: typeof own.whiteSpace === "string" ? own.whiteSpace : parent?.whiteSpace,
    };
  }

  /**
   * The lines a text may take, `undefined` for any number. Text that must not wrap gets one line,
   * in which React Native ends it in an ellipsis.
   */
  static resolveLineLimit(
    numberOfLines: number | undefined,
    whiteSpace: string | undefined,
  ): number | undefined {
    return numberOfLines ?? (whiteSpace === "nowrap" ? 1 : undefined);
  }

  /** The style of a `Text` with its own style over the inherited one. */
  static merge(
    inherited: Readonly<Record<string, unknown>> | null | undefined,
    own: Readonly<Record<string, unknown>>,
  ): Record<string, unknown> {
    const merged: Record<string, unknown> = { ...inherited, ...own };
    if (own.fontSize !== undefined && own.lineHeight === undefined) {
      const lineHeight = NativeTextStyleResolver.#fittingLineHeight(
        merged.lineHeight,
        own.fontSize,
      );
      if (lineHeight === undefined) {
        delete merged.lineHeight;
      }
    }
    return merged;
  }

  /** The inherited text style as a style for `Text`. */
  static resolve(inherited: InheritedTextStyle | null): Record<string, unknown> | null {
    if (inherited === null) {
      return null;
    }
    const style: Record<string, unknown> = {};
    const values: ReadonlyArray<readonly [string, unknown]> = [
      ["color", inherited.color],
      ["fontFamily", NativeTextStyleResolver.resolveFontFamily(inherited.fontFamily)],
      ["fontSize", inherited.fontSize],
      ["fontStyle", inherited.fontStyle],
      ["fontVariant", inherited.fontVariant],
      ["fontWeight", NativeTextStyleResolver.resolveFontWeight(inherited.fontWeight)],
      ["lineHeight", inherited.lineHeight],
      ["letterSpacing", inherited.letterSpacing],
      ["textAlign", inherited.textAlign],
      ["textDecorationLine", inherited.textDecorationLine],
      ["textTransform", inherited.textTransform],
    ];
    for (const [key, value] of values) {
      if (value !== undefined) {
        style[key] = value;
      }
    }
    return style;
  }

  /** React Native takes one installed font, not a list, so this is the first real family in it. */
  static resolveFontFamily(stack: string | undefined): string | undefined {
    for (const candidate of (stack ?? "").split(",")) {
      const family = candidate
        .trim()
        .replaceAll(/^['"]|['"]$/g, "")
        .trim();
      if (
        family.length > 0 &&
        !NativeTextStyleResolver.GENERIC_FONT_FAMILIES.has(family.toLowerCase())
      ) {
        return family;
      }
    }
    return undefined;
  }

  /** React Native only knows the weights 100 to 900, in steps of 100. */
  static resolveFontWeight(value: number | string | undefined): string | undefined {
    if (value === undefined) {
      return undefined;
    }
    const weight = Number(value);
    return Number.isFinite(weight)
      ? String(Math.min(900, Math.max(100, Math.round(weight / 100) * 100)))
      : String(value);
  }

  /** Numbers, `px` and `rem` in pixels; `undefined` for every other value. */
  static parsePixels(value: unknown): number | undefined {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : undefined;
    }
    if (typeof value !== "string") {
      return undefined;
    }
    const trimmed = value.trim();
    const pixels = NativeTextStyleResolver.#PIXELS.exec(trimmed)?.[1];
    if (pixels !== undefined) {
      return Number(pixels);
    }
    const rems = NativeTextStyleResolver.#REM.exec(trimmed)?.[1];
    return rems === undefined
      ? undefined
      : Number(rems) * NativeTextStyleResolver.DEFAULT_FONT_SIZE;
  }

  static #readKeyword(
    raw: string | undefined,
    variables: Readonly<Record<string, string>> | undefined,
  ): string | undefined {
    const value = CssVariableResolver.resolve(raw, variables);
    return typeof value === "string" &&
      !NativeTextStyleResolver.#INHERITING_KEYWORD.test(value.trim())
      ? value
      : undefined;
  }

  static #resolveSpacing(value: number | string | undefined, fontSize: number): number | undefined {
    if (typeof value === "string") {
      const ems = NativeTextStyleResolver.#EM.exec(value.trim())?.[1];
      if (ems !== undefined) {
        return NativeTextStyleResolver.#round(Number(ems) * fontSize);
      }
    }
    return NativeTextStyleResolver.parsePixels(value);
  }

  static #resolveLineHeight(
    value: number | string | undefined,
    fontSize: number,
  ): number | undefined {
    if (typeof value === "string") {
      const trimmed = value.trim();
      const ems = NativeTextStyleResolver.#EM.exec(trimmed)?.[1];
      if (ems !== undefined) {
        return NativeTextStyleResolver.#round(Number(ems) * fontSize);
      }
      const percents = NativeTextStyleResolver.#PERCENT.exec(trimmed)?.[1];
      if (percents !== undefined) {
        return NativeTextStyleResolver.#round((Number(percents) / 100) * fontSize);
      }
      if (/[a-z]/iu.test(trimmed)) {
        return NativeTextStyleResolver.parsePixels(trimmed);
      }
    }
    const factor = NativeTextStyleResolver.parsePixels(value);
    return factor !== undefined &&
      factor > 0 &&
      factor <= NativeTextStyleResolver.MAX_UNITLESS_LINE_HEIGHT
      ? NativeTextStyleResolver.#round(factor * fontSize)
      : factor;
  }

  /** An inherited line height is in pixels, so it can be too small for larger text further in. */
  static #fittingLineHeight(lineHeight: unknown, fontSize: unknown): number | undefined {
    if (typeof lineHeight !== "number") {
      return undefined;
    }
    return typeof fontSize === "number" &&
      lineHeight < fontSize * NativeTextStyleResolver.MIN_LINE_HEIGHT_RATIO
      ? undefined
      : lineHeight;
  }

  /** React Native swaps left and right in a layout from right to left, so `left` is the start. */
  static #resolveAlignment(
    value: string | undefined,
    direction: "ltr" | "rtl",
  ): string | undefined {
    switch (value) {
      case "start": {
        return "left";
      }
      case "end": {
        return "right";
      }
      case "left": {
        return direction === "rtl" ? "right" : "left";
      }
      case "right": {
        return direction === "rtl" ? "left" : "right";
      }
      case "center":
      case "justify": {
        return value;
      }
      default: {
        return undefined;
      }
    }
  }

  static #resolveDecoration(value: string): string | undefined {
    const lines = ["underline", "line-through"].filter((line) => value.includes(line));
    if (lines.length > 0) {
      return lines.join(" ");
    }
    return value.trim() === "none" ? "none" : undefined;
  }

  static #round(value: number): number {
    return Math.round(value * 1000) / 1000;
  }
}
