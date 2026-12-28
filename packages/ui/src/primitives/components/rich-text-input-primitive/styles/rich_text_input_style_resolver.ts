import { TextInputPrimitiveController } from "../../text-input-primitive/controllers/text_input_primitive_controller.js";

import type { CSSProperties } from "react";

import type { RichTextBlockType, RichTextMark, RichTextSourceSegment } from "@voloux/ui/core";

import type { RichTextInputTheme } from "../types/rich_text_input_theme.js";

/** Resolves rich text surface styles for every block, leaf, marker, and source segment. */
export class RichTextInputStyleResolver {
  static readonly MARKER_WIDTH = 24;
  static readonly #BLOCK_TEXT_SIZE = "var(--vx-rich-text-size, inherit)";

  static rootStyle(
    theme: RichTextInputTheme,
    minHeight: number | undefined,
    maxHeight: number | undefined,
    editable: boolean,
  ): CSSProperties {
    return {
      position: "relative",
      boxSizing: "border-box",
      width: "100%",
      minHeight,
      maxHeight,
      overflowY: maxHeight === undefined ? undefined : "auto",
      padding: theme.padding,
      outline: "none",
      fontFamily: theme.fontFamily,
      fontSize: theme.fontSize,
      lineHeight: `${String(theme.lineHeight)}px`,
      color: theme.textColor,
      whiteSpace: "pre-wrap",
      overflowWrap: "break-word",
      wordBreak: "break-word",
      cursor: editable ? "text" : "default",
      // Safari does not let people type where the text of a container cannot be selected.
      userSelect: "text",
      WebkitUserSelect: "text",
      caretColor: theme.linkColor,
      tabSize: 4,
    };
  }

  /**
   * Keeps browsers from zooming into small text. They only look at the size of the root, so the
   * blocks inside keep the size of the theme.
   */
  static resolveRootTextSize(style: CSSProperties): CSSProperties {
    const { fontSize } = style;
    if (fontSize === undefined) {
      return style;
    }
    const blockSize =
      typeof fontSize === "number" ? { "--vx-rich-text-size": `${String(fontSize)}px` } : {};
    return {
      ...style,
      ...blockSize,
      fontSize: TextInputPrimitiveController.resolveWebTextSize(fontSize),
    };
  }

  static wrapperStyle(): CSSProperties {
    return { position: "relative", width: "100%" };
  }

  static listGroupStyle(): CSSProperties {
    return { listStyle: "none", margin: 0, padding: 0 };
  }

  static placeholderStyle(theme: RichTextInputTheme): CSSProperties {
    return {
      position: "absolute",
      insetInlineStart: theme.padding,
      insetInlineEnd: theme.padding,
      top: theme.padding,
      color: theme.placeholderColor,
      fontFamily: theme.fontFamily,
      fontSize: theme.fontSize,
      lineHeight: `${String(theme.lineHeight)}px`,
      pointerEvents: "none",
      userSelect: "none",
      whiteSpace: "pre-wrap",
      overflow: "hidden",
    };
  }

  static headingSize(type: RichTextBlockType, theme: RichTextInputTheme): number | undefined {
    switch (type) {
      case "heading1": {
        return theme.headingSizes[0];
      }
      case "heading2": {
        return theme.headingSizes[1];
      }
      case "heading3": {
        return theme.headingSizes[2];
      }
      case "paragraph":
      case "bullet":
      case "ordered":
      case "task":
      case "quote":
      case "code":
      case "divider": {
        return undefined;
      }
    }
  }

