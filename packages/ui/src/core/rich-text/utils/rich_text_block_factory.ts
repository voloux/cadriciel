import { RichTextInlineEngine } from "./rich_text_inline_engine.js";

import type { RichTextBlock } from "../types/rich_text_block.js";
import type { RichTextBlockType } from "../types/rich_text_block_type.js";
import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextSpan } from "../types/rich_text_span.js";

/** Creates, clones, and normalizes blocks and documents. */
export class RichTextBlockFactory {
  static readonly MAX_INDENT = 6;
  static readonly LIST_TYPES: readonly RichTextBlockType[] = ["bullet", "ordered", "task"];
  static readonly TEXT_TYPES: readonly RichTextBlockType[] = [
    "paragraph",
    "heading1",
    "heading2",
    "heading3",
    "bullet",
    "ordered",
    "task",
    "quote",
    "code",
  ];

  static #sequence = 0;

  static createId(): string {
    RichTextBlockFactory.#sequence += 1;
    return `rtb${RichTextBlockFactory.#sequence.toString(36)}`;
  }

  static isList(type: RichTextBlockType): boolean {
    return RichTextBlockFactory.LIST_TYPES.includes(type);
  }

  static isTextBlock(type: RichTextBlockType): boolean {
    return type !== "divider";
  }

  static create(
    type: RichTextBlockType,
    spans: readonly RichTextSpan[] = [],
    options: {
      readonly indent?: number | undefined;
      readonly checked?: boolean | undefined;
      readonly language?: string | undefined;
    } = {},
  ): RichTextBlock {
    return RichTextBlockFactory.normalizeBlock({
      id: RichTextBlockFactory.createId(),
      type,
      indent: options.indent ?? 0,
      checked: options.checked ?? false,
      language: options.language ?? "",
      spans,
    });
  }

  static paragraph(spans: readonly RichTextSpan[] = []): RichTextBlock {
    return RichTextBlockFactory.create("paragraph", spans);
  }

  static emptyDocument(): RichTextDocument {
    return { blocks: [RichTextBlockFactory.paragraph()] };
  }

  /** Returns a copy with the given fields replaced, preserving identity when nothing changed. */
  static update(
    block: RichTextBlock,
    changes: {
      readonly type?: RichTextBlockType | undefined;
      readonly indent?: number | undefined;
      readonly checked?: boolean | undefined;
      readonly language?: string | undefined;
      readonly spans?: readonly RichTextSpan[] | undefined;
    },
  ): RichTextBlock {
    const next = RichTextBlockFactory.normalizeBlock({
      id: block.id,
      type: changes.type ?? block.type,
      indent: changes.indent ?? block.indent,
      checked: changes.checked ?? block.checked,
      language: changes.language ?? block.language,
      spans: changes.spans ?? block.spans,
    });
    if (
      next.type === block.type &&
      next.indent === block.indent &&
      next.checked === block.checked &&
      next.language === block.language &&
      RichTextBlockFactory.#sameSpans(next.spans, block.spans)
    ) {
      return block;
    }
    return next;
  }

  /** Copies a block under a fresh id (used when splitting so React keys stay unique). */
  static fork(block: RichTextBlock, spans: readonly RichTextSpan[]): RichTextBlock {
    return RichTextBlockFactory.normalizeBlock({
      ...block,
      id: RichTextBlockFactory.createId(),
      spans,
    });
  }

  static #sameSpans(left: readonly RichTextSpan[], right: readonly RichTextSpan[]): boolean {
    if (left === right) {
      return true;
    }
    if (left.length !== right.length) {
      return false;
    }
    return left.every((span, index) => {
      const other = right[index];
      return (
        other !== undefined &&
        span.text === other.text &&
        RichTextInlineEngine.sameFormat(span, other)
      );
    });
  }

  static normalizeBlock(block: RichTextBlock): RichTextBlock {
    const isList = RichTextBlockFactory.isList(block.type);
    const indent = isList
      ? Math.max(0, Math.min(RichTextBlockFactory.MAX_INDENT, Math.floor(block.indent)))
      : 0;
    const checked = block.type === "task" ? block.checked : false;
    const language = block.type === "code" ? block.language : "";
    let spans: readonly RichTextSpan[];
    if (block.type === "divider") {
      spans = [];
    } else if (block.type === "code") {
      spans = RichTextInlineEngine.stripFormatting(block.spans);
    } else {
      spans = RichTextInlineEngine.normalize(block.spans);
    }
    if (
      indent === block.indent &&
      checked === block.checked &&
      language === block.language &&
      spans === block.spans
    ) {
      return block;
    }
    return { id: block.id, type: block.type, indent, checked, language, spans };
  }

  /**
   * Guarantees structural invariants: at least one block, never ending on a divider or code block
   * (the caret always needs a plain block to escape into), list indents never jumping more than one
   * level, and unique block ids.
   */
  static normalizeDocument(document: RichTextDocument): RichTextDocument {
    const blocks: RichTextBlock[] = [];
    const seenIds = new Set<string>();
    let previousListIndent = -1;
    let changed = false;
    for (const original of document.blocks) {
      let block = RichTextBlockFactory.normalizeBlock(original);
      if (seenIds.has(block.id)) {
        block = { ...block, id: RichTextBlockFactory.createId() };
      }
      seenIds.add(block.id);
      if (RichTextBlockFactory.isList(block.type)) {
        const maxIndent = previousListIndent + 1;
        if (block.indent > maxIndent) {
          block = { ...block, indent: Math.max(0, maxIndent) };
        }
        previousListIndent = block.indent;
      } else {
        previousListIndent = -1;
      }
      if (block !== original) {
        changed = true;
      }
      blocks.push(block);
    }
    const last = blocks.at(-1);
    if (last === undefined || last.type === "divider" || last.type === "code") {
      blocks.push(RichTextBlockFactory.paragraph());
      changed = true;
    }
    return changed ? { blocks } : document;
  }

  static textOf(block: RichTextBlock): string {
    return RichTextInlineEngine.textOf(block.spans);
  }

  static lengthOf(block: RichTextBlock): number {
    return RichTextInlineEngine.lengthOf(block.spans);
  }

  static isEmptyDocument(document: RichTextDocument): boolean {
    if (document.blocks.length !== 1) {
      return false;
    }
    const only = document.blocks[0];
    return only?.type === "paragraph" && only.spans.length === 0;
  }
}
