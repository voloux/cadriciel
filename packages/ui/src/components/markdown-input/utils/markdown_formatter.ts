import { findMarkdownMarks } from "./find_markdown_marks.js";

import type { MarkdownEdit } from "../types/markdown_edit.js";
import type { MarkdownRange } from "../types/markdown_range.js";
import type { MarkdownShortcutSpec } from "../types/markdown_shortcut_spec.js";

/** Puts the marks of a shortcut into Markdown text, or takes them away where they already are. */
export class MarkdownFormatter {
  static readonly #FENCE = "```";
  static readonly #WORD = /[\p{L}\p{M}\p{N}_]+(?:['’-][\p{L}\p{M}\p{N}_]+)*/gu;
  /** What a word can follow without a space. */
  static readonly #WORD_BORDER = /(?:^|[\s\p{Ps}\p{Pi}"'])[*_]*$/u;
  /** Marks for a whole line, which stay in front of the marks for its text. */
  static readonly #LINE_START = /^\s*(?:(?:#{1,6}|[>*+-]|\d+[.)])\s+)*(?:\[[ x]\]\s+)?/iu;

  /** Continues a text that nobody has put a cursor into yet. */
  static append(text: string, shortcut: MarkdownShortcutSpec): MarkdownEdit {
    const needsLine = shortcut.lineStart !== undefined && text !== "" && !text.endsWith("\n");
    const base = needsLine ? `${text}\n` : text;
    return MarkdownFormatter.format(base, base.length, base.length, shortcut);
  }