  static blockStyle(
    type: RichTextBlockType,
    indent: number,
    theme: RichTextInputTheme,
    isFirst: boolean,
  ): CSSProperties {
    const spacing = isFirst ? 0 : theme.blockSpacing;
    const isList = type === "bullet" || type === "ordered" || type === "task";
    const headingSize = RichTextInputStyleResolver.headingSize(type, theme);
    if (headingSize !== undefined) {
      return { marginTop: isFirst ? 0 : Math.round(headingSize * 0.6), marginBottom: 0 };
    }
    if (isList) {
      return {
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
        marginTop: isFirst ? 0 : Math.round(theme.blockSpacing / 3),
        paddingInlineStart: indent * theme.listIndent,
        fontSize: RichTextInputStyleResolver.#BLOCK_TEXT_SIZE,
      };
    }
    if (type === "divider") {
      return {
        marginTop: spacing + 4,
        marginBottom: 4,
        paddingBlock: 6,
        userSelect: "none",
        cursor: "default",
      };
    }
    if (type === "code") {
      return { marginTop: spacing, marginBottom: 0 };
    }
    return {
      marginTop: spacing,
      marginBottom: 0,
      fontSize: RichTextInputStyleResolver.#BLOCK_TEXT_SIZE,
    };
  }

  static contentStyle(
    type: RichTextBlockType,
    theme: RichTextInputTheme,
    checked: boolean,
  ): CSSProperties {
    const base: CSSProperties = { margin: 0, minWidth: 0, whiteSpace: "pre-wrap" };
    const headingSize = RichTextInputStyleResolver.headingSize(type, theme);
    if (headingSize !== undefined) {
      return {
        ...base,
        fontFamily: theme.headingFontFamily,
        fontSize: headingSize,
        lineHeight: 1.25,
        fontWeight: theme.headingWeight,
        letterSpacing: type === "heading1" ? "-0.015em" : "-0.01em",
      };
    }
    switch (type) {
      case "bullet":
      case "ordered": {
        return { ...base, flex: 1 };
      }
      case "task": {
        return {
          ...base,
          flex: 1,
          color: checked ? theme.mutedColor : undefined,
          textDecorationLine: checked ? "line-through" : undefined,
        };
      }
      case "quote": {
        return {
          ...base,
          borderInlineStartWidth: 3,
          borderInlineStartStyle: "solid",
          borderInlineStartColor: theme.quoteBorderColor,
          paddingInlineStart: 12,
          color: theme.quoteColor,
          fontStyle: "italic",
        };
      }
      case "code": {
        return {
          ...base,
          fontFamily: theme.monoFontFamily,
          fontSize: Math.round(theme.fontSize * 0.92),
          lineHeight: 1.55,
          backgroundColor: theme.codeBlockBackground,
          color: theme.codeColor,
          borderWidth: theme.borderWidth ?? 1,
          borderStyle: "solid",
          borderColor: theme.codeBlockBorder,
          borderRadius: theme.radius,
          paddingBlock: 10,
          paddingInline: 12,
          whiteSpace: "pre",
          overflowX: "auto",
          tabSize: 2,
        };
      }
      case "paragraph":
      case "heading1":
      case "heading2":
      case "heading3":
      case "divider": {
        return base;
      }
    }
  }

  static dividerLineStyle(theme: RichTextInputTheme): CSSProperties {
    return {
      height: theme.borderWidth ?? 1,
      borderWidth: 0,
      margin: 0,
      backgroundColor: theme.dividerColor,
    };
  }

  static markerStyle(theme: RichTextInputTheme): CSSProperties {
    return {
      flexShrink: 0,
      width: RichTextInputStyleResolver.MARKER_WIDTH,
      textAlign: "center",
      color: theme.markerColor,
      userSelect: "none",
      fontVariantNumeric: "tabular-nums",
    };
  }

  static checkboxStyle(
    checked: boolean,
    theme: RichTextInputTheme,
    editable: boolean,
  ): CSSProperties {
    const size = Math.round(theme.fontSize * 1.05);
    return {
      flexShrink: 0,
      boxSizing: "border-box",
      width: size,
      height: size,
      marginTop: Math.max(0, Math.round((theme.lineHeight - size) / 2)),
      marginInlineEnd: RichTextInputStyleResolver.MARKER_WIDTH - size,
      // Never so round that it looks like a radio button.
      borderRadius: Math.min(theme.radius, Math.round(size * 0.25)),
      borderWidth: Math.min(Math.max(1.5, theme.borderWidth ?? 1), size * 0.15),
      borderStyle: "solid",
      borderColor: checked ? theme.checkboxCheckedBackground : theme.checkboxBorderColor,
      backgroundColor: checked ? theme.checkboxCheckedBackground : "transparent",
      color: theme.checkboxCheckColor,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      cursor: editable ? "pointer" : "default",
      userSelect: "none",
      transition: "background-color 120ms ease, border-color 120ms ease",
    };
  }

