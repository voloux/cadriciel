import { RichTextBlockFactory } from "./rich_text_block_factory.js";
import { RichTextEditEngine } from "./rich_text_edit_engine.js";
import { RichTextInlineEngine } from "./rich_text_inline_engine.js";
import { RichTextLinkSanitizer } from "./rich_text_link_sanitizer.js";
import { RichTextPositionEngine } from "./rich_text_position_engine.js";

import type { RichTextBlock } from "../types/rich_text_block.js";
import type { RichTextBlockRule } from "../types/rich_text_block_rule.js";
import type { RichTextDocument } from "../types/rich_text_document.js";
import type { RichTextInlineRule } from "../types/rich_text_inline_rule.js";
import type { RichTextInputRuleResult } from "../types/rich_text_input_rule_result.js";
import type { RichTextSelection } from "../types/rich_text_selection.js";
import type { RichTextSpan } from "../types/rich_text_span.js";

/**
 * Markdown shortcuts applied while typing: block prefixes (`# `, `- `, `1. `, `[ ] `, `> `, ` ```
 * `, `---`), inline delimiters (`**bold**`, `*italic*`, `_italic_`, `~~strike~~`, `` `code` ``,
 * `[text](url)`), and autolinking of typed URLs. Rules never fire inside code.
 */
