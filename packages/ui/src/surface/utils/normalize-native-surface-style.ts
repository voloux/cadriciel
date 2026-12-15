import type { CSSProperties } from "react";

const STRIPPED_VIEW_STYLE_KEYS: ReadonlySet<string> = new Set([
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

const LOGICAL_PROPERTY_MAP: Readonly<Record<string, string>> = {
  paddingInline: "paddingHorizontal",
  paddingBlock: "paddingVertical",
  marginInline: "marginHorizontal",
  marginBlock: "marginVertical",
  insetInlineStart: "start",
  insetInlineEnd: "end",
  borderInlineEndWidth: "borderEndWidth",
  borderInlineEndColor: "borderEndColor",
  borderInlineStartWidth: "borderStartWidth",
  borderInlineStartColor: "borderStartColor",
};

const WEB_UNIT_PATTERN = /calc\(|\d(?:d|s|l)?v[wh]\b/i;

function isStrippedWebKey(key: string): boolean {
  if (STRIPPED_VIEW_STYLE_KEYS.has(key)) {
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

export function normalizeNativeSurfaceStyle(
  extraStyle: CSSProperties | Record<string, unknown>,
): Record<string, unknown> {
  const normalized: Record<string, unknown> = {};
  const entries: ReadonlyArray<readonly [string, unknown]> = Object.entries(extraStyle);
  for (const [rawKey, value] of entries) {
    if (value === undefined || isStrippedWebKey(rawKey)) {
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
      (value === "inherit" || value === "currentColor" || WEB_UNIT_PATTERN.test(value))
    ) {
      continue;
    }
    const targetKey = LOGICAL_PROPERTY_MAP[rawKey] ?? rawKey;
    normalized[targetKey] = value;
  }
  return normalized;
}
