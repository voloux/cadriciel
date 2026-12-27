import type { RichTextPosition, RichTextRange, RichTextSelection } from "@voloux/ui/core";

import type { RichTextDomPoint } from "../types/rich_text_dom_point.web.js";

/**
 * Maps between DOM selection points and document positions for the contentEditable surface. Every
 * block renders as `[data-vx-block=index]` with its editable text inside a single
 * `[data-vx-content]` element, so a position's offset is exactly the length of the text from the
 * content start to the DOM point. Markers, checkboxes, and dividers sit outside the content element
 * and never contribute characters.
 */
export class RichTextDomSelectionController {
  static readonly BLOCK_SELECTOR = "[data-vx-block]";
  static readonly CONTENT_SELECTOR = "[data-vx-content]";
  static readonly #ELEMENT_NODE = 1;
  static readonly #TEXT_NODE = 3;
  static readonly #SHOW_TEXT = 4;

  static blockElement(root: HTMLElement, index: number): HTMLElement | null {
    return root.querySelector<HTMLElement>(`[data-vx-block="${String(index)}"]`);
  }

  static contentElement(block: Element): HTMLElement | null {
    return block.querySelector<HTMLElement>(RichTextDomSelectionController.CONTENT_SELECTOR);
  }

  static #blockIndexOf(element: Element): number {
    const htmlCtor = element.ownerDocument.defaultView?.HTMLElement;
    const value = Number(
      htmlCtor !== undefined && element instanceof htmlCtor ? element.dataset.vxBlock : undefined,
    );
    return Number.isInteger(value) && value >= 0 ? value : 0;
  }

  static #elementOf(node: Node): Element | null {
    const elementCtor = node.ownerDocument?.defaultView?.Element;
    if (
      node.nodeType === RichTextDomSelectionController.#ELEMENT_NODE &&
      elementCtor !== undefined &&
      node instanceof elementCtor
    ) {
      return node;
    }
    return node.parentElement;
  }

  static closestBlockIndex(root: HTMLElement, node: Node | null): number | null {
    if (node === null || !root.contains(node)) {
      return null;
    }
    const block = RichTextDomSelectionController.#elementOf(node)?.closest(
      RichTextDomSelectionController.BLOCK_SELECTOR,
    );
    return block === null || block === undefined || !root.contains(block)
      ? null
      : RichTextDomSelectionController.#blockIndexOf(block);
  }

  static blockText(root: HTMLElement, index: number): string | null {
    const block = RichTextDomSelectionController.blockElement(root, index);
    if (block === null) {
      return null;
    }
    const content = RichTextDomSelectionController.contentElement(block);
    return content === null ? "" : content.textContent;
  }

  /** Converts a DOM boundary point inside the editor into a document position. */
  static toPosition(root: HTMLElement, node: Node, offset: number): RichTextPosition | null {
    if (!root.contains(node)) {
      return null;
    }
    const element = RichTextDomSelectionController.#elementOf(node);
    const block = element?.closest(RichTextDomSelectionController.BLOCK_SELECTOR);
    if (block === null || block === undefined || !root.contains(block)) {
      return RichTextDomSelectionController.#positionFromContainer(root, node, offset);
    }
    const index = RichTextDomSelectionController.#blockIndexOf(block);
    const content = RichTextDomSelectionController.contentElement(block);
    if (content === null) {
      return { block: index, offset: 0 };
    }
    if (content !== node && !content.contains(node)) {
      const span = root.ownerDocument.createRange();
      span.selectNodeContents(content);
      let before: boolean;
      try {
        before = span.comparePoint(node, offset) < 0;
      } catch {
        before = false;
      }
      return { block: index, offset: before ? 0 : content.textContent.length };
    }
    const range = root.ownerDocument.createRange();
    range.setStart(content, 0);
    try {
      range.setEnd(node, offset);
    } catch {
      return { block: index, offset: 0 };
    }
    return { block: index, offset: range.toString().length };
  }

  /** Resolves points that land between blocks (on the root or a list wrapper). */
  static #positionFromContainer(
    root: HTMLElement,
    node: Node,
    offset: number,
  ): RichTextPosition | null {
    const blocks = [
      ...root.querySelectorAll<HTMLElement>(RichTextDomSelectionController.BLOCK_SELECTOR),
    ];
    if (blocks.length === 0) {
      return null;
    }
    const point = root.ownerDocument.createRange();
    try {
      point.setStart(node, offset);
    } catch {
      return null;
    }
    point.collapse(true);
    for (const block of blocks) {
      if (point.comparePoint(block, 0) >= 0) {
        return { block: RichTextDomSelectionController.#blockIndexOf(block), offset: 0 };
      }
    }
    const last = blocks.at(-1);
    if (last === undefined) {
      return null;
    }
    const content = RichTextDomSelectionController.contentElement(last);
    return {
      block: RichTextDomSelectionController.#blockIndexOf(last),
      offset: content === null ? 0 : content.textContent.length,
    };
  }

  /** Converts a document position into a DOM boundary point for placing the native caret. */
  static toDomPoint(root: HTMLElement, position: RichTextPosition): RichTextDomPoint | null {
    const block = RichTextDomSelectionController.blockElement(root, position.block);
    if (block === null) {
      return null;
    }
    const content = RichTextDomSelectionController.contentElement(block);
    if (content === null) {
      return { node: block, offset: 0 };
    }
    const walker = root.ownerDocument.createTreeWalker(
      content,
      RichTextDomSelectionController.#SHOW_TEXT,
    );
    const textCtor = root.ownerDocument.defaultView?.Text;
    let remaining = position.offset;
    let last: Text | null = null;
    let current = walker.nextNode();
    while (current !== null) {
      const text = textCtor !== undefined && current instanceof textCtor ? current : null;
      current = walker.nextNode();
      if (text === null) {
        continue;
      }
      const length = text.data.length;
      if (remaining <= length) {
        if (remaining === length && text.data.endsWith("\n")) {
          // After a trailing soft break the caret belongs on the next visual line.
          const next = textCtor !== undefined && current instanceof textCtor ? current : null;
          if (next !== null) {
            return { node: next, offset: 0 };
          }
          return { node: content, offset: Math.max(0, content.childNodes.length - 1) };
        }
        return { node: text, offset: remaining };
      }
      remaining -= length;
      last = text;
    }
    if (last === null) {
      return { node: content, offset: 0 };
    }
    return { node: last, offset: last.data.length };
  }

  static readSelection(root: HTMLElement): RichTextSelection | null {
    const selection = root.ownerDocument.getSelection();
    if (selection === null || selection.rangeCount === 0) {
      return null;
    }
    const { anchorNode, focusNode } = selection;
    if (anchorNode === null || focusNode === null) {
      return null;
    }
    const anchor = RichTextDomSelectionController.toPosition(
      root,
      anchorNode,
      selection.anchorOffset,
    );
    const focus = RichTextDomSelectionController.toPosition(root, focusNode, selection.focusOffset);
    return anchor === null || focus === null ? null : { anchor, focus };
  }

  /** Leaves out the line break at the end of a selection, or the way to the start of a block. */
  static trimLineEnd(root: HTMLElement, { anchor, focus }: RichTextSelection): RichTextSelection {
    const isForward =
      anchor.block < focus.block || (anchor.block === focus.block && anchor.offset <= focus.offset);
    const [start, end] = isForward ? [anchor, focus] : [focus, anchor];
    let { block, offset } = end;
    while (offset === 0 && block > start.block) {
      block -= 1;
      offset = RichTextDomSelectionController.blockText(root, block)?.length ?? 0;
    }
    if (
      (block > start.block || offset > start.offset) &&
      RichTextDomSelectionController.blockText(root, block)?.[offset - 1] === "\n"
    ) {
      offset -= 1;
    }
    const trimmed = { block, offset };
    return isForward ? { anchor, focus: trimmed } : { anchor: trimmed, focus };
  }

  static rangeFromStatic(root: HTMLElement, range: StaticRange): RichTextRange | null {
    const start = RichTextDomSelectionController.toPosition(
      root,
      range.startContainer,
      range.startOffset,
    );
    const end = RichTextDomSelectionController.toPosition(
      root,
      range.endContainer,
      range.endOffset,
    );
    return start === null || end === null ? null : { start, end };
  }

  /** Places the DOM selection, skipping the write when it already matches (avoids caret jitter). */
  static applySelection(root: HTMLElement, selection: RichTextSelection): boolean {
    const domSelection = root.ownerDocument.getSelection();
    if (domSelection === null) {
      return false;
    }
    const current = RichTextDomSelectionController.readSelection(root);
    if (
      current !== null &&
      current.anchor.block === selection.anchor.block &&
      current.anchor.offset === selection.anchor.offset &&
      current.focus.block === selection.focus.block &&
      current.focus.offset === selection.focus.offset
    ) {
      return false;
    }
    const anchor = RichTextDomSelectionController.toDomPoint(root, selection.anchor);
    const focus = RichTextDomSelectionController.toDomPoint(root, selection.focus);
    if (anchor === null || focus === null) {
      return false;
    }
    try {
      domSelection.setBaseAndExtent(anchor.node, anchor.offset, focus.node, focus.offset);
    } catch {
      return false;
    }
    return true;
  }

  /** The document position under viewport coordinates (used to place dropped content). */
  static positionFromPoint(
    root: HTMLElement,
    clientX: number,
    clientY: number,
  ): RichTextPosition | null {
    const document = root.ownerDocument;
    if (typeof document.caretPositionFromPoint === "function") {
      const caret = document.caretPositionFromPoint(clientX, clientY);
      if (caret !== null) {
        return RichTextDomSelectionController.toPosition(root, caret.offsetNode, caret.offset);
      }
    }
    const legacy: unknown = Reflect.get(document, "caretRangeFromPoint");
    if (typeof legacy === "function") {
      const range: unknown = Reflect.apply(legacy, document, [clientX, clientY]);
      const rangeCtor = document.defaultView?.Range;
      if (rangeCtor !== undefined && range instanceof rangeCtor) {
        return RichTextDomSelectionController.toPosition(
          root,
          range.startContainer,
          range.startOffset,
        );
      }
    }
    return null;
  }

  /** Scrolls the element holding the caret into view after programmatic edits. */
  static revealCaret(root: HTMLElement): void {
    const selection = root.ownerDocument.getSelection();
    const node = selection?.focusNode ?? null;
    if (node === null || !root.contains(node)) {
      return;
    }
    const element =
      node.nodeType === RichTextDomSelectionController.#TEXT_NODE
        ? node.parentElement
        : RichTextDomSelectionController.#elementOf(node);
    if (element !== null && typeof element.scrollIntoView === "function") {
      element.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }
}
