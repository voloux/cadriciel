import { RichTextInlineEngine } from "./rich_text_inline_engine.js";
import { RichTextLinkSanitizer } from "./rich_text_link_sanitizer.js";

import type { RichTextInlineNode } from "../types/rich_text_inline_node.js";
import type { RichTextInlineToken } from "../types/rich_text_inline_token.js";
import type { RichTextMark } from "../types/rich_text_mark.js";
import type { RichTextSpan } from "../types/rich_text_span.js";

/**
 * A CommonMark-compatible inline tokenizer for emphasis (`*`, `_`), strikethrough (`~~`), code
 * spans, links, autolinks, underline and other mark tags, escapes, entities, hard breaks, and GFM
 * bare-URL autolinks. Every token keeps its source range so the same pass powers document import
 * and live source highlighting.
 */
export class RichTextMarkdownInlineParser {
  static readonly #ESCAPABLE = new Set("!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~");
  static readonly #WHITESPACE = /\s/u;
  static readonly #PUNCTUATION = /[\p{P}\p{S}]/u;
  static readonly #ENTITY = /^&(?:#(\d{1,7})|#[xX]([\da-fA-F]{1,6})|([a-zA-Z][a-zA-Z\d]{1,31}));/u;
  static readonly #NAMED_ENTITIES: ReadonlyMap<string, string> = new Map([
    ["amp", "&"],
    ["lt", "<"],
    ["gt", ">"],
    ["quot", '"'],
    ["apos", "'"],
    ["nbsp", "\u00A0"],
    ["mdash", "\u2014"],
    ["ndash", "\u2013"],
    ["hellip", "\u2026"],
    ["copy", "\u00A9"],
    ["reg", "\u00AE"],
    ["trade", "\u2122"],
    ["laquo", "\u00AB"],
    ["raquo", "\u00BB"],
    ["lsquo", "\u2018"],
    ["rsquo", "\u2019"],
    ["ldquo", "\u201C"],
    ["rdquo", "\u201D"],
    ["bull", "\u2022"],
    ["middot", "\u00B7"],
    ["times", "\u00D7"],
    ["deg", "\u00B0"],
    ["euro", "\u20AC"],
  ]);
  static readonly #TAG_MARKS: ReadonlyMap<string, RichTextMark> = new Map([
    ["u", "underline"],
    ["ins", "underline"],
    ["b", "bold"],
    ["strong", "bold"],
    ["i", "italic"],
    ["em", "italic"],
    ["s", "strike"],
    ["del", "strike"],
    ["strike", "strike"],
    ["code", "code"],
  ]);
  static readonly #TAG_PATTERN = /^<(\/?)([a-zA-Z]+)\s*>/u;
  static readonly #BREAK_TAG = /^<br\s*\/?>/iu;
  static readonly #AUTOLINK =
    /^<((?:https?|mailto|tel):[^\s<>]+|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)>/iu;
  static readonly #BARE_URL = /^(?:https?:\/\/|www\.)[^\s<]+/iu;

  /** Parses inline Markdown into normalized spans. */
  static parse(source: string): readonly RichTextSpan[] {
    const spans: RichTextSpan[] = [];
    for (const token of RichTextMarkdownInlineParser.tokenize(source)) {
      if (token.kind === "text") {
        spans.push(RichTextInlineEngine.createSpan(token.text, token.marks, token.link));
      }
    }
    return RichTextInlineEngine.normalize(spans);
  }

  static tokenize(source: string, offset = 0): readonly RichTextInlineToken[] {
    const nodes = RichTextMarkdownInlineParser.#scan(source, offset);
    RichTextMarkdownInlineParser.#processTags(nodes);
    RichTextMarkdownInlineParser.#processEmphasis(nodes);
    return RichTextMarkdownInlineParser.#emit(nodes);
  }

  static #node(
    kind: RichTextInlineNode["kind"],
    text: string,
    sourceStart: number,
    sourceEnd: number,
  ): RichTextInlineNode {
    return {
      kind,
      text,
      sourceStart,
      sourceEnd,
      marks: new Set(),
      link: undefined,
      char: "",
      count: 0,
      consumedLeft: 0,
      consumedRight: 0,
      canOpen: false,
      canClose: false,
      active: true,
      tagMark: undefined,
      tagClosing: false,
      children: [],
    };
  }

  static #isWhitespace(char: string | undefined): boolean {
    return char === undefined || RichTextMarkdownInlineParser.#WHITESPACE.test(char);
  }

  static #isPunctuation(char: string | undefined): boolean {
    return char !== undefined && RichTextMarkdownInlineParser.#PUNCTUATION.test(char);
  }

  static #pushText(nodes: RichTextInlineNode[], text: string, start: number, end: number): void {
    const previous = nodes.at(-1);
    if (previous?.kind === "text" && previous.sourceEnd === start && previous.link === undefined) {
      previous.text += text;
      previous.sourceEnd = end;
      return;
    }
    nodes.push(RichTextMarkdownInlineParser.#node("text", text, start, end));
  }

  static #scan(source: string, offset: number): RichTextInlineNode[] {
    const nodes: RichTextInlineNode[] = [];
    let index = 0;
    while (index < source.length) {
      const char = source.charAt(index);
      const at = offset + index;

      if (char === "\\") {
        const next = source.charAt(index + 1);
        if (next === "\n") {
          nodes.push(RichTextMarkdownInlineParser.#node("syntax", "\\", at, at + 1));
          RichTextMarkdownInlineParser.#pushText(nodes, "\n", at + 1, at + 2);
          index += 2;
          continue;
        }
        if (RichTextMarkdownInlineParser.#ESCAPABLE.has(next)) {
          nodes.push(RichTextMarkdownInlineParser.#node("syntax", "\\", at, at + 1));
          RichTextMarkdownInlineParser.#pushText(nodes, next, at + 1, at + 2);
          index += 2;
          continue;
        }
        RichTextMarkdownInlineParser.#pushText(nodes, "\\", at, at + 1);
        index += 1;
        continue;
      }

      if (char === "`") {
        const consumed = RichTextMarkdownInlineParser.#scanCodeSpan(source, index, offset, nodes);
        index += consumed;
        continue;
      }

      if (char === "*" || char === "_" || char === "~") {
        let end = index;
        while (source.charAt(end) === char) {
          end += 1;
        }
        const count = end - index;
        if (char === "~" && count > 2) {
          RichTextMarkdownInlineParser.#pushText(nodes, source.slice(index, end), at, offset + end);
          index = end;
          continue;
        }
        const before = index > 0 ? source.charAt(index - 1) : undefined;
        const after = end < source.length ? source.charAt(end) : undefined;
        const leftFlanking =
          !RichTextMarkdownInlineParser.#isWhitespace(after) &&
          (!RichTextMarkdownInlineParser.#isPunctuation(after) ||
            RichTextMarkdownInlineParser.#isWhitespace(before) ||
            RichTextMarkdownInlineParser.#isPunctuation(before));
        const rightFlanking =
          !RichTextMarkdownInlineParser.#isWhitespace(before) &&
          (!RichTextMarkdownInlineParser.#isPunctuation(before) ||
            RichTextMarkdownInlineParser.#isWhitespace(after) ||
            RichTextMarkdownInlineParser.#isPunctuation(after));
        const node = RichTextMarkdownInlineParser.#node(
          "delim",
          source.slice(index, end),
          at,
          offset + end,
        );
        node.char = char;
        node.count = count;
        if (char === "_") {
          node.canOpen =
            leftFlanking && (!rightFlanking || RichTextMarkdownInlineParser.#isPunctuation(before));
          node.canClose =
            rightFlanking && (!leftFlanking || RichTextMarkdownInlineParser.#isPunctuation(after));
        } else {
          node.canOpen = leftFlanking;
          node.canClose = rightFlanking;
        }
        nodes.push(node);
        index = end;
        continue;
      }

      if (char === "[") {
        const consumed = RichTextMarkdownInlineParser.#scanLink(source, index, offset, nodes);
        if (consumed > 0) {
          index += consumed;
          continue;
        }
        RichTextMarkdownInlineParser.#pushText(nodes, "[", at, at + 1);
        index += 1;
        continue;
      }

      if (char === "<") {
        const rest = source.slice(index);
        const breakMatch = RichTextMarkdownInlineParser.#BREAK_TAG.exec(rest);
        if (breakMatch !== null) {
          const length = breakMatch[0].length;
          nodes.push(RichTextMarkdownInlineParser.#node("syntax", breakMatch[0], at, at + length));
          RichTextMarkdownInlineParser.#pushText(nodes, "\n", at + length, at + length);
          index += length;
          continue;
        }
        const autolink = RichTextMarkdownInlineParser.#AUTOLINK.exec(rest);
        if (autolink !== null) {
          const target = autolink[1] ?? "";
          const href = RichTextLinkSanitizer.sanitize(
            target.includes("@") && !target.includes(":") ? `mailto:${target}` : target,
          );
          const length = autolink[0].length;
          if (href !== undefined) {
            const open = RichTextMarkdownInlineParser.#node("syntax", "<", at, at + 1);
            const text = RichTextMarkdownInlineParser.#node(
              "text",
              target,
              at + 1,
              at + length - 1,
            );
            const close = RichTextMarkdownInlineParser.#node(
              "syntax",
              ">",
              at + length - 1,
              at + length,
            );
            open.link = href;
            text.link = href;
            close.link = href;
            nodes.push(open, text, close);
            index += length;
            continue;
          }
        }
        const tag = RichTextMarkdownInlineParser.#TAG_PATTERN.exec(rest);
        const tagMark =
          tag === null
            ? undefined
            : RichTextMarkdownInlineParser.#TAG_MARKS.get((tag[2] ?? "").toLowerCase());
        if (tag !== null && tagMark !== undefined) {
          const length = tag[0].length;
          const node = RichTextMarkdownInlineParser.#node("tag", tag[0], at, at + length);
          node.tagMark = tagMark;
          node.tagClosing = tag[1] === "/";
          nodes.push(node);
          index += length;
          continue;
        }
        RichTextMarkdownInlineParser.#pushText(nodes, "<", at, at + 1);
        index += 1;
        continue;
      }

      if (char === "&") {
        const entity = RichTextMarkdownInlineParser.#ENTITY.exec(source.slice(index));
        const decoded =
          entity === null ? undefined : RichTextMarkdownInlineParser.#decodeEntity(entity);
        if (entity !== null && decoded !== undefined) {
          RichTextMarkdownInlineParser.#pushText(nodes, decoded, at, at + entity[0].length);
          index += entity[0].length;
          continue;
        }
        RichTextMarkdownInlineParser.#pushText(nodes, "&", at, at + 1);
        index += 1;
        continue;
      }

      if (char === "\n") {
        // A newline reaching the inline layer is a hard break; trailing spaces before it are
        // the two-space hard-break marker and belong to syntax.
        const previous = nodes.at(-1);
        if (previous?.kind === "text" && previous.text.endsWith("  ")) {
          const trimmed = previous.text.trimEnd();
          const removed = previous.text.length - trimmed.length;
          previous.text = trimmed;
          previous.sourceEnd -= removed;
          nodes.push(
            RichTextMarkdownInlineParser.#node("syntax", " ".repeat(removed), at - removed, at),
          );
        }
        RichTextMarkdownInlineParser.#pushText(nodes, "\n", at, at + 1);
        index += 1;
        continue;
      }

      const previousChar = index > 0 ? source.charAt(index - 1) : undefined;
      if (
        (char === "h" || char === "H" || char === "w" || char === "W") &&
        (previousChar === undefined || /[\s(*_~]/u.test(previousChar))
      ) {
        const urlMatch = RichTextMarkdownInlineParser.#BARE_URL.exec(source.slice(index));
        if (urlMatch !== null) {
          const token = RichTextLinkSanitizer.trimUrlToken(urlMatch[0]);
          const href = RichTextLinkSanitizer.hrefForAutolink(token);
          if (href !== undefined && token.length > 4) {
            const node = RichTextMarkdownInlineParser.#node("text", token, at, at + token.length);
            node.link = href;
            nodes.push(node);
            index += token.length;
            continue;
          }
        }
      }

      RichTextMarkdownInlineParser.#pushText(nodes, char, at, at + 1);
      index += 1;
    }
    return nodes;
  }

  static #decodeEntity(match: RegExpExecArray): string | undefined {
    const decimal = match[1];
    const hex = match[2];
    const name = match[3];
    if (decimal !== undefined || hex !== undefined) {
      const codePoint =
        decimal === undefined ? Number.parseInt(hex ?? "", 16) : Number.parseInt(decimal, 10);
      if (!Number.isFinite(codePoint) || codePoint <= 0 || codePoint > 1_114_111) {
        return "\uFFFD";
      }
      return String.fromCodePoint(codePoint);
    }
    return name === undefined ? undefined : RichTextMarkdownInlineParser.#NAMED_ENTITIES.get(name);
  }

  static #scanCodeSpan(
    source: string,
    index: number,
    offset: number,
    nodes: RichTextInlineNode[],
  ): number {
    let openEnd = index;
    while (source.charAt(openEnd) === "`") {
      openEnd += 1;
    }
    const fence = openEnd - index;
    let search = openEnd;
    while (search < source.length) {
      const closeStart = source.indexOf("`", search);
      if (closeStart === -1) {
        break;
      }
      let closeEnd = closeStart;
      while (source.charAt(closeEnd) === "`") {
        closeEnd += 1;
      }
      if (closeEnd - closeStart === fence) {
        let content = source.slice(openEnd, closeStart).replaceAll("\n", " ");
        if (
          content.length >= 2 &&
          content.startsWith(" ") &&
          content.endsWith(" ") &&
          content.trim().length > 0
        ) {
          content = content.slice(1, -1);
        }
        const at = offset + index;
        nodes.push(RichTextMarkdownInlineParser.#node("syntax", "`".repeat(fence), at, at + fence));
        const text = RichTextMarkdownInlineParser.#node(
          "text",
          content,
          offset + openEnd,
          offset + closeStart,
        );
        text.marks.add("code");
        nodes.push(text);
        nodes.push(
          RichTextMarkdownInlineParser.#node(
            "syntax",
            "`".repeat(fence),
            offset + closeStart,
            offset + closeEnd,
          ),
        );
        return closeEnd - index;
      }
      search = closeEnd;
    }
    RichTextMarkdownInlineParser.#pushText(
      nodes,
      "`".repeat(fence),
      offset + index,
      offset + openEnd,
    );
    return fence;
  }

  /** Finds the matching `]` for a `[` at `index`, skipping escapes and code spans. */
  static #findLabelEnd(source: string, index: number): number {
    let depth = 0;
    let cursor = index;
    while (cursor < source.length) {
      const char = source.charAt(cursor);
      if (char === "\\") {
        cursor += 2;
        continue;
      }
      if (char === "`") {
        let fenceEnd = cursor;
        while (source.charAt(fenceEnd) === "`") {
          fenceEnd += 1;
        }
        const fence = source.slice(cursor, fenceEnd);
        const close = source.indexOf(fence, fenceEnd);
        cursor = close === -1 ? fenceEnd : close + fence.length;
        continue;
      }
      if (char === "[") {
        depth += 1;
      } else if (char === "]") {
        depth -= 1;
        if (depth === 0) {
          return cursor;
        }
      }
      cursor += 1;
    }
    return -1;
  }

  /** Parses `(destination "optional title")` starting at `index` (the `(`). */
  static #parseDestination(
    source: string,
    index: number,
  ): { readonly href: string; readonly end: number } | null {
    let cursor = index + 1;
    while (source.charAt(cursor) === " ") {
      cursor += 1;
    }
    let href: string;
    if (source.charAt(cursor) === "<") {
      const close = source.indexOf(">", cursor + 1);
      if (close === -1) {
        return null;
      }
      href = source.slice(cursor + 1, close);
      cursor = close + 1;
    } else {
      let depth = 0;
      const start = cursor;
      while (cursor < source.length) {
        const char = source.charAt(cursor);
        if (
          char === "\\" &&
          RichTextMarkdownInlineParser.#ESCAPABLE.has(source.charAt(cursor + 1))
        ) {
          cursor += 2;
          continue;
        }
        if (char === "(") {
          depth += 1;
        } else if (char === ")") {
          if (depth === 0) {
            break;
          }
          depth -= 1;
        } else if (/\s/u.test(char)) {
          break;
        }
        cursor += 1;
      }
      href = source.slice(start, cursor).replaceAll(/\\([!-/:-@[-`{-~])/gu, "$1");
    }
    while (source.charAt(cursor) === " ") {
      cursor += 1;
    }
    const quote = source.charAt(cursor);
    if (quote === '"' || quote === "'") {
      const close = source.indexOf(quote, cursor + 1);
      if (close === -1) {
        return null;
      }
      cursor = close + 1;
      while (source.charAt(cursor) === " ") {
        cursor += 1;
      }
    }
    if (source.charAt(cursor) !== ")") {
      return null;
    }
    return { href, end: cursor + 1 };
  }

  static #scanLink(
    source: string,
    index: number,
    offset: number,
    nodes: RichTextInlineNode[],
  ): number {
    const labelEnd = RichTextMarkdownInlineParser.#findLabelEnd(source, index);
    if (labelEnd === -1 || source.charAt(labelEnd + 1) !== "(") {
      return 0;
    }
    const destination = RichTextMarkdownInlineParser.#parseDestination(source, labelEnd + 1);
    if (destination === null) {
      return 0;
    }
    const href = RichTextLinkSanitizer.sanitize(destination.href);
    const at = offset + index;
    const children = RichTextMarkdownInlineParser.tokenize(
      source.slice(index + 1, labelEnd),
      offset + index + 1,
    ).map((token) => (href === undefined ? token : { ...token, link: href }));
    const open = RichTextMarkdownInlineParser.#node("syntax", "[", at, at + 1);
    const group = RichTextMarkdownInlineParser.#node("group", "", at + 1, offset + labelEnd);
    group.children = children;
    const close = RichTextMarkdownInlineParser.#node(
      "syntax",
      source.slice(labelEnd, destination.end),
      offset + labelEnd,
      offset + destination.end,
    );
    open.link = href;
    close.link = href;
    nodes.push(open, group, close);
    return destination.end - index;
  }

  /** Matches `<u>…</u>`-style tags; unmatched tags fall back to literal text. */
  static #processTags(nodes: RichTextInlineNode[]): void {
    const openers: RichTextInlineNode[] = [];
    for (const [index, node] of nodes.entries()) {
      if (node.kind !== "tag" || node.tagMark === undefined) {
        continue;
      }
      if (!node.tagClosing) {
        openers.push(node);
        continue;
      }
      const openerIndex = openers.findLastIndex((opener) => opener.tagMark === node.tagMark);
      const opener = openers[openerIndex];
      if (openerIndex === -1 || opener === undefined) {
        node.kind = "text";
        continue;
      }
      openers.splice(openerIndex);
      const start = nodes.indexOf(opener);
      for (let inner = start + 1; inner < index; inner += 1) {
        nodes[inner]?.marks.add(node.tagMark);
      }
      opener.kind = "syntax";
      node.kind = "syntax";
    }
    for (const opener of openers) {
      opener.kind = "text";
    }
  }

  /** The CommonMark "process emphasis" algorithm, extended with GFM strikethrough. */
  static #processEmphasis(nodes: RichTextInlineNode[]): void {
    for (let closerIndex = 0; closerIndex < nodes.length; closerIndex += 1) {
      const closer = nodes[closerIndex];
      if (closer?.kind !== "delim" || !closer.canClose) {
        continue;
      }
      while (closer.count > 0) {
        let matched = false;
        for (let openerIndex = closerIndex - 1; openerIndex >= 0; openerIndex -= 1) {
          const opener = nodes[openerIndex];
          if (
            opener?.kind !== "delim" ||
            !opener.active ||
            !opener.canOpen ||
            opener.count === 0 ||
            opener.char !== closer.char
          ) {
            continue;
          }
          if (closer.char === "~" && opener.count !== closer.count) {
            continue;
          }
          if (
            closer.char !== "~" &&
            (opener.canClose || closer.canOpen) &&
            (opener.count + closer.count) % 3 === 0 &&
            (opener.count % 3 !== 0 || closer.count % 3 !== 0)
          ) {
            continue;
          }
          const use = closer.char === "~" ? closer.count : Math.min(2, opener.count, closer.count);
          let mark: RichTextMark = "italic";
          if (closer.char === "~") {
            mark = "strike";
          } else if (use === 2) {
            mark = "bold";
          }
          for (let inner = openerIndex + 1; inner < closerIndex; inner += 1) {
            const node = nodes[inner];
            if (node === undefined) {
              continue;
            }
            node.marks.add(mark);
            if (node.kind === "delim") {
              node.active = false;
            }
          }
          opener.count -= use;
          opener.consumedRight += use;
          closer.count -= use;
          closer.consumedLeft += use;
          matched = true;
          break;
        }
        if (!matched) {
          break;
        }
      }
      if (closer.count === 0) {
        closer.active = false;
      }
    }
  }

  static #emit(nodes: readonly RichTextInlineNode[]): readonly RichTextInlineToken[] {
    const tokens: RichTextInlineToken[] = [];
    const push = (
      kind: RichTextInlineToken["kind"],
      text: string,
      start: number,
      end: number,
      marks: readonly RichTextMark[],
      link: string | undefined,
    ): void => {
      if (text.length === 0 && start === end) {
        return;
      }
      const normalized = RichTextInlineEngine.normalizeMarks(marks);
      tokens.push(
        link === undefined
          ? { kind, text, sourceStart: start, sourceEnd: end, marks: normalized }
          : { kind, text, sourceStart: start, sourceEnd: end, marks: normalized, link },
      );
    };
    for (const node of nodes) {
      const marks = [...node.marks];
      switch (node.kind) {
        case "group": {
          for (const child of node.children) {
            push(
              child.kind,
              child.text,
              child.sourceStart,
              child.sourceEnd,
              [...child.marks, ...marks],
              child.link,
            );
          }
          break;
        }
        case "delim": {
          const leftEnd = node.sourceStart + node.consumedLeft;
          const rightStart = node.sourceEnd - node.consumedRight;
          if (node.consumedLeft > 0) {
            push(
              "syntax",
              node.char.repeat(node.consumedLeft),
              node.sourceStart,
              leftEnd,
              [],
              node.link,
            );
          }
          if (rightStart > leftEnd) {
            push(
              "text",
              node.char.repeat(rightStart - leftEnd),
              leftEnd,
              rightStart,
              marks,
              node.link,
            );
          }
          if (node.consumedRight > 0) {
            push(
              "syntax",
              node.char.repeat(node.consumedRight),
              rightStart,
              node.sourceEnd,
              [],
              node.link,
            );
          }
          break;
        }
        case "syntax": {
          push("syntax", node.text, node.sourceStart, node.sourceEnd, [], node.link);
          break;
        }
        case "text":
        case "tag": {
          push("text", node.text, node.sourceStart, node.sourceEnd, marks, node.link);
          break;
        }
      }
    }
    return tokens;
  }
}
