import { AccessibilityMapper, BaseController, WebStyleNormalizer } from "@voloux/ui/core";

import { TextPrimitiveModel } from "../models/text_primitive_model.js";

import type { CSSProperties } from "react";

import type { NativeAccessibilityProps } from "@voloux/ui/core";

import type { PrimitiveStyle } from "../../../types/primitive_style.js";
import type { TextPrimitiveProps } from "../types/text_primitive_props.js";
import type { TextPrimitiveState } from "../types/text_primitive_state.js";

export class TextPrimitiveController extends BaseController<
  TextPrimitiveState,
  TextPrimitiveModel
> {
  constructor(tag = "span") {
    super(new TextPrimitiveModel(tag));
  }

  static buildWebTextStyle(
    baseStyle: PrimitiveStyle | undefined,
    numberOfLines: number | undefined,
    selectable: boolean | undefined,
    tag: string,
  ): CSSProperties | undefined {
    const built = TextPrimitiveModel.buildWebTextStyle(baseStyle, numberOfLines, selectable, tag);
    return built !== undefined ? WebStyleNormalizer.normalize(built) : undefined;
  }

  /** Whether the style arranges the content in a box, which React Native's `Text` cannot do. */
  static isContainer(style: PrimitiveStyle | undefined): boolean {
    return /^(?:inline-)?(?:flex|grid)$/u.test(style?.display ?? "");
  }

  /** The role of text that is laid out as a box: headings keep theirs, plain text needs none. */
  static resolveContainerRole(
    as: TextPrimitiveProps["as"],
    role: string | undefined,
  ): string | undefined {
    return role ?? (TextPrimitiveModel.isHeadingTag(as) ? "heading" : undefined);
  }

  static resolveNativeTextRole(
    as: TextPrimitiveProps["as"],
    role: string | undefined,
  ): NonNullable<NativeAccessibilityProps["accessibilityRole"]> {
    if (role !== undefined) {
      const mapped = AccessibilityMapper.mapAriaToNativeAccessibility({ role }).accessibilityRole;
      if (mapped !== undefined) {
        return mapped;
      }
    }
    if (TextPrimitiveModel.isHeadingTag(as)) {
      return "header";
    }
    return "text";
  }
}
