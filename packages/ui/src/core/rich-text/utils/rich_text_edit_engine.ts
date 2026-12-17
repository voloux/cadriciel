import { RichTextBlockFactory } from "./rich_text_block_factory.js";
import { RichTextInlineEngine } from "./rich_text_inline_engine.js";
import { RichTextPositionEngine } from "./rich_text_position_engine.js";
import { RichTextTextBoundary } from "./rich_text_text_boundary.js";

import type { RichTextBlock } from "../types/rich_text_block.js";
import type { RichTextDeleteUnit } from "../types/rich_text_delete_unit.js";
import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextEditResult } from "../types/rich_text_edit_result.js";
import type { RichTextPosition } from "../types/rich_text_position.js";
import type { RichTextRange } from "../types/rich_text_range.js";
import type { RichTextSelection } from "../types/rich_text_selection.js";
import type { RichTextSpanFormat } from "../types/rich_text_span_format.js";

/**
 * Immutable text and structure edits. Each operation takes a document and selection and returns the
 * next document and selection, or `null` when the edit is a no-op (so callers never record empty
 * undo steps). Unchanged blocks keep their object identity, which lets the view layer skip
 * re-rendering them.
 */
export class RichTextEditEngine {
  static replaceBlocks(
    document: RichTextDocument,
    start: number,
    deleteCount: number,
    replacement: readonly RichTextBlock[],
  ): RichTextDocument {
    const blocks = [...document.blocks];
    blocks.splice(start, deleteCount, ...replacement);
    return RichTextBlockFactory.normalizeDocument({ blocks });
  }

