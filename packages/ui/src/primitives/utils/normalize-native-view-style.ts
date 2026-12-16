import type { NormalizedNativeViewStyle } from "../types/normalized-native-view-style.js";
import type { PrimitiveStyle } from "../types/primitive-style.js";

const DEFAULT_FONT_SIZE = 16;

const GENERIC_FONT_FAMILIES = new Set([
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

const STRIPPED_WEB_KEYS = new Set([
  "cursor",
  "outline",
  "outlineWidth",
  "outlineStyle",
  "outlineOffset",
  "maskComposite",
  "WebkitMaskComposite",
  "WebkitBoxDecorationBreak",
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
  "borderTopStyle",
  "borderBottomStyle",
  "borderLeftStyle",
  "borderRightStyle",
  "boxShadow",
  "clipPath",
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
  "boxDecorationBreak",
]);

const LOGICAL_KEY_MAP: Readonly<Record<string, string>> = {
  paddingInline: "paddingHorizontal",
  paddingBlock: "paddingVertical",
  marginInline: "marginHorizontal",
  marginBlock: "marginVertical",
  insetInlineStart: "start",
  insetInlineEnd: "end",
  paddingInlineStart: "paddingStart",
  paddingInlineEnd: "paddingEnd",
  marginInlineStart: "marginStart",
  marginInlineEnd: "marginEnd",
  borderInlineStartWidth: "borderStartWidth",
  borderInlineEndWidth: "borderEndWidth",
  borderInlineStartColor: "borderStartColor",
  borderInlineEndColor: "borderEndColor",
};

const PX_REGEX = /^(-?\d+(?:\.\d+)?)px$/i;
const EM_REGEX = /^(-?\d+(?:\.\d+)?)em$/i;
const NUMERIC_REGEX = /^-?\d+(?:\.\d+)?$/;
const PERCENT_REGEX = /^(-?\d+(?:\.\d+)?)%$/;
const MAX_UNITLESS_LINE_HEIGHT = 4;
const TRANSFORM_FN_REGEX = /([a-zA-Z0-9]+)\(([^)]+)\)/g;
const VIEWPORT_UNIT_REGEX = /^-?\d+(?:\.\d+)?(?:[dsl]?vh|[dsl]?vw|vmin|vmax)$/i;
const CSS_MATH_FN_REGEX = /^(?:calc|min|max|clamp)\(/i;

function isUnsupportedCssDimension(value: string): boolean {
  const trimmed = value.trim();
  return VIEWPORT_UNIT_REGEX.test(trimmed) || CSS_MATH_FN_REGEX.test(trimmed);
}

function parseNumericPx(value: number | string): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  const trimmed = value.trim();
  const pxMatch = PX_REGEX.exec(trimmed);
  if (pxMatch?.[1] !== undefined) {
    return Number(pxMatch[1]);
  }
  if (NUMERIC_REGEX.test(trimmed)) {
    return Number(trimmed);
  }
  return undefined;
}

function normalizeDimension(value: unknown): unknown {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value !== "string") {
    return value;
  }
  if (isUnsupportedCssDimension(value)) {
    return undefined;
  }
  const parsed = parseNumericPx(value);
  return parsed ?? value;
}

