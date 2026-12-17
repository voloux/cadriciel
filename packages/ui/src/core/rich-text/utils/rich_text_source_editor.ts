import type { RichTextBlockType } from "../types/rich_text_block_type.js";
import type { RichTextMark } from "../types/rich_text_mark.js";
import type { RichTextSourceEdit } from "../types/rich_text_source_edit.js";
import type { RichTextSourceSelection } from "../types/rich_text_source_selection.js";

/**
 * Markdown-source transforms backing toolbar commands and list continuation in source mode (React
 * Native). Each transform returns the new source and selection.
 */
export class RichTextSourceEditor {
  static readonly #DELIMITERS: Readonly<Record<RichTextMark, readonly [string, string]>> = {
    bold: ["**", "**"],
    italic: ["*", "*"],
    underline: ["<u>", "</u>"],
    strike: ["~~", "~~"],
    code: ["`", "`"],
  };
  static readonly #LINE_PREFIX =
    /^([ \t]*)(?:#{1,6}[ \t]+|>[ \t]?|[-*+][ \t]+\[[ xX]\][ \t]+|[-*+][ \t]+|\d{1,9}[.)][ \t]+)?/u;
  static readonly #TASK_LINE = /^([ \t]*)([-*+])([ \t]+)\[([ xX])\]([ \t]+|$)(.*)$/u;
  static readonly #BULLET_LINE = /^([ \t]*)([-*+])([ \t]+)(.*)$/u;
  static readonly #ORDERED_LINE = /^([ \t]*)(\d{1,9})([.)])([ \t]+)(.*)$/u;
  static readonly #QUOTE_LINE = /^([ \t]*>[ \t]?)(.*)$/u;
  static readonly #WORD_CHAR = /[\p{L}\p{N}_'’]/u;

  static #lineBounds(
    source: string,
    selection: RichTextSourceSelection,
  ): { readonly start: number; readonly end: number } {
    const start = source.lastIndexOf("\n", Math.max(0, selection.start - 1)) + 1;
    const newline = source.indexOf("\n", selection.end);
    return {
      start: selection.start === 0 ? 0 : start,
      end: newline === -1 ? source.length : newline,
    };
  }

  static #runLength(text: string, index: number, step: 1 | -1, char: string): number {
    let count = 0;
    let cursor = step === 1 ? index : index - 1;
    while (cursor >= 0 && cursor < text.length && text.charAt(cursor) === char) {
      count += 1;
      cursor += step;
    }
    return count;
  }

  static #isWrapped(
    before: string,
    after: string,
    open: string,
    close: string,
    mark: RichTextMark,
  ): boolean {
    if (!before.endsWith(open) || !after.startsWith(close)) {
      return false;
    }
    if (mark !== "bold" && mark !== "italic") {
      return true;
    }
    const left = RichTextSourceEditor.#runLength(before, before.length, -1, "*");
    const right = RichTextSourceEditor.#runLength(after, 0, 1, "*");
    const run = Math.min(left, right);
    return mark === "bold" ? run === 2 || run === 3 : run === 1 || run === 3;
  }

  /** Wraps or unwraps the selection (or the word at a collapsed caret) in a mark's delimiters. */
  static toggleMark(
    source: string,
    selection: RichTextSourceSelection,
    mark: RichTextMark,
  ): RichTextSourceEdit {
    const [open, close] = RichTextSourceEditor.#DELIMITERS[mark];
    let start = selection.start;
    let end = selection.end;
    if (start === end) {
      while (start > 0 && RichTextSourceEditor.#WORD_CHAR.test(source.charAt(start - 1))) {
        start -= 1;
      }
      while (end < source.length && RichTextSourceEditor.#WORD_CHAR.test(source.charAt(end))) {
        end += 1;
      }
      if (start === end) {
        const inserted = `${source.slice(0, start)}${open}${close}${source.slice(end)}`;
        const caret = start + open.length;
        return { source: inserted, selection: { start: caret, end: caret } };
      }
    }
    const before = source.slice(0, start);
    const selected = source.slice(start, end);
    const after = source.slice(end);
    const caretOffset = selection.start === selection.end ? selection.start - start : null;
    if (RichTextSourceEditor.#isWrapped(before, after, open, close, mark)) {
      const next = `${before.slice(0, -open.length)}${selected}${after.slice(close.length)}`;
      const newStart = start - open.length;
      return caretOffset === null
        ? { source: next, selection: { start: newStart, end: newStart + selected.length } }
        : {
            source: next,
            selection: { start: newStart + caretOffset, end: newStart + caretOffset },
          };
    }
    if (
      selected.length >= open.length + close.length &&
      selected.startsWith(open) &&
      selected.endsWith(close)
    ) {
      const inner = selected.slice(open.length, selected.length - close.length);
      const next = `${before}${inner}${after}`;
      return { source: next, selection: { start, end: start + inner.length } };
    }
    const next = `${before}${open}${selected}${close}${after}`;
    const newStart = start + open.length;
    return caretOffset === null
      ? { source: next, selection: { start: newStart, end: newStart + selected.length } }
      : { source: next, selection: { start: newStart + caretOffset, end: newStart + caretOffset } };
  }

  static lineTypeOf(line: string): RichTextBlockType {
    const heading = /^ {0,3}(#{1,6})[ \t]/u.exec(line);
    if (heading !== null) {
      const level = (heading[1] ?? "").length;
      if (level === 1) {
        return "heading1";
      }
      return level === 2 ? "heading2" : "heading3";
    }
    if (RichTextSourceEditor.#TASK_LINE.test(line)) {
      return "task";
    }
    if (RichTextSourceEditor.#ORDERED_LINE.test(line)) {
      return "ordered";
    }
    if (RichTextSourceEditor.#BULLET_LINE.test(line)) {
      return "bullet";
    }
    if (RichTextSourceEditor.#QUOTE_LINE.test(line)) {
      return "quote";
    }
    return "paragraph";
  }

  /** Re-prefixes every selected line for `type` (toggling back to paragraphs when all match). */
  static setLineType(
    source: string,
    selection: RichTextSourceSelection,
    type: RichTextBlockType,
    toggle: boolean,
  ): RichTextSourceEdit {
    const bounds = RichTextSourceEditor.#lineBounds(source, selection);
    const lines = source.slice(bounds.start, bounds.end).split("\n");
    if (type === "code") {
      const fenced = `\`\`\`\n${lines.join("\n")}\n\`\`\``;
      const next = `${source.slice(0, bounds.start)}${fenced}${source.slice(bounds.end)}`;
      const caret = bounds.start + 4 + (selection.start - bounds.start);
      return {
        source: next,
        selection: { start: caret, end: caret + (selection.end - selection.start) },
      };
    }
    if (type === "divider") {
      return RichTextSourceEditor.insertDivider(source, selection);
    }
    const allMatch = lines.every((line) => RichTextSourceEditor.lineTypeOf(line) === type);
    const target = toggle && allMatch ? "paragraph" : type;
    let number = 0;
    let firstOldPrefix = 0;
    let firstNewPrefix = 0;
    const rewritten = lines.map((line, index) => {
      const match = RichTextSourceEditor.#LINE_PREFIX.exec(line);
      const indentation = match?.[1] ?? "";
      const oldPrefix = match?.[0] ?? "";
      const content = line.slice(oldPrefix.length);
      number += 1;
      const keepIndent = target === "bullet" || target === "ordered" || target === "task";
      const prefix = RichTextSourceEditor.#prefixFor(target, number, keepIndent ? indentation : "");
      if (index === 0) {
        firstOldPrefix = oldPrefix.length;
        firstNewPrefix = prefix.length;
      }
      return `${prefix}${content}`;
    });
    const replaced = rewritten.join("\n");
    const next = `${source.slice(0, bounds.start)}${replaced}${source.slice(bounds.end)}`;
    if (selection.start === selection.end && lines.length === 1) {
      const caret = Math.max(
        bounds.start + firstNewPrefix,
        selection.start + firstNewPrefix - firstOldPrefix,
      );
      return { source: next, selection: { start: caret, end: caret } };
    }
    return {
      source: next,
      selection: { start: bounds.start, end: bounds.start + replaced.length },
    };
  }

  static #prefixFor(type: RichTextBlockType, number: number, indentation: string): string {
    switch (type) {
      case "heading1": {
        return "# ";
      }
      case "heading2": {
        return "## ";
      }
      case "heading3": {
        return "### ";
      }
      case "bullet": {
        return `${indentation}- `;
      }
      case "ordered": {
        return `${indentation}${String(number)}. `;
      }
      case "task": {
        return `${indentation}- [ ] `;
      }
      case "quote": {
        return "> ";
      }
      case "paragraph":
      case "code":
      case "divider": {
        return "";
      }
    }
  }

  /** Indents (`1`) or outdents (`-1`) the list lines in the selection by one level. */
  static indent(
    source: string,
    selection: RichTextSourceSelection,
    direction: 1 | -1,
  ): RichTextSourceEdit | null {
    const bounds = RichTextSourceEditor.#lineBounds(source, selection);
    const lines = source.slice(bounds.start, bounds.end).split("\n");
    let firstDelta = 0;
    let totalDelta = 0;
    const rewritten = lines.map((line, index) => {
      const type = RichTextSourceEditor.lineTypeOf(line);
      if (type !== "bullet" && type !== "ordered" && type !== "task") {
        return line;
      }
      const leading = direction === 1 ? "" : (/^( {1,4}|\t)/u.exec(line)?.[0] ?? "");
      const next = direction === 1 ? `    ${line}` : line.slice(leading.length);
      if (next !== line) {
        const delta = next.length - line.length;
        if (index === 0) {
          firstDelta = delta;
        }
        totalDelta += delta;
      }
      return next;
    });
    if (rewritten.every((line, index) => line === lines[index])) {
      return null;
    }
    const next = `${source.slice(0, bounds.start)}${rewritten.join("\n")}${source.slice(bounds.end)}`;
    return {
      source: next,
      selection: {
        start: Math.max(bounds.start, selection.start + firstDelta),
        end: Math.max(bounds.start, selection.end + totalDelta),
      },
    };
  }

  static insertLink(
    source: string,
    selection: RichTextSourceSelection,
    href: string,
    text?: string,
  ): RichTextSourceEdit {
    const label =
      selection.end > selection.start
        ? source.slice(selection.start, selection.end)
        : (text ?? href);
    const destination = /[\s()<>]/u.test(href) ? `<${href}>` : href;
    const inserted = `[${label}](${destination})`;
    const next = `${source.slice(0, selection.start)}${inserted}${source.slice(selection.end)}`;
    const caret = selection.start + inserted.length;
    return { source: next, selection: { start: caret, end: caret } };
  }

  static insertDivider(source: string, selection: RichTextSourceSelection): RichTextSourceEdit {
    const before = source.slice(0, selection.start);
    const after = source.slice(selection.end);
    let lead = "\n\n";
    if (before.length === 0 || before.endsWith("\n\n")) {
      lead = "";
    } else if (before.endsWith("\n")) {
      lead = "\n";
    }
    const inserted = `${lead}---\n\n`;
    const next = `${before}${inserted}${after.replace(/^\n+/u, "")}`;
    const caret = before.length + inserted.length;
    return { source: next, selection: { start: caret, end: caret } };
  }

  /** Flips the checkbox of the task line containing `offset`. */
  static toggleTaskAt(source: string, offset: number): RichTextSourceEdit | null {
    const bounds = RichTextSourceEditor.#lineBounds(source, { start: offset, end: offset });
    const line = source.slice(bounds.start, bounds.end);
    const match = RichTextSourceEditor.#TASK_LINE.exec(line);
    if (match === null) {
      return null;
    }
    const boxIndex = line.indexOf("[") + 1;
    const nextChar = (match[4] ?? " ").trim().length === 0 ? "x" : " ";
    const nextLine = `${line.slice(0, boxIndex)}${nextChar}${line.slice(boxIndex + 1)}`;
    return {
      source: `${source.slice(0, bounds.start)}${nextLine}${source.slice(bounds.end)}`,
      selection: { start: offset, end: offset },
    };
  }

  static #insideFence(source: string, offset: number): boolean {
    let open = false;
    for (const line of source.slice(0, offset).split("\n")) {
      if (/^ {0,3}(?:`{3,}|~{3,})/u.test(line)) {
        open = !open;
      }
    }
    return open;
  }

  /**
   * When a single newline was just typed after a list or quote line, continues the list with a new
   * marker (incrementing ordered numbers and unchecking tasks), or exits it when the line was an
   * empty item.
   */
  static continueBlock(
    previous: string,
    next: string,
    selection: RichTextSourceSelection,
  ): RichTextSourceEdit | null {
    const caret = selection.end;
    if (
      selection.start !== selection.end ||
      next.length !== previous.length + 1 ||
      next.charAt(caret - 1) !== "\n" ||
      `${next.slice(0, caret - 1)}${next.slice(caret)}` !== previous
    ) {
      return null;
    }
    const lineStart = next.lastIndexOf("\n", caret - 2) + 1;
    const line = next.slice(lineStart, caret - 1);
    if (RichTextSourceEditor.#insideFence(next, lineStart)) {
      return null;
    }
    const continuation = RichTextSourceEditor.#continuationFor(line);
    if (continuation === null) {
      return null;
    }
    if (continuation.empty) {
      // Enter on an empty item ends the list: drop the marker and the newline just typed.
      const exited = `${next.slice(0, lineStart)}${next.slice(caret)}`;
      return { source: exited, selection: { start: lineStart, end: lineStart } };
    }
    const inserted = `${next.slice(0, caret)}${continuation.prefix}${next.slice(caret)}`;
    const nextCaret = caret + continuation.prefix.length;
    return { source: inserted, selection: { start: nextCaret, end: nextCaret } };
  }

  static #continuationFor(
    line: string,
  ): { readonly prefix: string; readonly empty: boolean } | null {
    const task = RichTextSourceEditor.#TASK_LINE.exec(line);
    if (task !== null) {
      return {
        prefix: `${task[1] ?? ""}${task[2] ?? "-"}${task[3] ?? " "}[ ] `,
        empty: (task[6] ?? "").trim().length === 0,
      };
    }
    const ordered = RichTextSourceEditor.#ORDERED_LINE.exec(line);
    if (ordered !== null) {
      const number = Number(ordered[2] ?? "1") + 1;
      return {
        prefix: `${ordered[1] ?? ""}${String(number)}${ordered[3] ?? "."}${ordered[4] ?? " "}`,
        empty: (ordered[5] ?? "").trim().length === 0,
      };
    }
    const bullet = RichTextSourceEditor.#BULLET_LINE.exec(line);
    if (bullet !== null) {
      return {
        prefix: `${bullet[1] ?? ""}${bullet[2] ?? "-"}${bullet[3] ?? " "}`,
        empty: (bullet[4] ?? "").trim().length === 0,
      };
    }
    const quote = RichTextSourceEditor.#QUOTE_LINE.exec(line);
    if (quote !== null) {
      return { prefix: "> ", empty: (quote[2] ?? "").trim().length === 0 };
    }
    return null;
  }
}
