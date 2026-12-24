import { CssVariableResolver } from "@voloux/ui/surface";

import type { InheritedTextStyle } from "@voloux/ui/surface";

import type { NormalizedNativeViewStyle } from "../types/normalized_native_view_style.js";
import type { PrimitiveStyle } from "../types/primitive_style.js";

export class NativeStyleNormalizerController {
  static readonly DEFAULT_FONT_SIZE = 16;
  static readonly MAX_UNITLESS_LINE_HEIGHT = 4;

  static readonly GENERIC_FONT_FAMILIES = new Set([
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

  static readonly STRIPPED_WEB_KEYS = new Set([
    "cursor",
    "outline",
    "outlineWidth",
    "outlineStyle",
    "outlineOffset",
    "maskComposite",
    "WebkitMaskComposite",
    "WebkitBoxDecorationBreak",
    "WebkitAppRegion",
    "boxSizing",
    "userSelect",
    "touchAction",
    "scrollbarWidth",
    "whiteSpace",
    "wordBreak",
    "textOverflow",
    "fontOpticalSizing",
    "backdropFilter",
    "WebkitBackdropFilter",
    "listStyle",
    "filter",
    "colorScheme",
    "objectFit",
    "animation",
    "animationDelay",
    "animationFillMode",
    "animationPlayState",
    "transition",
    "backgroundImage",
    "backgroundPosition",
    "backgroundRepeat",
    "backgroundSize",
    "borderInlineEndStyle",
    "borderInlineStartStyle",
    "borderBlockStartStyle",
    "borderBlockEndStyle",
    "borderTopStyle",
    "borderBottomStyle",
    "borderLeftStyle",
    "borderRightStyle",
    "boxShadow",
    "clipPath",
    "containerType",
    "containerName",
    "fieldSizing",
    "anchorName",
    "positionAnchor",
    "positionTryFallbacks",
    "interpolateSize",
    "gridTemplateColumns",
    "gridTemplateRows",
    "gridColumn",
    "gridRow",
    "gridAutoFlow",
    "justifyItems",
    "justifySelf",
    "perspective",
    "scrollBehavior",
    "transformOrigin",
    "verticalAlign",
    "willChange",
    "order",
    "overflowX",
    "overflowY",
    "maskImage",
    "WebkitMaskImage",
    "resize",
    "textWrap",
    "textDecorationColor",
    "textDecorationThickness",
    "textUnderlineOffset",
    "boxDecorationBreak",
  ]);

  static readonly LOGICAL_KEY_MAP: Readonly<Record<string, string>> = {
    paddingInline: "paddingHorizontal",
    paddingBlock: "paddingVertical",
    paddingBlockStart: "paddingTop",
    paddingBlockEnd: "paddingBottom",
    marginInline: "marginHorizontal",
    marginBlock: "marginVertical",
    marginBlockStart: "marginTop",
    marginBlockEnd: "marginBottom",
    insetInlineStart: "start",
    insetInlineEnd: "end",
    insetBlockStart: "top",
    insetBlockEnd: "bottom",
    paddingInlineStart: "paddingStart",
    paddingInlineEnd: "paddingEnd",
    marginInlineStart: "marginStart",
    marginInlineEnd: "marginEnd",
    borderInlineStartWidth: "borderStartWidth",
    borderInlineEndWidth: "borderEndWidth",
    borderBlockStartWidth: "borderTopWidth",
    borderBlockEndWidth: "borderBottomWidth",
    borderInlineStartColor: "borderStartColor",
    borderInlineEndColor: "borderEndColor",
    borderBlockStartColor: "borderTopColor",
    borderBlockEndColor: "borderBottomColor",
    borderStartStartRadius: "borderTopStartRadius",
    borderStartEndRadius: "borderTopEndRadius",
    borderEndStartRadius: "borderBottomStartRadius",
    borderEndEndRadius: "borderBottomEndRadius",
  };

  static readonly PX_REGEX = /^(-?\d+(?:\.\d+)?)px$/i;
  static readonly EM_REGEX = /^(-?\d+(?:\.\d+)?)em$/i;
  static readonly NUMERIC_REGEX = /^-?\d+(?:\.\d+)?$/;
  static readonly PERCENT_REGEX = /^(-?\d+(?:\.\d+)?)%$/;
  static readonly TRANSFORM_FN_REGEX = /([a-zA-Z0-9]+)\(([^)]+)\)/g;
  static readonly VIEWPORT_UNIT_REGEX = /^-?\d+(?:\.\d+)?(?:[dsl]?vh|[dsl]?vw|vmin|vmax)$/i;
  static readonly CSS_MATH_FN_REGEX = /^(?:calc|min|max|clamp)\(/i;
  static readonly REM_REGEX = /^(-?\d+(?:\.\d+)?)rem$/i;
  /** Yoga knows `max-content` and `fit-content`, but neither `min-content` nor font-relative units. */
  static readonly UNKNOWN_LENGTH_REGEX = /^(?:min-content|-?\d+(?:\.\d+)?(?:ch|em|ex|cap|ic|lh))$/i;

  /** `variables` holds the custom properties of the nearest surface (`useSurfaceVariables`). */
  static normalizeViewStyle(
    style: PrimitiveStyle | undefined,
    direction: "ltr" | "rtl" = "ltr",
    variables?: Readonly<Record<string, string>>,
  ): NormalizedNativeViewStyle {
    const viewStyle: Record<string, unknown> = {};
    const extractedTextStyle: Record<string, unknown> = {};

    if (style === undefined) {
      return { viewStyle, extractedTextStyle };
    }

    const parsedFontSize =
      style.fontSize !== undefined
        ? NativeStyleNormalizerController.#parseNumericPx(style.fontSize)
        : undefined;
    const resolvedFontSize = parsedFontSize ?? NativeStyleNormalizerController.DEFAULT_FONT_SIZE;

    if (style.inset !== undefined) {
      const insetVal = NativeStyleNormalizerController.#normalizeDimension(style.inset);
      if (insetVal !== undefined) {
        if (style.top === undefined) {
          viewStyle.top = insetVal;
        }
        if (style.right === undefined) {
          viewStyle.right = insetVal;
        }
        if (style.bottom === undefined) {
          viewStyle.bottom = insetVal;
        }
        if (style.left === undefined) {
          viewStyle.left = insetVal;
        }
      }
    }

    if (style.insetInline !== undefined) {
      const insetInlineVal = NativeStyleNormalizerController.#normalizeDimension(style.insetInline);
      if (insetInlineVal !== undefined) {
        if (style.insetInlineStart === undefined) {
          viewStyle.start = insetInlineVal;
        }
        if (style.insetInlineEnd === undefined) {
          viewStyle.end = insetInlineVal;
        }
      }
    }

    if (style.insetBlock !== undefined) {
      const insetBlockVal = NativeStyleNormalizerController.#normalizeDimension(style.insetBlock);
      if (insetBlockVal !== undefined) {
        if (style.insetBlockStart === undefined && style.top === undefined) {
          viewStyle.top = insetBlockVal;
        }
        if (style.insetBlockEnd === undefined && style.bottom === undefined) {
          viewStyle.bottom = insetBlockVal;
        }
      }
    }

    for (const [key, rawValue] of Object.entries(style)) {
      const value = CssVariableResolver.resolve(rawValue, variables);
      if (
        value === undefined ||
        key === "inset" ||
        key === "insetInline" ||
        key === "insetBlock" ||
        NativeStyleNormalizerController.STRIPPED_WEB_KEYS.has(key)
      ) {
        continue;
      }

      if (key === "display") {
        if (value === "none") {
          viewStyle.display = "none";
        } else {
          viewStyle.display = "flex";
          if ((value === "flex" || value === "inline-flex") && style.flexDirection === undefined) {
            viewStyle.flexDirection = "row";
          }
        }
        continue;
      }

      if (key === "position") {
        if (value === "fixed") {
          viewStyle.position = "absolute";
        } else if (value === "sticky" || value === "static") {
          viewStyle.position = "relative";
        } else {
          viewStyle.position = value;
        }
        continue;
      }

      if (key === "overflow") {
        viewStyle.overflow = value === "auto" ? "scroll" : value;
        continue;
      }

      if (key === "borderStyle") {
        if (value !== "none") {
          viewStyle.borderStyle = value;
        }
        continue;
      }

      if (key === "visibility") {
        if (value === "hidden") {
          viewStyle.opacity = 0;
        }
        continue;
      }

      if (key === "aspectRatio" && (typeof value === "number" || typeof value === "string")) {
        const ratio = NativeStyleNormalizerController.#normalizeAspectRatio(value);
        if (ratio !== undefined) {
          viewStyle.aspectRatio = ratio;
        }
        continue;
      }

      if (key === "flex" && (typeof value === "number" || typeof value === "string")) {
        Object.assign(viewStyle, NativeStyleNormalizerController.#normalizeFlexShorthand(value));
        continue;
      }

      if (key === "transform" && typeof value === "string") {
        const parsed = NativeStyleNormalizerController.#normalizeTransform(value);
        if (parsed !== undefined) {
          viewStyle.transform = parsed;
        }
        continue;
      }

      if (key === "color" && typeof value === "string") {
        if (value !== "inherit") {
          extractedTextStyle.color = value;
        }
        continue;
      }

      if (key === "fontFamily" && typeof value === "string") {
        const normalized = NativeStyleNormalizerController.#normalizeFontFamily(value);
        if (normalized !== undefined) {
          extractedTextStyle.fontFamily = normalized;
        }
        continue;
      }

      if (key === "fontSize" && (typeof value === "number" || typeof value === "string")) {
        if (parsedFontSize !== undefined) {
          extractedTextStyle.fontSize = parsedFontSize;
        }
        continue;
      }

      if (key === "fontWeight" && (typeof value === "number" || typeof value === "string")) {
        extractedTextStyle.fontWeight = NativeStyleNormalizerController.#normalizeFontWeight(value);
        continue;
      }

      if (key === "fontStyle" && typeof value === "string") {
        extractedTextStyle.fontStyle = value;
        continue;
      }

      if (key === "lineHeight" && (typeof value === "number" || typeof value === "string")) {
        const normalized = NativeStyleNormalizerController.#normalizeLineHeight(
          value,
          resolvedFontSize,
        );
        if (normalized !== undefined) {
          extractedTextStyle.lineHeight = normalized;
        }
        continue;
      }

      if (key === "letterSpacing" && (typeof value === "number" || typeof value === "string")) {
        const normalized = NativeStyleNormalizerController.#normalizeLetterSpacing(
          value,
          resolvedFontSize,
        );
        if (normalized !== undefined) {
          extractedTextStyle.letterSpacing = normalized;
        }
        continue;
      }

      if (key === "textAlign") {
        const normalized = NativeStyleNormalizerController.#normalizeTextAlign(
          style.textAlign,
          direction,
        );
        if (normalized !== undefined) {
          extractedTextStyle.textAlign = normalized;
        }
        continue;
      }

      if (key === "textDecoration" && typeof value === "string") {
        // Web fades an underline in by coloring it; native has to add or remove the line itself.
        const isInvisible = style.textDecorationColor === "transparent";
        const normalized = NativeStyleNormalizerController.#normalizeTextDecoration(
          isInvisible ? "none" : value,
        );
        if (normalized !== undefined) {
          extractedTextStyle.textDecorationLine = normalized;
        }
        continue;
      }

      if (key === "textTransform" && typeof value === "string") {
        extractedTextStyle.textTransform = value;
        continue;
      }

      if (key === "fontVariantNumeric" && typeof value === "string") {
        if (value.includes("tabular-nums")) {
          extractedTextStyle.fontVariant = ["tabular-nums"];
        }
        continue;
      }

      const mappedKey = NativeStyleNormalizerController.LOGICAL_KEY_MAP[key] ?? key;
      const normalizedValue = NativeStyleNormalizerController.#normalizeDimension(value);
      if (normalizedValue !== undefined) {
        viewStyle[mappedKey] = normalizedValue;
      }
    }