  static #result(document: RichTextDocument, position: RichTextPosition): RichTextEditResult {
    return {
      document,
      selection: RichTextPositionEngine.collapsed(RichTextPositionEngine.clamp(document, position)),
    };
  }

  /** Removes the content between two positions, merging the boundary blocks. */
  static deleteRange(
    document: RichTextDocument,
    range: RichTextRange,
  ): { readonly document: RichTextDocument; readonly position: RichTextPosition } {
    const { start, end } = range;
    if (RichTextPositionEngine.compare(start, end) >= 0) {
      return { document, position: start };
    }
    const startBlock = document.blocks[start.block];
    const endBlock = document.blocks[end.block];
    if (startBlock === undefined || endBlock === undefined) {
      return { document, position: start };
    }
    if (start.block === end.block) {
      const spans = RichTextInlineEngine.remove(startBlock.spans, start.offset, end.offset);
      return {
        document: RichTextEditEngine.replaceBlocks(document, start.block, 1, [
          RichTextBlockFactory.update(startBlock, { spans }),
        ]),
        position: start,
      };
    }
    const tail = RichTextInlineEngine.slice(
      endBlock.spans,
      end.offset,
      RichTextBlockFactory.lengthOf(endBlock),
    );
    let merged: RichTextBlock;
    let position: RichTextPosition = start;
    if (startBlock.type === "divider") {
      merged =
        endBlock.type === "divider"
          ? RichTextBlockFactory.paragraph()
          : RichTextBlockFactory.update(endBlock, { spans: tail });
      position = { block: start.block, offset: 0 };
    } else {
      const head = RichTextInlineEngine.slice(startBlock.spans, 0, start.offset);
      merged = RichTextBlockFactory.update(startBlock, {
        spans: endBlock.type === "divider" ? head : RichTextInlineEngine.concat(head, tail),
      });
    }
    return {
      document: RichTextEditEngine.replaceBlocks(
        document,
        start.block,
        end.block - start.block + 1,
        [merged],
      ),
      position,
    };
  }

  static deleteSelection(
    document: RichTextDocument,
    selection: RichTextSelection,
  ): { readonly document: RichTextDocument; readonly position: RichTextPosition } {
    if (RichTextPositionEngine.isCollapsed(selection)) {
      return { document, position: RichTextPositionEngine.avoidDivider(document, selection.focus) };
    }
    const deleted = RichTextEditEngine.deleteRange(
      document,
      RichTextPositionEngine.toRange(selection),
    );
    return {
      document: deleted.document,
      position: RichTextPositionEngine.avoidDivider(deleted.document, deleted.position),
    };
  }

  /** Inserts text at the selection, replacing any selected content. */
  static insertText(
    document: RichTextDocument,
    selection: RichTextSelection,
    text: string,
    format?: RichTextSpanFormat,
  ): RichTextEditResult | null {
    if (text.length === 0 && RichTextPositionEngine.isCollapsed(selection)) {
      return null;
    }
    const deleted = RichTextEditEngine.deleteSelection(document, selection);
    const block = deleted.document.blocks[deleted.position.block];
    if (block === undefined || block.type === "divider") {
      return null;
    }
    if (text.length === 0) {
      return RichTextEditEngine.#result(deleted.document, deleted.position);
    }
    const resolvedFormat =
      block.type === "code"
        ? { marks: [] }
        : (format ?? RichTextInlineEngine.typingFormatAt(block.spans, deleted.position.offset));
    const spans = RichTextInlineEngine.insertText(
      block.spans,
      deleted.position.offset,
      text,
      resolvedFormat,
    );
    const nextDocument = RichTextEditEngine.replaceBlocks(
      deleted.document,
      deleted.position.block,
      1,
      [RichTextBlockFactory.update(block, { spans })],
    );
    return RichTextEditEngine.#result(nextDocument, {
      block: deleted.position.block,
      offset: deleted.position.offset + text.length,
    });
  }

  /** Handles Enter: splits the block, exits empty list items and quotes, or leaves code blocks. */
  static insertParagraph(
    document: RichTextDocument,
    selection: RichTextSelection,
  ): RichTextEditResult | null {
    const deleted = RichTextEditEngine.deleteSelection(document, selection);
    const working = deleted.document;
    const { position } = deleted;
    const block = working.blocks[position.block];
    if (block === undefined || block.type === "divider") {
      return null;
    }
    const length = RichTextBlockFactory.lengthOf(block);
    const text = RichTextBlockFactory.textOf(block);

    if (block.type === "code") {
      if (position.offset === length && text.endsWith("\n")) {
        const trimmed = RichTextBlockFactory.update(block, {
          spans: RichTextInlineEngine.slice(block.spans, 0, length - 1),
        });
        return RichTextEditEngine.#result(
          RichTextEditEngine.replaceBlocks(working, position.block, 1, [
            trimmed,
            RichTextBlockFactory.paragraph(),
          ]),
          { block: position.block + 1, offset: 0 },
        );
      }
      return RichTextEditEngine.insertText(
        working,
        RichTextPositionEngine.collapsed(position),
        "\n",
      );
    }

    const isList = RichTextBlockFactory.isList(block.type);
    if (length === 0 && (isList || block.type === "quote")) {
      const exited =
        isList && block.indent > 0
          ? RichTextBlockFactory.update(block, { indent: block.indent - 1 })
          : RichTextBlockFactory.update(block, { type: "paragraph", indent: 0 });
      return RichTextEditEngine.#result(
        RichTextEditEngine.replaceBlocks(working, position.block, 1, [exited]),
        position,
      );
    }

    const isHeading =
      block.type === "heading1" || block.type === "heading2" || block.type === "heading3";

    if (position.offset === 0 && length > 0) {
      const aboveType = isHeading ? "paragraph" : block.type;
      const above = RichTextBlockFactory.create(aboveType, [], {
        indent: block.indent,
        language: block.language,
      });
      return RichTextEditEngine.#result(
        RichTextEditEngine.replaceBlocks(working, position.block, 0, [above]),
        { block: position.block + 1, offset: 0 },
      );
    }

    const head = RichTextInlineEngine.slice(block.spans, 0, position.offset);
    const tail = RichTextInlineEngine.slice(block.spans, position.offset, length);
    const first = RichTextBlockFactory.update(block, { spans: head });
    const secondType = isHeading && tail.length === 0 ? "paragraph" : block.type;
    const second = RichTextBlockFactory.create(secondType, tail, {
      indent: block.indent,
      checked: false,
      language: block.language,
    });
    return RichTextEditEngine.#result(
      RichTextEditEngine.replaceBlocks(working, position.block, 1, [first, second]),
      { block: position.block + 1, offset: 0 },
    );
  }

  /** Handles Shift+Enter: a soft line break inside the current block. */
  static insertLineBreak(
    document: RichTextDocument,
    selection: RichTextSelection,
  ): RichTextEditResult | null {
    return RichTextEditEngine.insertText(document, selection, "\n");
  }

  static deleteBackward(
    document: RichTextDocument,
    selection: RichTextSelection,
    unit: RichTextDeleteUnit,
  ): RichTextEditResult | null {
    if (!RichTextPositionEngine.isCollapsed(selection)) {
      if (RichTextPositionEngine.coversDocument(document, selection)) {
        return RichTextEditEngine.#result(RichTextBlockFactory.emptyDocument(), {
          block: 0,
          offset: 0,
        });
      }
      const deleted = RichTextEditEngine.deleteSelection(document, selection);
      return RichTextEditEngine.#result(deleted.document, deleted.position);
    }
    const position = RichTextPositionEngine.avoidDivider(document, selection.focus);
    const block = document.blocks[position.block];
    if (block === undefined) {
      return null;
    }
    if (position.offset > 0) {
      const text = RichTextBlockFactory.textOf(block);
      let start = RichTextEditEngine.#backwardBoundary(text, position.offset, unit);
      if (start === position.offset) {
        start = RichTextTextBoundary.previousGraphemeOffset(text, position.offset);
      }
      const deleted = RichTextEditEngine.deleteRange(document, {
        start: { block: position.block, offset: start },
        end: position,
      });
      return RichTextEditEngine.#result(deleted.document, deleted.position);
    }

    if (block.type !== "paragraph") {
      const converted =
        RichTextBlockFactory.isList(block.type) && block.indent > 0
          ? RichTextBlockFactory.update(block, { indent: block.indent - 1 })
          : RichTextBlockFactory.update(block, { type: "paragraph", indent: 0 });
      return RichTextEditEngine.#result(
        RichTextEditEngine.replaceBlocks(document, position.block, 1, [converted]),
        position,
      );
    }

    if (position.block === 0) {
      return null;
    }
    const previous = document.blocks[position.block - 1];
    if (previous === undefined) {
      return null;
    }
    if (previous.type === "divider") {
      return RichTextEditEngine.#result(
        RichTextEditEngine.replaceBlocks(document, position.block - 1, 1, []),
        { block: position.block - 1, offset: 0 },
      );
    }
    const previousLength = RichTextBlockFactory.lengthOf(previous);
    const merged = RichTextBlockFactory.update(previous, {
      spans: RichTextInlineEngine.concat(previous.spans, block.spans),
    });
    return RichTextEditEngine.#result(
      RichTextEditEngine.replaceBlocks(document, position.block - 1, 2, [merged]),
      { block: position.block - 1, offset: previousLength },
    );
  }

  static deleteForward(
    document: RichTextDocument,
    selection: RichTextSelection,
    unit: RichTextDeleteUnit,
  ): RichTextEditResult | null {
    if (!RichTextPositionEngine.isCollapsed(selection)) {
      if (RichTextPositionEngine.coversDocument(document, selection)) {
        return RichTextEditEngine.#result(RichTextBlockFactory.emptyDocument(), {
          block: 0,
          offset: 0,
        });
      }
      const deleted = RichTextEditEngine.deleteSelection(document, selection);
      return RichTextEditEngine.#result(deleted.document, deleted.position);
    }
    const position = RichTextPositionEngine.avoidDivider(document, selection.focus);
    const block = document.blocks[position.block];
    if (block === undefined) {
      return null;
    }
    const length = RichTextBlockFactory.lengthOf(block);
    if (position.offset < length) {
      const text = RichTextBlockFactory.textOf(block);
      let end = RichTextEditEngine.#forwardBoundary(text, position.offset, unit);
      if (end === position.offset) {
        end = RichTextTextBoundary.nextGraphemeOffset(text, position.offset);
      }
      const deleted = RichTextEditEngine.deleteRange(document, {
        start: position,
        end: { block: position.block, offset: end },
      });
      return RichTextEditEngine.#result(deleted.document, deleted.position);
    }
    const next = document.blocks[position.block + 1];
    if (next === undefined) {
      return null;
    }
    if (next.type === "divider") {
      return RichTextEditEngine.#result(
        RichTextEditEngine.replaceBlocks(document, position.block + 1, 1, []),
        position,
      );
    }
    if (length === 0 && block.type === "paragraph") {
      return RichTextEditEngine.#result(
        RichTextEditEngine.replaceBlocks(document, position.block, 1, []),
        { block: position.block, offset: 0 },
      );
    }
    const merged = RichTextBlockFactory.update(block, {
      spans: RichTextInlineEngine.concat(block.spans, next.spans),
    });
    return RichTextEditEngine.#result(
      RichTextEditEngine.replaceBlocks(document, position.block, 2, [merged]),
      position,
    );
  }

  static #backwardBoundary(text: string, offset: number, unit: RichTextDeleteUnit): number {
    switch (unit) {
      case "word": {
        return RichTextTextBoundary.previousWordOffset(text, offset);
      }
      case "line": {
        return RichTextTextBoundary.lineStartOffset(text, offset);
      }
      case "character": {
        return RichTextTextBoundary.previousGraphemeOffset(text, offset);
      }
    }
  }

  static #forwardBoundary(text: string, offset: number, unit: RichTextDeleteUnit): number {
    switch (unit) {
      case "word": {
        return RichTextTextBoundary.nextWordOffset(text, offset);
      }
      case "line": {
        return RichTextTextBoundary.lineEndOffset(text, offset);
      }
      case "character": {
        return RichTextTextBoundary.nextGraphemeOffset(text, offset);
      }
    }
  }

  /** Inserts a horizontal rule, splitting the current block when the caret is mid-text. */
  static insertDivider(
    document: RichTextDocument,
    selection: RichTextSelection,
  ): RichTextEditResult | null {
    const deleted = RichTextEditEngine.deleteSelection(document, selection);
    const working = deleted.document;
    const { position } = deleted;
    const block = working.blocks[position.block];
    if (block === undefined || block.type === "divider") {
      return null;
    }
    const divider = RichTextBlockFactory.create("divider");
    const length = RichTextBlockFactory.lengthOf(block);
    if (length === 0 && block.type === "paragraph") {
      return RichTextEditEngine.#result(
        RichTextEditEngine.replaceBlocks(working, position.block, 1, [
          divider,
          RichTextBlockFactory.paragraph(),
        ]),
        { block: position.block + 1, offset: 0 },
      );
    }
    const head = RichTextInlineEngine.slice(block.spans, 0, position.offset);
    const tail = RichTextInlineEngine.slice(block.spans, position.offset, length);
    const replacement: RichTextBlock[] = [];
    if (head.length > 0) {
      replacement.push(RichTextBlockFactory.update(block, { spans: head }));
    }
    replacement.push(divider);
    const afterIndex = position.block + replacement.length;
    replacement.push(
      tail.length > 0 ? RichTextBlockFactory.fork(block, tail) : RichTextBlockFactory.paragraph(),
    );
    return RichTextEditEngine.#result(
      RichTextEditEngine.replaceBlocks(working, position.block, 1, replacement),
      { block: afterIndex, offset: 0 },
    );
  }

  /** Inserts a parsed fragment (paste or drop), merging its edges into the target block. */
  static insertFragment(
    document: RichTextDocument,
    selection: RichTextSelection,
    fragment: RichTextDocument,
  ): RichTextEditResult | null {
    const fragmentBlocks = fragment.blocks.filter(
      (block) => block.type === "divider" || block.spans.length > 0 || fragment.blocks.length > 1,
    );
    if (fragmentBlocks.length === 0) {
      return null;
    }
    const deleted = RichTextEditEngine.deleteSelection(document, selection);
    const working = deleted.document;
    const { position } = deleted;
    const block = working.blocks[position.block];
    if (block === undefined || block.type === "divider") {
      return null;
    }

    if (block.type === "code") {
      const text = fragmentBlocks.map((entry) => RichTextBlockFactory.textOf(entry)).join("\n");
      return RichTextEditEngine.insertText(
        working,
        RichTextPositionEngine.collapsed(position),
        text,
      );
    }

    const only = fragmentBlocks.length === 1 ? fragmentBlocks[0] : undefined;
    if (only?.type === "divider") {
      return RichTextEditEngine.insertDivider(working, RichTextPositionEngine.collapsed(position));
    }
    const blockLength = RichTextBlockFactory.lengthOf(block);
    if (only !== undefined) {
      if (blockLength === 0 && block.type === "paragraph" && only.type !== "paragraph") {
        const replacement = RichTextBlockFactory.fork(only, only.spans);
        return RichTextEditEngine.#result(
          RichTextEditEngine.replaceBlocks(working, position.block, 1, [replacement]),
          { block: position.block, offset: RichTextBlockFactory.lengthOf(replacement) },
        );
      }
      const spans = RichTextInlineEngine.insertSpans(block.spans, position.offset, only.spans);
      return RichTextEditEngine.#result(
        RichTextEditEngine.replaceBlocks(working, position.block, 1, [
          RichTextBlockFactory.update(block, { spans }),
        ]),
        { block: position.block, offset: position.offset + RichTextBlockFactory.lengthOf(only) },
      );
    }

    const head = RichTextInlineEngine.slice(block.spans, 0, position.offset);
    const tail = RichTextInlineEngine.slice(block.spans, position.offset, blockLength);
    const replacement: RichTextBlock[] = [];
    const firstFragment = fragmentBlocks[0];
    const lastFragment = fragmentBlocks.at(-1);
    if (firstFragment === undefined || lastFragment === undefined) {
      return null;
    }
    let middleStart = 1;
    if (firstFragment.type === "divider") {
      middleStart = 0;
      if (head.length > 0 || block.type !== "paragraph") {
        replacement.push(RichTextBlockFactory.update(block, { spans: head }));
      }
    } else if (head.length === 0 && block.type === "paragraph") {
      replacement.push(
        RichTextBlockFactory.update(block, {
          type: firstFragment.type,
          indent: firstFragment.indent,
          checked: firstFragment.checked,
          language: firstFragment.language,
          spans: firstFragment.spans,
        }),
      );
    } else {
      replacement.push(
        RichTextBlockFactory.update(block, {
          spans: RichTextInlineEngine.concat(head, firstFragment.spans),
        }),
      );
    }
    const middleEnd =
      lastFragment.type === "divider" ? fragmentBlocks.length : fragmentBlocks.length - 1;
    for (const middle of fragmentBlocks.slice(middleStart, middleEnd)) {
      replacement.push(RichTextBlockFactory.fork(middle, middle.spans));
    }
    let caret: RichTextPosition;
    if (lastFragment.type === "divider") {
      caret = { block: position.block + replacement.length, offset: 0 };
      replacement.push(
        tail.length > 0 ? RichTextBlockFactory.fork(block, tail) : RichTextBlockFactory.paragraph(),
      );
    } else {
      const lastBlock = RichTextBlockFactory.fork(
        lastFragment,
        RichTextInlineEngine.concat(lastFragment.spans, tail),
      );
      caret = {
        block: position.block + replacement.length,
        offset: RichTextBlockFactory.lengthOf(lastFragment),
      };
      replacement.push(lastBlock);
    }
    return RichTextEditEngine.#result(
      RichTextEditEngine.replaceBlocks(working, position.block, 1, replacement),
      caret,
    );
  }

  /** Copies the selected range into a standalone fragment document. */
  static sliceDocument(document: RichTextDocument, range: RichTextRange): RichTextDocument {
    const blocks: RichTextBlock[] = [];
    for (const index of RichTextPositionEngine.blockIndices(range)) {
      const block = document.blocks[index];
      if (block === undefined) {
        continue;
      }
      const length = RichTextBlockFactory.lengthOf(block);
      const from = index === range.start.block ? range.start.offset : 0;
      const to = index === range.end.block ? range.end.offset : length;
      blocks.push(
        RichTextBlockFactory.fork(block, RichTextInlineEngine.slice(block.spans, from, to)),
      );
    }
    return { blocks };
  }

  static plainText(document: RichTextDocument): string {
    return document.blocks
      .map((block) => (block.type === "divider" ? "" : RichTextBlockFactory.textOf(block)))
      .join("\n");
  }
}
