import { RichTextBlockFactory } from "./rich_text_block_factory.js";

import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextPosition } from "../types/rich_text_position.js";
import type { RichTextRange } from "../types/rich_text_range.js";
import type { RichTextSelection } from "../types/rich_text_selection.js";

/** Pure position and selection arithmetic over a document. */
export class RichTextPositionEngine {
  static compare(left: RichTextPosition, right: RichTextPosition): number {
    if (left.block !== right.block) {
      return left.block - right.block;
    }
    return left.offset - right.offset;
  }

  static equals(left: RichTextPosition, right: RichTextPosition): boolean {
    return left.block === right.block && left.offset === right.offset;
  }

  static selectionEquals(left: RichTextSelection, right: RichTextSelection): boolean {
    return (
      RichTextPositionEngine.equals(left.anchor, right.anchor) &&
      RichTextPositionEngine.equals(left.focus, right.focus)
    );
  }

  static collapsed(position: RichTextPosition): RichTextSelection {
    return { anchor: position, focus: position };
  }

  static isCollapsed(selection: RichTextSelection): boolean {
    return RichTextPositionEngine.equals(selection.anchor, selection.focus);
  }

  static toRange(selection: RichTextSelection): RichTextRange {
    return RichTextPositionEngine.compare(selection.anchor, selection.focus) <= 0
      ? { start: selection.anchor, end: selection.focus }
      : { start: selection.focus, end: selection.anchor };
  }

  static clamp(document: RichTextDocument, position: RichTextPosition): RichTextPosition {
    const lastIndex = document.blocks.length - 1;
    if (lastIndex < 0) {
      return { block: 0, offset: 0 };
    }
    const blockIndex = Math.max(0, Math.min(lastIndex, Math.floor(position.block)));
    const block = document.blocks[blockIndex];
    const length = block === undefined ? 0 : RichTextBlockFactory.lengthOf(block);
    const offset = Math.max(0, Math.min(length, Math.floor(position.offset)));
    if (blockIndex === position.block && offset === position.offset) {
      return position;
    }
    return { block: blockIndex, offset };
  }

  /** Moves a position off a divider (which has no caret slot) onto the nearest text block. */
  static avoidDivider(
    document: RichTextDocument,
    position: RichTextPosition,
    direction: "forward" | "backward" = "forward",
  ): RichTextPosition {
    const clamped = RichTextPositionEngine.clamp(document, position);
    const block = document.blocks[clamped.block];
    if (block?.type !== "divider") {
      return clamped;
    }
    const step = direction === "forward" ? 1 : -1;
    for (
      let index = clamped.block + step;
      index >= 0 && index < document.blocks.length;
      index += step
    ) {
      const candidate = document.blocks[index];
      if (candidate !== undefined && candidate.type !== "divider") {
        return {
          block: index,
          offset: direction === "forward" ? 0 : RichTextBlockFactory.lengthOf(candidate),
        };
      }
    }
    if (direction === "forward") {
      return RichTextPositionEngine.avoidDivider(document, clamped, "backward");
    }
    return clamped;
  }

  static clampSelection(
    document: RichTextDocument,
    selection: RichTextSelection,
  ): RichTextSelection {
    const collapsed = RichTextPositionEngine.isCollapsed(selection);
    const anchor = RichTextPositionEngine.avoidDivider(document, selection.anchor, "forward");
    const focus = collapsed
      ? anchor
      : RichTextPositionEngine.avoidDivider(document, selection.focus, "backward");
    if (
      RichTextPositionEngine.equals(anchor, selection.anchor) &&
      RichTextPositionEngine.equals(focus, selection.focus)
    ) {
      return selection;
    }
    return { anchor, focus };
  }

  static startOf(document: RichTextDocument): RichTextPosition {
    return RichTextPositionEngine.avoidDivider(document, { block: 0, offset: 0 }, "forward");
  }

  static endOf(document: RichTextDocument): RichTextPosition {
    const lastIndex = Math.max(0, document.blocks.length - 1);
    const last = document.blocks[lastIndex];
    return RichTextPositionEngine.avoidDivider(
      document,
      { block: lastIndex, offset: last === undefined ? 0 : RichTextBlockFactory.lengthOf(last) },
      "backward",
    );
  }

  static selectAll(document: RichTextDocument): RichTextSelection {
    return { anchor: { block: 0, offset: 0 }, focus: RichTextPositionEngine.endOf(document) };
  }

  /** Whether the selection spans the entire document. */
  static coversDocument(document: RichTextDocument, selection: RichTextSelection): boolean {
    const range = RichTextPositionEngine.toRange(selection);
    const end = RichTextPositionEngine.endOf(document);
    return (
      range.start.block === 0 &&
      range.start.offset === 0 &&
      RichTextPositionEngine.compare(range.end, end) >= 0
    );
  }

  /** Indices of every block touched by the range (inclusive). */
  static blockIndices(range: RichTextRange): readonly number[] {
    const indices: number[] = [];
    for (let index = range.start.block; index <= range.end.block; index += 1) {
      indices.push(index);
    }
    return indices;
  }

  /**
   * Maps a position through the deletion of `range`, as when internal drag-and-drop removes the
   * source text before inserting it at the drop point.
   */
  static mapThroughDelete(position: RichTextPosition, range: RichTextRange): RichTextPosition {
    if (RichTextPositionEngine.compare(position, range.start) <= 0) {
      return position;
    }
    if (RichTextPositionEngine.compare(position, range.end) <= 0) {
      return range.start;
    }
    if (position.block === range.end.block) {
      return {
        block: range.start.block,
        offset: range.start.offset + (position.offset - range.end.offset),
      };
    }
    return {
      block: position.block - (range.end.block - range.start.block),
      offset: position.offset,
    };
  }
}