  /** Changes a text in which the part from `start` to `end` is selected, or has the cursor. */
  static format(
    text: string,
    start: number,
    end: number,
    shortcut: MarkdownShortcutSpec,
  ): MarkdownEdit {
    // A triple click also selects the end of the line.
    const last = end > start && text[end - 1] === "\n" ? end - 1 : end;
    const lines = text.split("\n");
    const firstLine = text.slice(0, start).split("\n").length - 1;
    const lineCount = text.slice(start, last).split("\n").length;
    const selected = lines.slice(firstLine, firstLine + lineCount);
    const from = start - (text.slice(0, start).lastIndexOf("\n") + 1);
    const to = last - (text.slice(0, last).lastIndexOf("\n") + 1);

    if (shortcut.lineStart !== undefined) {
      const edits = MarkdownFormatter.#formatLines(
        selected,
        from,
        to,
        shortcut,
        shortcut.lineStart,
      );
      return MarkdownFormatter.#write(lines, firstLine, edits);
    }
    if (shortcut.marker === "`" && lineCount > 1) {
      return MarkdownFormatter.#formatCodeBlock(lines, firstLine, firstLine + lineCount - 1);
    }
    const edits = MarkdownFormatter.#formatText(selected, from, to, shortcut.marker);
    return MarkdownFormatter.#write(
      lines,
      firstLine,
      edits.some((edit) => edit !== null)
        ? edits
        : [MarkdownFormatter.#formatCursor(selected[0] ?? "", from, shortcut)],
    );
  }

  /** Marks whole lines. Empty lines between them stay as they are. */
  static #formatLines(
    lines: readonly string[],
    from: number,
    to: number,
    { marker, placeholder }: MarkdownShortcutSpec,
    lineStart: RegExp,
  ): ReadonlyArray<MarkdownEdit | null> {
    const starts = lines.map((line) => {
      const [, kept = "", marks = ""] = lineStart.exec(line) ?? [];
      return line.trim() === "" ? null : { kept, marks };
    });
    if (starts.every((start) => start === null)) {
      return lines.map((line, index) => {
        const start = line.length + marker.length;
        return index === lines.length - 1
          ? { value: `${line}${marker}${placeholder}`, start, end: start + placeholder.length }
          : null;
      });
    }
    const isMarked = starts.every(
      (start) => start === null || start.marks.trimEnd() === marker.trimEnd(),
    );
    const newMarks = isMarked ? "" : marker;
    return lines.map((line, index) => {
      const start = starts[index] ?? null;
      if (start === null) {
        return null;
      }
      const { kept, marks } = start;
      const move = (column: number): number =>
        Math.max(column + newMarks.length - marks.length, kept.length + newMarks.length);
      return {
        value: `${kept}${newMarks}${line.slice(kept.length + marks.length)}`,
        start: move(index === 0 ? from : 0),
        end: move(index === lines.length - 1 ? to : line.length),
      };
    });
  }

  /** Several lines of code become a block. */
  static #formatCodeBlock(lines: readonly string[], first: number, last: number): MarkdownEdit {
    const isFence = (index: number): boolean =>
      lines[index]?.startsWith(MarkdownFormatter.#FENCE) === true;
    // The lines around the code may be selected as well.
    const reach = isFence(first) && isFence(last) ? 0 : 1;
    const isBlock = isFence(first - reach) && isFence(last + reach);
    const head = lines.slice(0, isBlock ? first - reach : first);
    const code = isBlock
      ? lines.slice(first - reach + 1, last + reach)
      : lines.slice(first, last + 1);
    const tail = lines.slice(isBlock ? last + reach + 1 : last + 1);
    const fence = isBlock ? [] : [MarkdownFormatter.#FENCE];
    const start = [...head, ...fence, ""].join("\n").length;
    return {
      value: [...head, ...fence, ...code, ...fence, ...tail].join("\n"),
      start,
      end: start + code.join("\n").length,
    };
  }

  /** Marks the selected text of every line on its own, because marks end with their line. */
  static #formatText(
    lines: readonly string[],
    from: number,
    to: number,
    marker: string,
  ): ReadonlyArray<MarkdownEdit | null> {
    const ranges = lines.map((line, index) =>
      MarkdownFormatter.#findText(
        line,
        { start: index === 0 ? from : 0, end: index === lines.length - 1 ? to : line.length },
        marker,
      ),
    );
    const marked = lines.map((line, index) => {
      const range = ranges[index] ?? null;
      return range && MarkdownFormatter.#mark(line, range, marker, true);
    });
    const isMarked = marked.every((edit, index) => edit === null || edit.value === lines[index]);
    return isMarked
      ? lines.map((line, index) => {
          const range = ranges[index] ?? null;
          return range && MarkdownFormatter.#mark(line, range, marker, false);
        })
      : marked;
  }

  /** Changes the marked text or the word that the cursor is in. Elsewhere, a new one begins. */
  static #formatCursor(
    line: string,
    cursor: number,
    { marker, placeholder }: MarkdownShortcutSpec,
  ): MarkdownEdit {
    const { length } = marker;
    const before = line.slice(0, cursor);
    const after = line.slice(cursor);
    // A letter shows which marks a text that is typed here would get.
    const mark = findMarkdownMarks(`${before}x${after}`).find(
      (found) => found.marker === marker && found.start < cursor && cursor < found.end,
    );
    const markEnd = (mark?.end ?? 0) - 1;
    if (mark !== undefined && /^[*`]+$/u.test(line.slice(mark.start, markEnd))) {
      // Nothing is left between these marks.
      const inner = line.slice(mark.start + length, markEnd - length);
      const start = cursor - length;
      return {
        value: `${line.slice(0, mark.start)}${inner}${line.slice(markEnd)}`,
        start,
        end: start,
      };
    }
    if (mark !== undefined && /^[*`]+$/u.test(line.slice(cursor, markEnd))) {
      // The marked text is complete, and what follows is typed behind its marks.
      const text = before.trimEnd();
      const start = cursor + length;
      return {
        value: `${text}${after.slice(0, length)}${before.slice(text.length)}${after.slice(length)}`,
        start,
        end: start,
      };
    }
    const range = MarkdownFormatter.#findText(
      line,
      mark === undefined
        ? MarkdownFormatter.#findWord(line, cursor)
        : { start: mark.start + length, end: markEnd - length },
      marker,
    );
    if (range === null) {
      return MarkdownFormatter.#insert(line, cursor, marker, placeholder);
    }
    const edit = MarkdownFormatter.#mark(line, range, marker, mark === undefined);
    const start = edit.start + cursor - range.start;
    return { value: edit.value, start, end: start };
  }

  static #insert(line: string, cursor: number, marker: string, placeholder: string): MarkdownEdit {
    const column = Math.max(cursor, MarkdownFormatter.#LINE_START.exec(line)?.[0].length ?? 0);
    const before = line.slice(0, column);
    const after = line.slice(column);
    const head = `${MarkdownFormatter.#WORD_BORDER.test(before) ? "" : " "}${marker}`;
    const tail = `${marker}${/^[\p{L}\p{N}]/u.test(after) ? " " : ""}`;
    const start = column + head.length;
    return {
      value: `${before}${head}${placeholder}${tail}${after}`,
      start,
      end: start + placeholder.length,
    };
  }

  /** The word around a cursor. In front of a word or behind it, there is none. */
  static #findWord(line: string, cursor: number): MarkdownRange {
    for (const { 0: word, index: start } of line.matchAll(MarkdownFormatter.#WORD)) {
      if (start < cursor && cursor < start + word.length) {
        return { start, end: start + word.length };
      }
    }
    return { start: cursor, end: cursor };
  }

  /** What can be marked in a part of a line. `null` for spaces and marks of the whole line. */
  static #findText(
    line: string,
    { start: from, end: to }: MarkdownRange,
    marker: string,
  ): MarkdownRange | null {
    const first = Math.max(from, MarkdownFormatter.#LINE_START.exec(line)?.[0].length ?? 0);
    const selected = line.slice(first, to);
    const text = selected.trim();
    if (text === "") {
      return null;
    }
    let start = first + selected.indexOf(text);
    let end = start + text.length;
    for (const mark of findMarkdownMarks(line)) {
      // Stars inside of code would be a part of the code.
      if (mark.marker === "`" && marker !== "`" && mark.start < end && start < mark.end) {
        start = Math.min(start, mark.start);
        end = Math.max(end, mark.end);
      }
    }
    return { start, end };
  }

  /** Writes a line anew, with marks around a part of it, or without them there. */
  static #mark(
    line: string,
    { start, end }: MarkdownRange,
    marker: string,
    isOn: boolean,
  ): MarkdownEdit {
    const oldMarks = new Set<number>();
    const isMarked = new Uint8Array(line.length);
    const marks = findMarkdownMarks(line);
    for (const mark of marks.filter((found) => found.marker === marker)) {
      isMarked.fill(1, mark.start, mark.end);
      for (let index = 0; index < marker.length; index += 1) {
        oldMarks.add(mark.start + index).add(mark.end - 1 - index);
      }
    }
    isMarked.fill(isOn ? 1 : 0, start, end);
    for (const mark of marks.filter((found) => found.marker !== marker)) {
      // Two kinds of marks can lie in each other, but they cannot overlap.
      if (isMarked.subarray(mark.start, mark.end).includes(0)) {
        isMarked.fill(0, mark.start, mark.start + mark.marker.length);
        isMarked.fill(0, mark.end - mark.marker.length, mark.end);
      }
    }
    for (const { 0: space, index } of line.matchAll(/\s+/gu)) {
      const next = index + space.length;
      if (isMarked[index - 1] !== 1 || isMarked[next] !== 1) {
        isMarked.fill(0, index, next);
      }
    }

    let value = "";
    let isInside = false;
    let newStart: number | null = null;
    let newEnd = 0;
    for (let index = 0; index < line.length; index += 1) {
      if (oldMarks.has(index)) {
        continue;
      }
      if ((isMarked[index] === 1) !== isInside) {
        value += marker;
        isInside = !isInside;
      }
      if (index >= start) {
        newStart ??= value.length;
      }
      value += line.charAt(index);
      if (index < end) {
        newEnd = value.length;
      }
    }
    return {
      value: isInside ? `${value}${marker}` : value,
      start: newStart ?? newEnd,
      end: newEnd,
    };
  }

  /** Puts changed lines into their text. */
  static #write(
    lines: readonly string[],
    firstLine: number,
    edits: ReadonlyArray<MarkdownEdit | null>,
  ): MarkdownEdit {
    const result = [...lines];
    let offset = lines.slice(0, firstLine).reduce((sum, line) => sum + line.length + 1, 0);
    let start: number | null = null;
    let end = offset;
    for (const [index, edit] of edits.entries()) {
      if (edit !== null) {
        result[firstLine + index] = edit.value;
        start ??= offset + edit.start;
        end = offset + edit.end;
      }
      offset += (result[firstLine + index]?.length ?? 0) + 1;
    }
    return { value: result.join("\n"), start: start ?? end, end };
  }
}