  static leafStyle(
    marks: readonly RichTextMark[],
    link: string | undefined,
    theme: RichTextInputTheme,
  ): CSSProperties | undefined {
    if (marks.length === 0 && link === undefined) {
      return undefined;
    }
    const decorations: string[] = [];
    if (marks.includes("underline") || link !== undefined) {
      decorations.push("underline");
    }
    if (marks.includes("strike")) {
      decorations.push("line-through");
    }
    const style: CSSProperties = {
      fontWeight: marks.includes("bold") ? theme.boldWeight : undefined,
      fontStyle: marks.includes("italic") ? "italic" : undefined,
      textDecorationLine: decorations.length > 0 ? decorations.join(" ") : undefined,
      textUnderlineOffset: decorations.includes("underline") ? "0.18em" : undefined,
      color: link === undefined ? undefined : theme.linkColor,
    };
    if (marks.includes("code")) {
      return {
        ...style,
        fontFamily: theme.monoFontFamily,
        fontSize: "0.9em",
        backgroundColor: theme.codeBackground,
        color: link === undefined ? theme.codeColor : theme.linkColor,
        borderRadius: 4,
        paddingInline: "0.3em",
        paddingBlock: "0.08em",
        boxDecorationBreak: "clone",
        WebkitBoxDecorationBreak: "clone",
      };
    }
    return style;
  }

  /** The first concrete family in a CSS font stack, which is what React Native accepts. */
  static nativeFontFamily(stack: string): string | undefined {
    const first = stack
      .split(",")[0]
      ?.trim()
      .replaceAll(/^["']|["']$/gu, "");
    if (first === undefined || first.length === 0) {
      return undefined;
    }
    const generic = [
      "sans-serif",
      "serif",
      "monospace",
      "system-ui",
      "-apple-system",
      "ui-sans-serif",
      "ui-monospace",
    ];
    return generic.includes(first.toLowerCase()) ? undefined : first;
  }

  static nativeSegmentStyle(
    segment: RichTextSourceSegment,
    theme: RichTextInputTheme,
  ): Record<string, unknown> {
    const style: Record<string, unknown> = {};
    const headingSize = RichTextInputStyleResolver.headingSize(segment.blockType, theme);
    if (headingSize !== undefined) {
      style.fontSize = headingSize;
      style.fontWeight = String(theme.headingWeight);
    }
    if (segment.blockType === "quote") {
      style.fontStyle = "italic";
      style.color = theme.quoteColor;
    }
    if (segment.blockType === "code") {
      style.fontFamily = RichTextInputStyleResolver.nativeFontFamily(theme.monoFontFamily);
      style.color = segment.syntax ? theme.syntaxColor : theme.codeColor;
      style.backgroundColor = theme.codeBlockBackground;
      return style;
    }
    if (segment.syntax) {
      style.color = theme.syntaxColor;
      return style;
    }
    if (segment.marks.includes("bold")) {
      style.fontWeight = String(theme.boldWeight);
    }
    if (segment.marks.includes("italic")) {
      style.fontStyle = "italic";
    }
    const decorations: string[] = [];
    if (segment.marks.includes("underline") || segment.link !== undefined) {
      decorations.push("underline");
    }
    if (segment.marks.includes("strike")) {
      decorations.push("line-through");
    }
    if (decorations.length > 0) {
      style.textDecorationLine = decorations.join(" ");
    }
    if (segment.marks.includes("code")) {
      style.fontFamily = RichTextInputStyleResolver.nativeFontFamily(theme.monoFontFamily);
      style.backgroundColor = theme.codeBackground;
      style.color = theme.codeColor;
    }
    if (segment.link !== undefined) {
      style.color = theme.linkColor;
    }
    return style;
  }
}