function normalizeFontFamily(stack: string): string | undefined {
  const candidates = stack.split(",");
  for (const raw of candidates) {
    const cleaned = raw
      .trim()
      .replaceAll(/^['"]|['"]$/g, "")
      .trim();
    if (cleaned.length > 0 && !GENERIC_FONT_FAMILIES.has(cleaned.toLowerCase())) {
      return cleaned;
    }
  }
  return undefined;
}

function normalizeAspectRatio(value: number | string): number | undefined {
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

function normalizeFlexShorthand(value: number | string): Record<string, unknown> {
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
      const normalizedBasis = normalizeDimension(parts[2]);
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
      if (NUMERIC_REGEX.test(parts[1])) {
        result.flexShrink = Number(parts[1]);
      } else {
        const normalizedBasis = normalizeDimension(parts[1]);
        if (normalizedBasis !== undefined) {
          result.flexBasis = normalizedBasis;
        }
      }
    }
    return result;
  }
  if (parts.length === 1 && parts[0] !== undefined && NUMERIC_REGEX.test(parts[0])) {
    result.flex = Number(parts[0]);
  }
  return result;
}

// React Native (0.75+) resolves percentage translates against the view's own size, exactly like
// CSS, so `translate(-50%, -50%)` centring must be kept rather than dropped.
function parseTranslateOffset(value: string): number | string | undefined {
  const trimmed = value.trim();
  if (PERCENT_REGEX.test(trimmed)) {
    return trimmed;
  }
  return parseNumericPx(trimmed);
}

function normalizeTransform(raw: string): ReadonlyArray<Record<string, unknown>> | undefined {
  const transforms: Array<Record<string, unknown>> = [];
  TRANSFORM_FN_REGEX.lastIndex = 0;

  let match = TRANSFORM_FN_REGEX.exec(raw);
  while (match !== null) {
    const fnName = match[1];
    const argsRaw = match[2];
    if (fnName !== undefined && argsRaw !== undefined) {
      const args = argsRaw.split(",").map((part) => part.trim());
      if (fnName === "translateX" && args[0] !== undefined) {
        const offset = parseTranslateOffset(args[0]);
        if (offset !== undefined) {
          transforms.push({ translateX: offset });
        }
      } else if (fnName === "translateY" && args[0] !== undefined) {
        const offset = parseTranslateOffset(args[0]);
        if (offset !== undefined) {
          transforms.push({ translateY: offset });
        }
      } else if ((fnName === "translate" || fnName === "translate3d") && args[0] !== undefined) {
        const x = parseTranslateOffset(args[0]);
        if (x !== undefined) {
          transforms.push({ translateX: x });
        }
        if (args[1] !== undefined) {
          const y = parseTranslateOffset(args[1]);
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
    match = TRANSFORM_FN_REGEX.exec(raw);
  }

  return transforms.length > 0 ? transforms : undefined;
}

function normalizeLetterSpacing(value: number | string, fontSize: number): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  const trimmed = value.trim();
  const emMatch = EM_REGEX.exec(trimmed);
  if (emMatch?.[1] !== undefined) {
    return Math.round(Number(emMatch[1]) * fontSize * 1000) / 1000;
  }
  return parseNumericPx(trimmed);
}

function normalizeLineHeight(value: number | string, fontSize: number): number | undefined {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return undefined;
    }
    if (value > 0 && value <= MAX_UNITLESS_LINE_HEIGHT) {
      return Math.round(value * fontSize * 1000) / 1000;
    }
    return value;
  }
  const trimmed = value.trim();
  const emMatch = EM_REGEX.exec(trimmed);
  if (emMatch?.[1] !== undefined) {
    return Math.round(Number(emMatch[1]) * fontSize * 1000) / 1000;
  }
  const percentMatch = PERCENT_REGEX.exec(trimmed);
  if (percentMatch?.[1] !== undefined) {
    return Math.round((Number(percentMatch[1]) / 100) * fontSize * 1000) / 1000;
  }
  // A unitless string ("1.5") is a multiplier in CSS, same as the number 1.5: it must not be
  // read as 1.5 device pixels, which collapses every line of text on top of the previous one.
  if (NUMERIC_REGEX.test(trimmed)) {
    return normalizeLineHeight(Number(trimmed), fontSize);
  }
  return parseNumericPx(trimmed);
}

function normalizeTextAlign(
  value: PrimitiveStyle["textAlign"],
): "left" | "right" | "center" | "justify" | undefined {
  if (value === "start") {
    return "left";
  }
  if (value === "end") {
    return "right";
  }
  return value;
}

function normalizeTextDecoration(value: string): string | undefined {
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

export function normalizeNativeViewStyle(
  style: PrimitiveStyle | undefined,
): NormalizedNativeViewStyle {
  const viewStyle: Record<string, unknown> = {};
  const extractedTextStyle: Record<string, unknown> = {};

  if (style === undefined) {
    return { viewStyle, extractedTextStyle };
  }

  const parsedFontSize = style.fontSize !== undefined ? parseNumericPx(style.fontSize) : undefined;
  const resolvedFontSize = parsedFontSize ?? DEFAULT_FONT_SIZE;

  if (style.inset !== undefined) {
    const insetVal = normalizeDimension(style.inset);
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
    const insetInlineVal = normalizeDimension(style.insetInline);
    if (insetInlineVal !== undefined) {
      if (style.insetInlineStart === undefined) {
        viewStyle.start = insetInlineVal;
      }
      if (style.insetInlineEnd === undefined) {
        viewStyle.end = insetInlineVal;
      }
    }
  }

  for (const [key, value] of Object.entries(style)) {
    if (
      value === undefined ||
      key === "inset" ||
      key === "insetInline" ||
      STRIPPED_WEB_KEYS.has(key)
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
      const ratio = normalizeAspectRatio(value);
      if (ratio !== undefined) {
        viewStyle.aspectRatio = ratio;
      }
      continue;
    }

    if (key === "flex" && (typeof value === "number" || typeof value === "string")) {
      Object.assign(viewStyle, normalizeFlexShorthand(value));
      continue;
    }

    if (key === "transform" && typeof value === "string") {
      const parsed = normalizeTransform(value);
      if (parsed !== undefined) {
        viewStyle.transform = parsed;
      }
      continue;
    }

    // Text-only keys extracted into extractedTextStyle
    if (key === "color" && typeof value === "string") {
      if (value !== "inherit") {
        extractedTextStyle.color = value;
      }
      continue;
    }

    if (key === "fontFamily" && typeof value === "string") {
      const normalized = normalizeFontFamily(value);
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
      extractedTextStyle.fontWeight = String(value);
      continue;
    }

    if (key === "fontStyle" && typeof value === "string") {
      extractedTextStyle.fontStyle = value;
      continue;
    }

    if (key === "lineHeight" && (typeof value === "number" || typeof value === "string")) {
      const normalized = normalizeLineHeight(value, resolvedFontSize);
      if (normalized !== undefined) {
        extractedTextStyle.lineHeight = normalized;
      }
      continue;
    }

    if (key === "letterSpacing" && (typeof value === "number" || typeof value === "string")) {
      const normalized = normalizeLetterSpacing(value, resolvedFontSize);
      if (normalized !== undefined) {
        extractedTextStyle.letterSpacing = normalized;
      }
      continue;
    }

    if (key === "textAlign") {
      const normalized = normalizeTextAlign(style.textAlign);
      if (normalized !== undefined) {
        extractedTextStyle.textAlign = normalized;
      }
      continue;
    }

    if (key === "textDecoration" && typeof value === "string") {
      const normalized = normalizeTextDecoration(value);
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

    const mappedKey = LOGICAL_KEY_MAP[key] ?? key;
    const normalizedValue = normalizeDimension(value);
    if (normalizedValue !== undefined) {
      viewStyle[mappedKey] = normalizedValue;
    }
  }

  return { viewStyle, extractedTextStyle };
}
