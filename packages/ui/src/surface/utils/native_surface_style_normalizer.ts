import { CssVariableResolver } from "./css_variable_resolver.js";

import type { CSSProperties } from "react";

export class NativeSurfaceStyleNormalizer {
  static readonly #STRIPPED_VIEW_STYLE_KEYS: ReadonlySet<string> = new Set([
    // Web-only CSS properties
    "cursor",
    "transition",
    "boxShadow",
    "backdropFilter",
    "WebkitBackdropFilter",
    "userSelect",
    "whiteSpace",
    "boxSizing",
    "outline",
    "outlineOffset",
    "touchAction",
    "backgroundImage",
    "backgroundRepeat",
    "backgroundSize",
    "backgroundPosition",
    "textDecoration",
    "overflowX",
    "overflowY",
    "willChange",
    "transformOrigin",
    "verticalAlign",
    "clipPath",
    "filter",
    "textWrap",
    "containerType",
    "containerName",
    "fieldSizing",
    "anchorName",
    "positionAnchor",
    "positionTryFallbacks",
    "interpolateSize",
    // Text style keys invalid on React Native View
    "color",
    "fontFamily",
    "fontSize",
    "fontWeight",
    "fontStyle",
    "lineHeight",
    "letterSpacing",
    "textAlign",
    "textTransform",
    "fontVariant",
    "fontVariantNumeric",
    "fontOpticalSizing",
  ]);

  static readonly #LOGICAL_PROPERTY_MAP: Readonly<Record<string, string>> = {
    paddingInline: "paddingHorizontal",
    paddingBlock: "paddingVertical",
    paddingInlineStart: "paddingStart",
    paddingInlineEnd: "paddingEnd",
    paddingBlockStart: "paddingTop",
    paddingBlockEnd: "paddingBottom",
    marginInline: "marginHorizontal",
    marginBlock: "marginVertical",
    marginInlineStart: "marginStart",
    marginInlineEnd: "marginEnd",
    marginBlockStart: "marginTop",
    marginBlockEnd: "marginBottom",
    insetInlineStart: "start",
    insetInlineEnd: "end",
    insetBlockStart: "top",
    insetBlockEnd: "bottom",
    borderInlineEndWidth: "borderEndWidth",
    borderInlineEndColor: "borderEndColor",
    borderInlineStartWidth: "borderStartWidth",
    borderInlineStartColor: "borderStartColor",
    borderBlockStartWidth: "borderTopWidth",
    borderBlockEndWidth: "borderBottomWidth",
    borderBlockStartColor: "borderTopColor",
    borderBlockEndColor: "borderBottomColor",
    borderStartStartRadius: "borderTopStartRadius",
    borderStartEndRadius: "borderTopEndRadius",
    borderEndStartRadius: "borderBottomStartRadius",
    borderEndEndRadius: "borderBottomEndRadius",
  };

  static readonly #WEB_UNIT_PATTERN = /calc\(|\d(?:d|s|l)?v[wh]\b/i;

  static normalize(
    extraStyle: CSSProperties | Record<string, unknown>,
    variables?: Readonly<Record<string, string>>,
  ): Record<string, unknown> {
    const normalized: Record<string, unknown> = {};
    const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(extraStyle);
    for (const [rawKey, rawValue] of entries) {
      const value = CssVariableResolver.resolve(rawValue, variables);
      if (value === undefined || NativeSurfaceStyleNormalizer.#isStrippedWebKey(rawKey)) {
        continue;
      }
      if (rawKey === "display" && value !== "flex" && value !== "none") {
        continue;
      }
      if (rawKey === "position" && (value === "sticky" || value === "fixed")) {
        continue;
      }
      if (rawKey === "transform" && typeof value === "string") {
        continue;
      }
      if (
        typeof value === "string" &&
        (value === "inherit" ||
          value === "currentColor" ||
          NativeSurfaceStyleNormalizer.#WEB_UNIT_PATTERN.test(value))
      ) {
        continue;
      }
      const targetKey = NativeSurfaceStyleNormalizer.#LOGICAL_PROPERTY_MAP[rawKey] ?? rawKey;
      normalized[targetKey] = value;
    }
    return normalized;
  }

  static #isStrippedWebKey(key: string): boolean {
    if (NativeSurfaceStyleNormalizer.#STRIPPED_VIEW_STYLE_KEYS.has(key)) {
      return true;
    }
    if (key.startsWith("animation") || key.startsWith("grid")) {
      return true;
    }
    if (key.startsWith("border") && key !== "borderStyle" && key.endsWith("Style")) {
      return true;
    }
    return false;
  }

  normalize(
    extraStyle: CSSProperties | Record<string, unknown>,
    variables?: Readonly<Record<string, string>>,
  ): Record<string, unknown> {
    return NativeSurfaceStyleNormalizer.normalize(extraStyle, variables);
  }
}