export class RichTextInputRuleEngine {
  static readonly #INLINE_RULES: readonly RichTextInlineRule[] = [
    { pattern: /(?:^|[^*\\])\*\*([^*\s](?:[^*]*[^*\s])?)\*\*$/u, delimiter: 2, mark: "bold" },
    { pattern: /(?:^|[^\p{L}\p{N}_\\])__([^_\s](?:[^_]*[^_\s])?)__$/u, delimiter: 2, mark: "bold" },
    { pattern: /(?:^|[^~\\])~~([^~\s](?:[^~]*[^~\s])?)~~$/u, delimiter: 2, mark: "strike" },
    { pattern: /(?:^|[^*\\])\*([^*\s](?:[^*]*[^*\s])?)\*$/u, delimiter: 1, mark: "italic" },
    { pattern: /(?:^|[^\p{L}\p{N}_\\])_([^_\s](?:[^_]*[^_\s])?)_$/u, delimiter: 1, mark: "italic" },
    { pattern: /(?:^|[^`\\])`([^`]*[^`\s][^`]*)`$/u, delimiter: 1, mark: "code" },
  ];

  static readonly #BLOCK_RULES: readonly RichTextBlockRule[] = [
    {
      pattern: /^(#{1,3}) $/u,
      resolve: (match) => {
        const level = (match[1] ?? "#").length;
        if (level === 1) {
          return { type: "heading1" };
        }
        return { type: level === 2 ? "heading2" : "heading3" };
      },
    },
    { pattern: /^[-*+] $/u, resolve: () => ({ type: "bullet" }) },
    { pattern: /^\d{1,9}[.)] $/u, resolve: () => ({ type: "ordered" }) },
    {
      pattern: /^\[([ xX]?)\] $/u,
      resolve: (match) => ({ type: "task", checked: (match[1] ?? "").toLowerCase() === "x" }),
    },
    { pattern: /^> $/u, resolve: () => ({ type: "quote" }) },
    {
      pattern: /^```([\w+#.-]*) $/u,
      resolve: (match) => ({ type: "code", language: match[1] ?? "" }),
    },
  ];

  static readonly #LINK_RULE = /\[([^[\]]+)\]\(([^()\s]+)\)$/u;
  static readonly #AUTOLINK_TOKEN = /(?:^|\s)((?:https?:\/\/|www\.)\S+)$/iu;

  /**
   * Runs after a single typed character has been inserted with a collapsed caret just after it.
   * Returns the transformed document, or `null` when no shortcut matched.
   */
  static afterTextInput(
    document: RichTextDocument,
    selection: RichTextSelection,
    typed: string,
  ): RichTextInputRuleResult | null {
    if (!RichTextPositionEngine.isCollapsed(selection)) {
      return null;
    }
    const position = selection.focus;
    const block = document.blocks[position.block];
    if (block === undefined || block.type === "code" || block.type === "divider") {
      return null;
    }
    const before = RichTextBlockFactory.textOf(block).slice(0, position.offset);

    if (typed === " ") {
      const blockResult = RichTextInputRuleEngine.#applyBlockRule(
        document,
        block,
        position.block,
        before,
      );
      if (blockResult !== null) {
        return blockResult;
      }
      const autolinked = RichTextInputRuleEngine.#autolink(
        document,
        block,
        position.block,
        before.slice(0, -1),
      );
      if (autolinked !== null) {
        return { ...autolinked, selection };
      }
      return null;
    }

    if (
      typed === "-" &&
      block.type === "paragraph" &&
      RichTextBlockFactory.textOf(block) === "---"
    ) {
      const cleared = RichTextBlockFactory.update(block, { spans: [] });
      const withoutDashes = RichTextEditEngine.replaceBlocks(document, position.block, 1, [
        cleared,
      ]);
      return RichTextEditEngine.insertDivider(
        withoutDashes,
        RichTextPositionEngine.collapsed({ block: position.block, offset: 0 }),
      );
    }

    if (typed === ")") {
      return RichTextInputRuleEngine.#applyLinkRule(document, block, position.block, before);
    }

    return RichTextInputRuleEngine.#applyInlineRule(document, block, position.block, before, typed);
  }

  /** Enter-triggered shortcuts: ` ```lang ` opens a code block and `***` or `___` a divider. */
  static beforeParagraph(
    document: RichTextDocument,
    selection: RichTextSelection,
  ): RichTextInputRuleResult | null {
    if (!RichTextPositionEngine.isCollapsed(selection)) {
      return null;
    }
    const position = selection.focus;
    const block = document.blocks[position.block];
    if (block?.type !== "paragraph") {
      return null;
    }
    const text = RichTextBlockFactory.textOf(block);
    if (position.offset !== text.length) {
      return null;
    }
    const fence = /^```([\w+#.-]*)$/u.exec(text);
    if (fence !== null) {
      const code = RichTextBlockFactory.update(block, {
        type: "code",
        language: fence[1] ?? "",
        spans: [],
      });
      return {
        document: RichTextEditEngine.replaceBlocks(document, position.block, 1, [code]),
        selection: RichTextPositionEngine.collapsed({ block: position.block, offset: 0 }),
      };
    }
    if (/^(?:-{3,}|\*{3,}|_{3,})$/u.test(text)) {
      const cleared = RichTextBlockFactory.update(block, { spans: [] });
      return RichTextEditEngine.insertDivider(
        RichTextEditEngine.replaceBlocks(document, position.block, 1, [cleared]),
        RichTextPositionEngine.collapsed({ block: position.block, offset: 0 }),
      );
    }
    return null;
  }

  /** Links a URL token that ends at the caret (used before Enter splits the block). */
  static autolinkBeforeCaret(
    document: RichTextDocument,
    selection: RichTextSelection,
  ): RichTextInputRuleResult | null {
    if (!RichTextPositionEngine.isCollapsed(selection)) {
      return null;
    }
    const position = selection.focus;
    const block = document.blocks[position.block];
    if (block === undefined || block.type === "code" || block.type === "divider") {
      return null;
    }
    const before = RichTextBlockFactory.textOf(block).slice(0, position.offset);
    const result = RichTextInputRuleEngine.#autolink(document, block, position.block, before);
    return result === null ? null : { ...result, selection };
  }

  static #applyBlockRule(
    document: RichTextDocument,
    block: RichTextBlock,
    index: number,
    before: string,
  ): RichTextInputRuleResult | null {
    const eligible = block.type === "paragraph" || block.type === "bullet";
    if (!eligible) {
      return null;
    }
    for (const rule of RichTextInputRuleEngine.#BLOCK_RULES) {
      const match = rule.pattern.exec(before);
      if (match === null) {
        continue;
      }
      const target = rule.resolve(match);
      // Inside a bullet only the task shortcut ("- [ ] ") applies.
      if (block.type === "bullet" && target.type !== "task") {
        return null;
      }
      if (RichTextInputRuleEngine.#rangeHasCode(block.spans, 0, before.length)) {
        return null;
      }
      const spans = RichTextInlineEngine.remove(block.spans, 0, before.length);
      const converted = RichTextBlockFactory.update(block, {
        type: target.type,
        indent: block.type === "bullet" ? block.indent : 0,
        checked: target.checked ?? false,
        language: target.language ?? "",
        spans: target.type === "code" ? RichTextInlineEngine.stripFormatting(spans) : spans,
      });
      return {
        document: RichTextEditEngine.replaceBlocks(document, index, 1, [converted]),
        selection: RichTextPositionEngine.collapsed({ block: index, offset: 0 }),
      };
    }
    return null;
  }

  static #applyInlineRule(
    document: RichTextDocument,
    block: RichTextBlock,
    index: number,
    before: string,
    typed: string,
  ): RichTextInputRuleResult | null {
    if (typed !== "*" && typed !== "_" && typed !== "~" && typed !== "`") {
      return null;
    }
    for (const rule of RichTextInputRuleEngine.#INLINE_RULES) {
      const match = rule.pattern.exec(before);
      if (match === null) {
        continue;
      }
      const content = match[1] ?? "";
      const closerEnd = before.length;
      const closerStart = closerEnd - rule.delimiter;
      const contentStart = closerStart - content.length;
      const openerStart = contentStart - rule.delimiter;
      if (openerStart < 0) {
        continue;
      }
      if (RichTextInputRuleEngine.#rangeHasCode(block.spans, openerStart, closerEnd)) {
        continue;
      }
      const outerMarks = RichTextInlineEngine.typingFormatAt(block.spans, openerStart).marks;
      let spans = RichTextInlineEngine.remove(block.spans, closerStart, closerEnd);
      spans = RichTextInlineEngine.remove(spans, openerStart, contentStart);
      spans = RichTextInlineEngine.setMarkInRange(
        spans,
        openerStart,
        openerStart + content.length,
        rule.mark,
        true,
      );
      const caret = openerStart + content.length;
      return {
        document: RichTextEditEngine.replaceBlocks(document, index, 1, [
          RichTextBlockFactory.update(block, { spans }),
        ]),
        selection: RichTextPositionEngine.collapsed({ block: index, offset: caret }),
        storedMarks: outerMarks.filter((mark) => mark !== rule.mark),
      };
    }
    return null;
  }

  static #applyLinkRule(
    document: RichTextDocument,
    block: RichTextBlock,
    index: number,
    before: string,
  ): RichTextInputRuleResult | null {
    const match = RichTextInputRuleEngine.#LINK_RULE.exec(before);
    if (match === null) {
      return null;
    }
    const label = match[1] ?? "";
    const href = RichTextLinkSanitizer.normalizeUserInput(match[2] ?? "");
    if (href === undefined || label.trim().length === 0) {
      return null;
    }
    const end = before.length;
    const start = end - match[0].length;
    if (RichTextInputRuleEngine.#rangeHasCode(block.spans, start, end)) {
      return null;
    }
    const labelStart = start + 1;
    const labelEnd = labelStart + label.length;
    let spans = RichTextInlineEngine.remove(block.spans, labelEnd, end);
    spans = RichTextInlineEngine.remove(spans, start, labelStart);
    spans = RichTextInlineEngine.setLinkInRange(spans, start, start + label.length, href);
    const outer = RichTextInlineEngine.typingFormatAt(block.spans, start).marks;
    return {
      document: RichTextEditEngine.replaceBlocks(document, index, 1, [
        RichTextBlockFactory.update(block, { spans }),
      ]),
      selection: RichTextPositionEngine.collapsed({ block: index, offset: start + label.length }),
      storedMarks: outer,
    };
  }

  static #autolink(
    document: RichTextDocument,
    block: RichTextBlock,
    index: number,
    textBeforeBoundary: string,
  ): { readonly document: RichTextDocument } | null {
    const match = RichTextInputRuleEngine.#AUTOLINK_TOKEN.exec(textBeforeBoundary);
    if (match === null) {
      return null;
    }
    const rawToken = match[1] ?? "";
    const token = RichTextLinkSanitizer.trimUrlToken(rawToken);
    const href = RichTextLinkSanitizer.hrefForAutolink(token);
    if (href === undefined || token.length <= 4) {
      return null;
    }
    const start = textBeforeBoundary.length - rawToken.length;
    const end = start + token.length;
    if (
      RichTextInputRuleEngine.#rangeHasCode(block.spans, start, end) ||
      RichTextInlineEngine.slice(block.spans, start, end).some((span) => span.link !== undefined)
    ) {
      return null;
    }
    const spans = RichTextInlineEngine.setLinkInRange(block.spans, start, end, href);
    return {
      document: RichTextEditEngine.replaceBlocks(document, index, 1, [
        RichTextBlockFactory.update(block, { spans }),
      ]),
    };
  }

  static #rangeHasCode(spans: readonly RichTextSpan[], start: number, end: number): boolean {
    return RichTextInlineEngine.slice(spans, start, end).some((span) =>
      span.marks.includes("code"),
    );
  }
}
