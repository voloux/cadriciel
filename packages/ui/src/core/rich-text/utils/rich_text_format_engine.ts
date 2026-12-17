import { RichTextBlockFactory } from "./rich_text_block_factory.js";
import { RichTextEditEngine } from "./rich_text_edit_engine.js";
import { RichTextInlineEngine } from "./rich_text_inline_engine.js";
import { RichTextPositionEngine } from "./rich_text_position_engine.js";

import type { RichTextBlock } from "../types/rich_text_block.js";
import type { RichTextBlockType } from "../types/rich_text_block_type.js";
import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextEditResult } from "../types/rich_text_edit_result.js";
import type { RichTextFormattingState } from "../types/rich_text_formatting_state.js";
import type { RichTextMark } from "../types/rich_text_mark.js";
import type { RichTextPosition } from "../types/rich_text_position.js";
import type { RichTextRange } from "../types/rich_text_range.js";
import type { RichTextSelection } from "../types/rich_text_selection.js";

/** Immutable inline-mark, block-type, indentation, and link transforms. */
export class RichTextFormatEngine {
  static #localRange(
    document: RichTextDocument,
    range: RichTextRange,
    index: number,
  ): { readonly block: RichTextBlock; readonly start: number; readonly end: number } | null {
    const block = document.blocks[index];
    if (block === undefined || block.type === "divider" || block.type === "code") {
      return null;
    }
    const length = RichTextBlockFactory.lengthOf(block);
    const start = index === range.start.block ? range.start.offset : 0;
    const end = index === range.end.block ? range.end.offset : length;
    return end > start ? { block, start, end } : null;
  }

  /** Whether every formattable character in the range carries `mark`. */
  static rangeHasMark(
    document: RichTextDocument,
    range: RichTextRange,
    mark: RichTextMark,
  ): boolean {
    let sawText = false;
    for (const index of RichTextPositionEngine.blockIndices(range)) {
      const local = RichTextFormatEngine.#localRange(document, range, index);
      if (local === null) {
        continue;
      }
      sawText = true;
      if (!RichTextInlineEngine.hasMarkInRange(local.block.spans, local.start, local.end, mark)) {
        return false;
      }
    }
    return sawText;
  }

  /** Toggles a mark over a non-collapsed selection; collapsed toggles are stored marks instead. */
  static toggleMark(
    document: RichTextDocument,
    selection: RichTextSelection,
    mark: RichTextMark,
  ): RichTextEditResult | null {
    if (RichTextPositionEngine.isCollapsed(selection)) {
      return null;
    }
    const range = RichTextPositionEngine.toRange(selection);
    const enable = !RichTextFormatEngine.rangeHasMark(document, range, mark);
    return RichTextFormatEngine.setMark(document, selection, mark, enable);
  }

  static setMark(
    document: RichTextDocument,
    selection: RichTextSelection,
    mark: RichTextMark,
    enable: boolean,
  ): RichTextEditResult | null {
    const range = RichTextPositionEngine.toRange(selection);
    const blocks = [...document.blocks];
    let changed = false;
    for (const index of RichTextPositionEngine.blockIndices(range)) {
      const local = RichTextFormatEngine.#localRange(document, range, index);
      if (local === null) {
        continue;
      }
      const spans = RichTextInlineEngine.setMarkInRange(
        local.block.spans,
        local.start,
        local.end,
        mark,
        enable,
      );
      const updated = RichTextBlockFactory.update(local.block, { spans });
      if (updated !== local.block) {
        blocks[index] = updated;
        changed = true;
      }
    }
    if (!changed) {
      return null;
    }
    return { document: RichTextBlockFactory.normalizeDocument({ blocks }), selection };
  }

  static clearFormatting(
    document: RichTextDocument,
    selection: RichTextSelection,
  ): RichTextEditResult | null {
    if (RichTextPositionEngine.isCollapsed(selection)) {
      return null;
    }
    const range = RichTextPositionEngine.toRange(selection);
    const blocks = [...document.blocks];
    let changed = false;
    for (const index of RichTextPositionEngine.blockIndices(range)) {
      const local = RichTextFormatEngine.#localRange(document, range, index);
      if (local === null) {
        continue;
      }
      const stripped = RichTextInlineEngine.setLinkInRange(
        RichTextInlineEngine.clearFormatting(local.block.spans, local.start, local.end),
        local.start,
        local.end,
        undefined,
      );
      const updated = RichTextBlockFactory.update(local.block, { spans: stripped });
      if (updated !== local.block) {
        blocks[index] = updated;
        changed = true;
      }
    }
    return changed
      ? { document: RichTextBlockFactory.normalizeDocument({ blocks }), selection }
      : null;
  }

  /** Converts every block touched by the selection to `type`, merging lines into code blocks. */
  static setBlockType(
    document: RichTextDocument,
    selection: RichTextSelection,
    type: RichTextBlockType,
  ): RichTextEditResult | null {
    if (type === "divider") {
      return RichTextEditEngine.insertDivider(document, selection);
    }
    const range = RichTextPositionEngine.toRange(selection);
    if (type === "code") {
      return RichTextFormatEngine.#mergeIntoCode(document, selection, range);
    }
    const startBlock = document.blocks[range.start.block];
    if (startBlock?.type === "code" && range.start.block === range.end.block) {
      return RichTextFormatEngine.#splitCode(document, selection, range.start.block, type);
    }
    const blocks = [...document.blocks];
    let changed = false;
    for (const index of RichTextPositionEngine.blockIndices(range)) {
      const block = document.blocks[index];
      if (block === undefined || block.type === "divider") {
        continue;
      }
      const keepIndent =
        RichTextBlockFactory.isList(block.type) && RichTextBlockFactory.isList(type);
      const updated = RichTextBlockFactory.update(block, {
        type,
        indent: keepIndent ? block.indent : 0,
        checked: type === "task" && block.type === "task" ? block.checked : false,
        spans:
          block.type === "code" ? RichTextInlineEngine.stripFormatting(block.spans) : block.spans,
      });
      if (updated !== block) {
        blocks[index] = updated;
        changed = true;
      }
    }
    if (!changed) {
      return null;
    }
    const nextDocument = RichTextBlockFactory.normalizeDocument({ blocks });
    return {
      document: nextDocument,
      selection: RichTextPositionEngine.clampSelection(nextDocument, selection),
    };
  }

  /** Toggles: converts to `type`, or back to a paragraph when every block already has it. */
  static toggleBlockType(
    document: RichTextDocument,
    selection: RichTextSelection,
    type: RichTextBlockType,
  ): RichTextEditResult | null {
    if (type === "divider" || type === "paragraph") {
      return RichTextFormatEngine.setBlockType(document, selection, type);
    }
    const range = RichTextPositionEngine.toRange(selection);
    const textBlocks = RichTextPositionEngine.blockIndices(range)
      .map((index) => document.blocks[index])
      .filter((block): block is RichTextBlock => block !== undefined && block.type !== "divider");
    const allMatch = textBlocks.length > 0 && textBlocks.every((block) => block.type === type);
    return RichTextFormatEngine.setBlockType(document, selection, allMatch ? "paragraph" : type);
  }

  static #mergeIntoCode(
    document: RichTextDocument,
    selection: RichTextSelection,
    range: RichTextRange,
  ): RichTextEditResult | null {
    const indices = RichTextPositionEngine.blockIndices(range).filter((index) => {
      const block = document.blocks[index];
      return block !== undefined && block.type !== "divider";
    });
    const firstIndex = indices[0];
    const lastIndex = indices.at(-1);
    if (firstIndex === undefined || lastIndex === undefined) {
      return null;
    }
    const prefixes = new Map<number, number>();
    const lines: string[] = [];
    let cursor = 0;
    for (const index of indices) {
      const block = document.blocks[index];
      if (block === undefined) {
        continue;
      }
      prefixes.set(index, cursor);
      const text = RichTextBlockFactory.textOf(block);
      lines.push(text);
      cursor += text.length + 1;
    }
    const firstBlock = document.blocks[firstIndex];
    if (firstBlock === undefined) {
      return null;
    }
    if (indices.length === 1 && firstBlock.type === "code") {
      return null;
    }
    const joined = lines.join("\n");
    const codeBlock = RichTextBlockFactory.update(firstBlock, {
      type: "code",
      indent: 0,
      spans: joined.length > 0 ? [RichTextInlineEngine.createSpan(joined, [])] : [],
    });
    const nextDocument = RichTextEditEngine.replaceBlocks(
      document,
      firstIndex,
      lastIndex - firstIndex + 1,
      [codeBlock],
    );
    const mapPosition = (position: RichTextPosition): RichTextPosition => {
      const prefix = prefixes.get(position.block);
      return prefix === undefined
        ? { block: firstIndex, offset: 0 }
        : { block: firstIndex, offset: prefix + position.offset };
    };
    return {
      document: nextDocument,
      selection: { anchor: mapPosition(selection.anchor), focus: mapPosition(selection.focus) },
    };
  }

  static #splitCode(
    document: RichTextDocument,
    selection: RichTextSelection,
    index: number,
    type: RichTextBlockType,
  ): RichTextEditResult | null {
    const block = document.blocks[index];
    if (block === undefined) {
      return null;
    }
    const lines = RichTextBlockFactory.textOf(block).split("\n");
    const replacement = lines.map((line, lineIndex) => {
      const spans = line.length > 0 ? [RichTextInlineEngine.createSpan(line, [])] : [];
      return lineIndex === 0
        ? RichTextBlockFactory.update(block, { type, spans })
        : RichTextBlockFactory.create(type, spans);
    });
    const nextDocument = RichTextEditEngine.replaceBlocks(document, index, 1, replacement);
    const mapPosition = (position: RichTextPosition): RichTextPosition => {
      let remaining = position.offset;
      for (const [lineIndex, line] of lines.entries()) {
        if (remaining <= line.length) {
          return { block: index + lineIndex, offset: remaining };
        }
        remaining -= line.length + 1;
      }
      const lastLine = lines.at(-1) ?? "";
      return { block: index + lines.length - 1, offset: lastLine.length };
    };
    return {
      document: nextDocument,
      selection: { anchor: mapPosition(selection.anchor), focus: mapPosition(selection.focus) },
    };
  }

  static #maxIndentAt(document: RichTextDocument, index: number): number {
    const previous = document.blocks[index - 1];
    if (previous === undefined || !RichTextBlockFactory.isList(previous.type)) {
      return 0;
    }
    return Math.min(RichTextBlockFactory.MAX_INDENT, previous.indent + 1);
  }

  static canIndent(document: RichTextDocument, range: RichTextRange): boolean {
    for (const index of RichTextPositionEngine.blockIndices(range)) {
      const block = document.blocks[index];
      if (block !== undefined && RichTextBlockFactory.isList(block.type)) {
        return block.indent < RichTextFormatEngine.#maxIndentAt(document, index);
      }
    }
    return false;
  }

  static canOutdent(document: RichTextDocument, range: RichTextRange): boolean {
    return RichTextPositionEngine.blockIndices(range).some((index) => {
      const block = document.blocks[index];
      return block !== undefined && RichTextBlockFactory.isList(block.type) && block.indent > 0;
    });
  }

  static indent(
    document: RichTextDocument,
    selection: RichTextSelection,
  ): RichTextEditResult | null {
    const range = RichTextPositionEngine.toRange(selection);
    if (!RichTextFormatEngine.canIndent(document, range)) {
      return null;
    }
    const blocks = [...document.blocks];
    for (const index of RichTextPositionEngine.blockIndices(range)) {
      const block = blocks[index];
      if (block !== undefined && RichTextBlockFactory.isList(block.type)) {
        blocks[index] = RichTextBlockFactory.update(block, { indent: block.indent + 1 });
      }
    }
    return { document: RichTextBlockFactory.normalizeDocument({ blocks }), selection };
  }

  static outdent(
    document: RichTextDocument,
    selection: RichTextSelection,
  ): RichTextEditResult | null {
    const range = RichTextPositionEngine.toRange(selection);
    if (!RichTextFormatEngine.canOutdent(document, range)) {
      return null;
    }
    const blocks = [...document.blocks];
    for (const index of RichTextPositionEngine.blockIndices(range)) {
      const block = blocks[index];
      if (block !== undefined && RichTextBlockFactory.isList(block.type) && block.indent > 0) {
        blocks[index] = RichTextBlockFactory.update(block, { indent: block.indent - 1 });
      }
    }
    // Children deeper than their new parent would now skip a level; pull them up with it.
    return { document: RichTextBlockFactory.normalizeDocument({ blocks }), selection };
  }

  static toggleTask(document: RichTextDocument, index: number): RichTextDocument | null {
    const block = document.blocks[index];
    if (block?.type !== "task") {
      return null;
    }
    return RichTextEditEngine.replaceBlocks(document, index, 1, [
      RichTextBlockFactory.update(block, { checked: !block.checked }),
    ]);
  }

  /**
   * Applies or removes a link. A collapsed caret inside an existing link edits that whole link; a
   * collapsed caret elsewhere is a no-op (callers insert linked text instead).
   */
  static setLink(
    document: RichTextDocument,
    selection: RichTextSelection,
    href: string | undefined,
  ): RichTextEditResult | null {
    let range = RichTextPositionEngine.toRange(selection);
    if (RichTextPositionEngine.isCollapsed(selection)) {
      const block = document.blocks[range.start.block];
      if (block === undefined) {
        return null;
      }
      const linkRange = RichTextInlineEngine.linkRangeAt(block.spans, range.start.offset);
      if (linkRange === undefined) {
        return null;
      }
      range = {
        start: { block: range.start.block, offset: linkRange.start },
        end: { block: range.start.block, offset: linkRange.end },
      };
    }
    const blocks = [...document.blocks];
    let changed = false;
    for (const index of RichTextPositionEngine.blockIndices(range)) {
      const local = RichTextFormatEngine.#localRange(document, range, index);
      if (local === null) {
        continue;
      }
      const spans = RichTextInlineEngine.setLinkInRange(
        local.block.spans,
        local.start,
        local.end,
        href,
      );
      const updated = RichTextBlockFactory.update(local.block, { spans });
      if (updated !== local.block) {
        blocks[index] = updated;
        changed = true;
      }
    }
    return changed
      ? { document: RichTextBlockFactory.normalizeDocument({ blocks }), selection }
      : null;
  }

  static formattingState(
    document: RichTextDocument,
    selection: RichTextSelection,
    storedMarks: readonly RichTextMark[] | null,
  ): RichTextFormattingState {
    const range = RichTextPositionEngine.toRange(selection);
    const startBlock = document.blocks[range.start.block];
    const blockType = startBlock?.type ?? "paragraph";
    const inCodeBlock = blockType === "code";
    let marks: readonly RichTextMark[] = [];
    let link: string | undefined;
    if (startBlock !== undefined && !inCodeBlock) {
      if (RichTextPositionEngine.isCollapsed(selection)) {
        marks =
          storedMarks ??
          RichTextInlineEngine.typingFormatAt(startBlock.spans, range.start.offset).marks;
        link = RichTextInlineEngine.linkRangeAt(startBlock.spans, range.start.offset)?.href;
      } else {
        marks = RichTextInlineEngine.MARK_ORDER.filter((mark) =>
          RichTextFormatEngine.rangeHasMark(document, range, mark),
        );
        if (range.start.block === range.end.block) {
          const linkRange = RichTextInlineEngine.linkRangeAt(
            startBlock.spans,
            range.start.offset + 1,
          );
          if (
            linkRange !== undefined &&
            linkRange.start <= range.start.offset &&
            linkRange.end >= range.end.offset
          ) {
            link = linkRange.href;
          }
        }
      }
    }
    return {
      marks,
      blockType,
      link,
      canIndent: RichTextFormatEngine.canIndent(document, range),
      canOutdent: RichTextFormatEngine.canOutdent(document, range),
      inCodeBlock,
    };
  }
}