    return { viewStyle, extractedTextStyle };
  }

  static normalizeTextStyle(
    style: PrimitiveStyle | undefined,
    inherited?: Record<string, unknown> | null,
  ): Record<string, unknown> {
    const base: Record<string, unknown> =
      inherited !== null && inherited !== undefined ? { ...inherited } : {};

    if (style === undefined) {
      return base;
    }

    const inheritedFontSize = typeof base.fontSize === "number" ? base.fontSize : undefined;
    const effectiveStyle: PrimitiveStyle =
      style.fontSize === undefined && inheritedFontSize !== undefined
        ? { ...style, fontSize: inheritedFontSize }
        : style;

    const { viewStyle, extractedTextStyle } =
      NativeStyleNormalizerController.normalizeViewStyle(effectiveStyle);

    return { ...base, ...viewStyle, ...extractedTextStyle };
  }

  static mergeInheritedTextStyle(
    parent: InheritedTextStyle | null,
    extracted: Record<string, unknown>,
  ): InheritedTextStyle {
    return {
      color: typeof extracted.color === "string" ? extracted.color : parent?.color,
      fontFamily:
        typeof extracted.fontFamily === "string" ? extracted.fontFamily : parent?.fontFamily,
      fontSize: typeof extracted.fontSize === "number" ? extracted.fontSize : parent?.fontSize,
      fontWeight:
        typeof extracted.fontWeight === "string" || typeof extracted.fontWeight === "number"
          ? extracted.fontWeight
          : parent?.fontWeight,
      lineHeight:
        typeof extracted.lineHeight === "number" ? extracted.lineHeight : parent?.lineHeight,
      letterSpacing:
        typeof extracted.letterSpacing === "number"
          ? extracted.letterSpacing
          : parent?.letterSpacing,
    };
  }

  static inheritedToRecord(inherited: InheritedTextStyle | null): Record<string, unknown> | null {
    if (inherited === null) {
      return null;
    }
    const record: Record<string, unknown> = {};
    if (inherited.color !== undefined) {
      record.color = inherited.color;
    }
    const fontFamily =
      inherited.fontFamily === undefined
        ? undefined
        : NativeStyleNormalizerController.#normalizeFontFamily(inherited.fontFamily);
    if (fontFamily !== undefined) {
      record.fontFamily = fontFamily;
    }
    if (inherited.fontSize !== undefined) {
      record.fontSize = inherited.fontSize;
    }
    if (inherited.fontWeight !== undefined) {
      record.fontWeight = NativeStyleNormalizerController.#normalizeFontWeight(
        inherited.fontWeight,
      );
    }
    if (inherited.lineHeight !== undefined) {
      record.lineHeight = inherited.lineHeight;
    }
    if (inherited.letterSpacing !== undefined) {
      record.letterSpacing = inherited.letterSpacing;
    }
    return record;
  }

  static #isUnsupportedCssDimension(value: string): boolean {
    const trimmed = value.trim();
    return (
      NativeStyleNormalizerController.VIEWPORT_UNIT_REGEX.test(trimmed) ||
      NativeStyleNormalizerController.CSS_MATH_FN_REGEX.test(trimmed) ||
      NativeStyleNormalizerController.UNKNOWN_LENGTH_REGEX.test(trimmed)
    );
  }

  static #parseNumericPx(value: number | string): number | undefined {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : undefined;
    }
    const trimmed = value.trim();
    const pxMatch = NativeStyleNormalizerController.PX_REGEX.exec(trimmed);
    if (pxMatch?.[1] !== undefined) {
      return Number(pxMatch[1]);
    }
    const remMatch = NativeStyleNormalizerController.REM_REGEX.exec(trimmed);
    if (remMatch?.[1] !== undefined) {
      return Number(remMatch[1]) * NativeStyleNormalizerController.DEFAULT_FONT_SIZE;
    }
    if (NativeStyleNormalizerController.NUMERIC_REGEX.test(trimmed)) {
      return Number(trimmed);
    }
    return undefined;
  }

  static #normalizeDimension(value: unknown): unknown {
    if (typeof value === "number") {
      return value;
    }
    if (typeof value !== "string") {
      return value;
    }
    if (NativeStyleNormalizerController.#isUnsupportedCssDimension(value)) {
      return undefined;
    }
    const parsed = NativeStyleNormalizerController.#parseNumericPx(value);
    return parsed ?? value;
  }

  static #normalizeFontFamily(stack: string): string | undefined {
    const candidates = stack.split(",");
    for (const raw of candidates) {
      const cleaned = raw
        .trim()
        .replaceAll(/^['"]|['"]$/g, "")
        .trim();
      if (
        cleaned.length > 0 &&
        !NativeStyleNormalizerController.GENERIC_FONT_FAMILIES.has(cleaned.toLowerCase())
      ) {
        return cleaned;
      }
    }
    return undefined;
  }

  /** React Native only knows the weights 100 to 900, in steps of 100. */
  static #normalizeFontWeight(value: number | string): string {
    const weight = Number(value);
    return Number.isFinite(weight)
      ? String(Math.min(900, Math.max(100, Math.round(weight / 100) * 100)))
      : String(value);
  }

  static #normalizeAspectRatio(value: number | string): number | undefined {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : undefined;
    }
    const trimmed = value.trim();
    if (trimmed.includes("/")) {
      const parts = trimmed.split("/");
      if (parts.length === 2) {
        const numerator = Number(parts[0]?.trim());
        const denominator = Number(parts[1]?.trim());
        if (Number.isFinite(numerator) && Number.isFinite(denominator) && denominator !== 0) {
          return numerator / denominator;
        }
      }
      return undefined;
    }
    const numeric = Number(trimmed);
    return Number.isFinite(numeric) ? numeric : undefined;
  }

  static #normalizeFlexShorthand(value: number | string): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    if (typeof value === "number") {
      result.flex = value;
      return result;
    }
    const trimmed = value.trim();
    if (trimmed === "none") {
      result.flexGrow = 0;
      result.flexShrink = 0;
      return result;
    }
    if (trimmed === "auto") {
      result.flexGrow = 1;
      result.flexShrink = 1;
      return result;
    }
    const parts = trimmed.split(/\s+/);
    if (parts.length === 3) {
      const grow = Number(parts[0]);
      const shrink = Number(parts[1]);
      if (Number.isFinite(grow)) {
        result.flexGrow = grow;
      }
      if (Number.isFinite(shrink)) {
        result.flexShrink = shrink;
      }
      if (parts[2] !== undefined) {
        const normalizedBasis = NativeStyleNormalizerController.#normalizeDimension(parts[2]);
        if (normalizedBasis !== undefined) {
          result.flexBasis = normalizedBasis;
        }
      }
      return result;
    }
    if (parts.length === 2) {
      const grow = Number(parts[0]);
      if (Number.isFinite(grow)) {
        result.flexGrow = grow;
      }
      if (parts[1] !== undefined) {
        if (NativeStyleNormalizerController.NUMERIC_REGEX.test(parts[1])) {
          result.flexShrink = Number(parts[1]);
        } else {
          const normalizedBasis = NativeStyleNormalizerController.#normalizeDimension(parts[1]);
          if (normalizedBasis !== undefined) {
            result.flexBasis = normalizedBasis;
          }
        }
      }
      return result;
    }
    if (
      parts.length === 1 &&
      parts[0] !== undefined &&
      NativeStyleNormalizerController.NUMERIC_REGEX.test(parts[0])
    ) {
      result.flex = Number(parts[0]);
    }
    return result;
  }

  static #parseTranslateOffset(value: string): number | string | undefined {
    const trimmed = value.trim();
    if (NativeStyleNormalizerController.PERCENT_REGEX.test(trimmed)) {
      return trimmed;
    }
    return NativeStyleNormalizerController.#parseNumericPx(trimmed);
  }

  static #normalizeTransform(raw: string): ReadonlyArray<Record<string, unknown>> | undefined {
    const transforms: Array<Record<string, unknown>> = [];
    NativeStyleNormalizerController.TRANSFORM_FN_REGEX.lastIndex = 0;

    let match = NativeStyleNormalizerController.TRANSFORM_FN_REGEX.exec(raw);
    while (match !== null) {
      const fnName = match[1];
      const argsRaw = match[2];
      if (fnName !== undefined && argsRaw !== undefined) {
        const args = argsRaw.split(",").map((part) => part.trim());
        if (fnName === "translateX" && args[0] !== undefined) {
          const offset = NativeStyleNormalizerController.#parseTranslateOffset(args[0]);
          if (offset !== undefined) {
            transforms.push({ translateX: offset });
          }
        } else if (fnName === "translateY" && args[0] !== undefined) {
          const offset = NativeStyleNormalizerController.#parseTranslateOffset(args[0]);
          if (offset !== undefined) {
            transforms.push({ translateY: offset });
          }
        } else if ((fnName === "translate" || fnName === "translate3d") && args[0] !== undefined) {
          const x = NativeStyleNormalizerController.#parseTranslateOffset(args[0]);
          if (x !== undefined) {
            transforms.push({ translateX: x });
          }
          if (args[1] !== undefined) {
            const y = NativeStyleNormalizerController.#parseTranslateOffset(args[1]);
            if (y !== undefined) {
              transforms.push({ translateY: y });
            }
          }
        } else if (fnName === "scale" && args[0] !== undefined) {
          const sx = Number(args[0]);
          if (Number.isFinite(sx)) {
            if (args[1] !== undefined) {
              const sy = Number(args[1]);
              if (Number.isFinite(sy)) {
                transforms.push({ scaleX: sx }, { scaleY: sy });
              }
            } else {
              transforms.push({ scale: sx });
            }
          }
        } else if (fnName === "scaleX" && args[0] !== undefined) {
          const sx = Number(args[0]);
          if (Number.isFinite(sx)) {
            transforms.push({ scaleX: sx });
          }
        } else if (fnName === "scaleY" && args[0] !== undefined) {
          const sy = Number(args[0]);
          if (Number.isFinite(sy)) {
            transforms.push({ scaleY: sy });
          }
        } else if (fnName === "rotate" && args[0] !== undefined && args[0].length > 0) {
          transforms.push({ rotate: args[0] });
        }
      }
      match = NativeStyleNormalizerController.TRANSFORM_FN_REGEX.exec(raw);
    }

    return transforms.length > 0 ? transforms : undefined;
  }

  static #normalizeLetterSpacing(value: number | string, fontSize: number): number | undefined {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : undefined;
    }
    const trimmed = value.trim();
    const emMatch = NativeStyleNormalizerController.EM_REGEX.exec(trimmed);
    if (emMatch?.[1] !== undefined) {
      return Math.round(Number(emMatch[1]) * fontSize * 1000) / 1000;
    }
    return NativeStyleNormalizerController.#parseNumericPx(trimmed);
  }

  static #normalizeLineHeight(value: number | string, fontSize: number): number | undefined {
    if (typeof value === "number") {
      if (!Number.isFinite(value)) {
        return undefined;
      }
      if (value > 0 && value <= NativeStyleNormalizerController.MAX_UNITLESS_LINE_HEIGHT) {
        return Math.round(value * fontSize * 1000) / 1000;
      }
      return value;
    }
    const trimmed = value.trim();
    const emMatch = NativeStyleNormalizerController.EM_REGEX.exec(trimmed);
    if (emMatch?.[1] !== undefined) {
      return Math.round(Number(emMatch[1]) * fontSize * 1000) / 1000;
    }
    const percentMatch = NativeStyleNormalizerController.PERCENT_REGEX.exec(trimmed);
    if (percentMatch?.[1] !== undefined) {
      return Math.round((Number(percentMatch[1]) / 100) * fontSize * 1000) / 1000;
    }
    if (NativeStyleNormalizerController.NUMERIC_REGEX.test(trimmed)) {
      return NativeStyleNormalizerController.#normalizeLineHeight(Number(trimmed), fontSize);
    }
    return NativeStyleNormalizerController.#parseNumericPx(trimmed);
  }

  static #normalizeTextAlign(
    value: PrimitiveStyle["textAlign"],
    direction: "ltr" | "rtl" = "ltr",
  ): "left" | "right" | "center" | "justify" | undefined {
    if (value === "start") {
      return direction === "rtl" ? "right" : "left";
    }
    if (value === "end") {
      return direction === "rtl" ? "left" : "right";
    }
    return value;
  }

  static #normalizeTextDecoration(value: string): string | undefined {
    const trimmed = value.trim();
    if (
      trimmed === "none" ||
      trimmed === "underline" ||
      trimmed === "line-through" ||
      trimmed === "underline line-through"
    ) {
      return trimmed;
    }
    if (trimmed.includes("underline") && trimmed.includes("line-through")) {
      return "underline line-through";
    }
    if (trimmed.includes("underline")) {
      return "underline";
    }
    if (trimmed.includes("line-through")) {
      return "line-through";
    }
    return undefined;
  }

  normalizeViewStyle(
    style: PrimitiveStyle | undefined,
    direction: "ltr" | "rtl" = "ltr",
    variables?: Readonly<Record<string, string>>,
  ): NormalizedNativeViewStyle {
    return NativeStyleNormalizerController.normalizeViewStyle(style, direction, variables);
  }

  normalizeTextStyle(
    style: PrimitiveStyle | undefined,
    inherited?: Record<string, unknown> | null,
  ): Record<string, unknown> {
    return NativeStyleNormalizerController.normalizeTextStyle(style, inherited);
  }

  mergeInheritedTextStyle(
    parent: InheritedTextStyle | null,
    extracted: Record<string, unknown>,
  ): InheritedTextStyle {
    return NativeStyleNormalizerController.mergeInheritedTextStyle(parent, extracted);
  }

  inheritedToRecord(inherited: InheritedTextStyle | null): Record<string, unknown> | null {
    return NativeStyleNormalizerController.inheritedToRecord(inherited);
  }
}
