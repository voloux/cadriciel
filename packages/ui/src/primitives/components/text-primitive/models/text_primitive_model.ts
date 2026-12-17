import { BaseModel } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { TextPrimitiveState } from "../types/text_primitive_state.js";

export class TextPrimitiveModel extends BaseModel<TextPrimitiveState> {
  static readonly MAX_UNITLESS_LINE_HEIGHT = 4;
  static readonly INLINE_TEXT_TAGS = new Set([
    "span",
    "label",
    "code",
    "mark",
    "kbd",
    "cite",
    "strong",
    "em",
    "small",
  ]);

  constructor(tag = "span") {
    super({ tag });
  }

  static buildWebTextStyle(
    baseStyle: PrimitiveStyle | undefined,
    numberOfLines: number | undefined,
    selectable: boolean | undefined,
    tag: string,
  ): Record<string, unknown> | undefined {
    const hasTruncation = numberOfLines !== undefined && numberOfLines > 0;
    const hasSelectable = selectable !== undefined;

    if (baseStyle === undefined && !hasTruncation && !hasSelectable) {
      return undefined;
    }

    const result: Record<string, unknown> = baseStyle !== undefined ? { ...baseStyle } : {};

    if (
      baseStyle !== undefined &&
      typeof baseStyle.lineHeight === "number" &&
      baseStyle.lineHeight > TextPrimitiveModel.MAX_UNITLESS_LINE_HEIGHT
    ) {
      result.lineHeight = `${String(baseStyle.lineHeight)}px`;
    }

    if (selectable === false) {
      result.userSelect = "none";
    } else if (selectable === true) {
      result.userSelect = "text";
    }

    if (hasTruncation) {
      if (numberOfLines === 1) {
        if (TextPrimitiveModel.INLINE_TEXT_TAGS.has(tag) && baseStyle?.display === undefined) {
          result.display = "inline-block";
          if (baseStyle?.maxWidth === undefined) {
            result.maxWidth = "100%";
          }
        }
        result.overflow = "hidden";
        result.textOverflow = "ellipsis";
        result.whiteSpace = "nowrap";
      } else {
        result.display = "-webkit-box";
        result.overflow = "hidden";
        result.textOverflow = "ellipsis";
        result.WebkitBoxOrient = "vertical";
        result.WebkitLineClamp = numberOfLines;
      }
    }

    return result;
  }

  static isHeadingTag(tag: string | undefined): boolean {
    return (
      tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4" || tag === "h5" || tag === "h6"
    );
  }
}
