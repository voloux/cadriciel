import {
  RichTextClipboardParser,
  RichTextClipboardSerializer,
  RichTextPositionEngine,
  matchesShortcutKey,
} from "@voloux/ui/core";

import { RichTextDomSelectionController } from "./rich_text_dom_selection_controller.web.js";
import { RichTextInputPrimitiveController } from "./rich_text_input_primitive_controller.js";

import type {
  RichTextDeleteUnit,
  RichTextDocument,
  RichTextEngineController,
  RichTextPastePayload,
  RichTextRange,
} from "@voloux/ui/core";

import type { RichTextDomInputCallbacks } from "../types/rich_text_dom_input_callbacks.js";

/**
 * Bridges the browser's `contentEditable` events to the headless engine. Every structural edit is
 * intercepted at `beforeinput` and applied to the model, so React stays the only writer of the DOM.
 * IME composition is the one exception: the browser owns the DOM while composing, and the composed
 * text is reconciled back into the model (and the blocks remounted) afterwards.
 */
export class RichTextDomInputController {
  static readonly #DELETE_UNITS: Readonly<
    Record<string, readonly ["backward" | "forward", RichTextDeleteUnit]>
  > = {
    deleteContent: ["backward", "character"],
    deleteContentBackward: ["backward", "character"],
    deleteContentForward: ["forward", "character"],
    deleteWordBackward: ["backward", "word"],
    deleteWordForward: ["forward", "word"],
    deleteSoftLineBackward: ["backward", "line"],
    deleteSoftLineForward: ["forward", "line"],
    deleteHardLineBackward: ["backward", "line"],
    deleteHardLineForward: ["forward", "line"],
    deleteEntireSoftLine: ["backward", "line"],
  };

  static readonly #FORMAT_MARKS: Readonly<
    Record<string, "bold" | "italic" | "underline" | "strike">
  > = {
    formatBold: "bold",
    formatItalic: "italic",
    formatUnderline: "underline",
    formatStrikeThrough: "strike",
  };

  /** Input types the browser must apply itself (composition, or ones we handle elsewhere). */
  static readonly #BROWSER_OWNED = new Set([
    "insertCompositionText",
    "deleteCompositionText",
    "insertFromComposition",
    "deleteByComposition",
  ]);

  /** Input types whose content arrives through the paste, drop, and cut events instead. */
  static readonly #CLIPBOARD_OWNED = new Set([
    "insertFromPaste",
    "insertFromPasteAsQuotation",
    "insertFromDrop",
    "insertFromYank",
    "deleteByCut",
    "deleteByDrag",
  ]);

  #engine: RichTextEngineController;
  #callbacks: RichTextDomInputCallbacks = {};
  #root: HTMLElement | null = null;
  #compositionBlock: number | null = null;
  #plainPasteRequested = false;
  #suppressNextEnterBeforeInput = false;
  #dragRange: RichTextRange | null = null;
  #selectsLines = false;

  constructor(engine: RichTextEngineController) {
    this.#engine = engine;
  }

  static #isMod(event: KeyboardEvent | MouseEvent): boolean {
    return event.metaKey || event.ctrlKey;
  }

  static #defaultOpenLink(href: string): void {
    globalThis.open(href, "_blank", "noopener,noreferrer");
  }

  sync(engine: RichTextEngineController, callbacks: RichTextDomInputCallbacks): void {
    this.#engine = engine;
    this.#callbacks = callbacks;
  }

  /** Wires native listeners (React's synthetic `onBeforeInput` lacks `inputType`). */
  attach(root: HTMLElement): () => void {
    this.#root = root;
    const document = root.ownerDocument;
    const onBeforeInput = (event: InputEvent): void => {
      this.handleBeforeInput(event);
    };
    const onInput = (event: Event): void => {
      this.handleInput(event);
    };
    const onCompositionStart = (): void => {
      this.handleCompositionStart();
    };
    const onCompositionEnd = (): void => {
      this.handleCompositionEnd();
    };
    const onSelectionChange = (): void => {
      this.handleSelectionChange();
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      this.handleKeyDown(event);
    };
    const clearSuppressedEnter = (): void => {
      this.#suppressNextEnterBeforeInput = false;
    };
    const onClipboard = (event: ClipboardEvent): void => {
      this.handleClipboard(event);
    };
    const onDragStart = (event: DragEvent): void => {
      this.handleDragStart(event);
    };
    const onDragOver = (event: DragEvent): void => {
      this.handleDragOver(event);
    };
    const onDrop = (event: DragEvent): void => {
      this.handleDrop(event);
    };
    const onDragEnd = (): void => {
      this.#dragRange = null;
    };
    const onClick = (event: MouseEvent): void => {
      this.handleClick(event);
    };
    const onMouseDown = (event: MouseEvent): void => {
      this.#selectsLines = event.detail > 2;
    };
    const onMouseUp = (): void => {
      this.#finishLineSelection();
    };
    root.addEventListener("beforeinput", onBeforeInput);
    root.addEventListener("input", onInput);
    root.addEventListener("compositionstart", onCompositionStart);
    root.addEventListener("compositionend", onCompositionEnd);
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("keyup", clearSuppressedEnter);
    root.addEventListener("blur", clearSuppressedEnter);
    root.addEventListener("copy", onClipboard);
    root.addEventListener("cut", onClipboard);
    root.addEventListener("paste", onClipboard);
    root.addEventListener("dragstart", onDragStart);
    root.addEventListener("dragover", onDragOver);
    root.addEventListener("drop", onDrop);
    root.addEventListener("dragend", onDragEnd);
    root.addEventListener("click", onClick);
    root.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mouseup", onMouseUp);
    document.addEventListener("selectionchange", onSelectionChange);
    return (): void => {
      root.removeEventListener("beforeinput", onBeforeInput);
      root.removeEventListener("input", onInput);
      root.removeEventListener("compositionstart", onCompositionStart);
      root.removeEventListener("compositionend", onCompositionEnd);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("keyup", clearSuppressedEnter);
      root.removeEventListener("blur", clearSuppressedEnter);
      root.removeEventListener("copy", onClipboard);
      root.removeEventListener("cut", onClipboard);
      root.removeEventListener("paste", onClipboard);
      root.removeEventListener("dragstart", onDragStart);
      root.removeEventListener("dragover", onDragOver);
      root.removeEventListener("drop", onDrop);
      root.removeEventListener("dragend", onDragEnd);
      root.removeEventListener("click", onClick);
      root.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("selectionchange", onSelectionChange);
      if (this.#root === root) {
        this.#root = null;
      }
    };
  }

  // ---------------------------------------------------------------------------------------
  // Selection
  // ---------------------------------------------------------------------------------------

  #isFocused(root: HTMLElement): boolean {
    const active = root.ownerDocument.activeElement;
    return active !== null && (active === root || root.contains(active));
  }

  /** Adopts the DOM selection into the model before an edit, in case `selectionchange` lags. */
  #adoptDomSelection(root: HTMLElement): void {
    const selection = RichTextDomSelectionController.readSelection(root);
    if (selection !== null) {
      this.#engine.setSelection(selection);
    }
  }

  handleSelectionChange(): void {
    const root = this.#root;
    if (root === null || this.#engine.getState().composing || this.#compositionBlock !== null) {
      return;
    }
    const domSelection = root.ownerDocument.getSelection();
    const anchor = domSelection?.anchorNode ?? null;
    if (anchor === null || !root.contains(anchor)) {
      return;
    }
    this.#adoptDomSelection(root);
  }

  /**
   * A triple click selects a line or a block. Chrome and Safari add the start of the next one, so
   * that an edit would join the two.
   */
  #finishLineSelection(): void {
    const root = this.#root;
    if (root === null || !this.#selectsLines) {
      return;
    }
    this.#selectsLines = false;
    const selection = RichTextDomSelectionController.readSelection(root);
    if (selection !== null) {
      const trimmed = RichTextDomSelectionController.trimLineEnd(root, selection);
      RichTextDomSelectionController.applySelection(root, trimmed);
      this.#engine.setSelection(trimmed);
    }
  }

  /** Mirrors the model selection into the DOM after renders (no-op while composing). */
  syncDomSelection(reveal: boolean): void {
    const root = this.#root;
    if (root === null || !this.#isFocused(root)) {
      return;
    }
    const state = this.#engine.getState();
    if (state.composing || state.mode !== "document") {
      return;
    }
    RichTextDomSelectionController.applySelection(root, state.selection);
    if (reveal) {
      RichTextDomSelectionController.revealCaret(root);
    }
  }

  focus(): void {
    const root = this.#root;
    if (root === null) {
      return;
    }
    if (!this.#isFocused(root)) {
      root.focus({ preventScroll: true });
    }
    RichTextDomSelectionController.applySelection(root, this.#engine.getState().selection);
  }

  blur(): void {
    this.#root?.blur();
  }

  // ---------------------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------------------

  handleBeforeInput(event: InputEvent): void {
    const root = this.#root;
    if (root === null) {
      return;
    }
    const type = event.inputType;
    if (
      this.#suppressNextEnterBeforeInput &&
      (type === "insertParagraph" || type === "insertLineBreak")
    ) {
      this.#suppressNextEnterBeforeInput = false;
      event.preventDefault();
      return;
    }
    this.#suppressNextEnterBeforeInput = false;
    if (RichTextDomInputController.#BROWSER_OWNED.has(type) || event.isComposing) {
      return;
    }
    if (RichTextDomInputController.#CLIPBOARD_OWNED.has(type)) {
      event.preventDefault();
      return;
    }
    if (!event.cancelable) {
      // Some Android keyboards emit non-cancelable input; the `input` fallback reconciles it.
      return;
    }
    event.preventDefault();
    this.#adoptDomSelection(root);
    this.#applyInputType(root, event);
  }

  #applyInputType(root: HTMLElement, event: InputEvent): void {
    const engine = this.#engine;
    const type = event.inputType;
    const deletion = RichTextDomInputController.#DELETE_UNITS[type];
    if (deletion !== undefined) {
      engine.deleteContent(deletion[0], deletion[1]);
      return;
    }
    const mark = RichTextDomInputController.#FORMAT_MARKS[type];
    if (mark !== undefined) {
      engine.execute({ type: "toggleMark", mark });
      return;
    }
    switch (type) {
      case "insertText": {
        const text = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
        engine.insertText(text);
        break;
      }
      case "insertReplacementText": {
        const text = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
        const target = event.getTargetRanges().at(0);
        const range =
          target === undefined
            ? null
            : RichTextDomSelectionController.rangeFromStatic(root, target);
        engine.insertText(text, range ?? undefined);
        break;
      }
      case "insertParagraph": {
        engine.insertParagraph();
        break;
      }
      case "insertLineBreak": {
        engine.insertLineBreak();
        break;
      }
      case "historyUndo": {
        engine.undo();
        break;
      }
      case "historyRedo": {
        engine.redo();
        break;
      }
      default: {
        // Unsupported structural input (for example `insertOrderedList` from execCommand) is
        // dropped; the model, not the browser, decides document structure.
        break;
      }
    }
  }

  /** Fallback for input the browser applied without a cancelable `beforeinput`. */
  handleInput(event: Event): void {
    const root = this.#root;
    if (root === null || this.#compositionBlock !== null || this.#engine.getState().composing) {
      return;
    }
    const inputEventCtor = root.ownerDocument.defaultView?.InputEvent;
    if (inputEventCtor !== undefined && event instanceof inputEventCtor && event.isComposing) {
      return;
    }
    this.#reconcileFocusedBlock(root);
  }

  #reconcileFocusedBlock(root: HTMLElement): void {
    const domSelection = root.ownerDocument.getSelection();
    const index = RichTextDomSelectionController.closestBlockIndex(
      root,
      domSelection?.focusNode ?? null,
    );
    const caret = RichTextDomSelectionController.readSelection(root)?.focus ?? null;
    if (index === null || caret === null) {
      this.#engine.refreshView();
      return;
    }
    const text = RichTextDomSelectionController.blockText(root, index);
    if (text === null) {
      this.#engine.refreshView();
      return;
    }
    this.#engine.reconcileBlockText(index, text, caret);
  }

  handleCompositionStart(): void {
    const root = this.#root;
    if (root === null) {
      return;
    }
    this.#adoptDomSelection(root);
    const selection = this.#engine.getState().selection;
    if (selection.anchor.block !== selection.focus.block && this.#callbacks.flush !== undefined) {
      this.#callbacks.flush(() => {
        this.#engine.beginComposition();
      });
    } else {
      this.#engine.beginComposition();
    }
    this.#compositionBlock = this.#engine.getState().selection.focus.block;
  }

  handleCompositionEnd(): void {
    const root = this.#root;
    const block = this.#compositionBlock;
    this.#compositionBlock = null;
    if (root === null || block === null) {
      return;
    }
    const text = RichTextDomSelectionController.blockText(root, block);
    const caret = RichTextDomSelectionController.readSelection(root)?.focus ?? { block, offset: 0 };
    if (text === null) {
      this.#engine.endComposition(block, "", caret);
      this.#engine.refreshView();
      return;
    }
    this.#engine.endComposition(
      block,
      text,
      caret.block === block ? caret : { block, offset: text.length },
    );
  }

  handleKeyDown(event: KeyboardEvent): void {
    // keyCode 229 marks keys an IME is processing.
    // oxlint-disable-next-line typescript/no-deprecated -- the only signal for IME keys in some browsers
    if (event.isComposing || event.keyCode === 229) {
      return;
    }
    this.#suppressNextEnterBeforeInput = false;
    const root = this.#root;
    if (root !== null) {
      this.#adoptDomSelection(root);
    }
    const handled =
      this.#callbacks.onKeyDown?.(RichTextInputPrimitiveController.toKeyEvent(event)) === true;
    if (handled) {
      if (event.key === "Enter") {
        this.#suppressNextEnterBeforeInput = true;
      }
      event.preventDefault();
      return;
    }
    const mod = RichTextDomInputController.#isMod(event);
    if (mod && !event.altKey && matchesShortcutKey(event, "z")) {
      event.preventDefault();
      if (event.shiftKey) {
        this.#engine.redo();
      } else {
        this.#engine.undo();
      }
      return;
    }
    if (event.ctrlKey && !event.metaKey && !event.shiftKey && matchesShortcutKey(event, "y")) {
      event.preventDefault();
      this.#engine.redo();
      return;
    }
    if (mod && !event.altKey && !event.shiftKey && matchesShortcutKey(event, "a")) {
      event.preventDefault();
      this.#engine.selectAll();
      return;
    }
    this.#plainPasteRequested = mod && event.shiftKey && matchesShortcutKey(event, "v");
  }

  // ---------------------------------------------------------------------------------------
  // Clipboard and drag and drop
  // ---------------------------------------------------------------------------------------

  static #writeFragment(data: DataTransfer, fragment: RichTextDocument): void {
    data.setData("text/plain", RichTextClipboardSerializer.toPlainText(fragment));
    data.setData("text/html", RichTextClipboardSerializer.toHtml(fragment));
    data.setData(
      RichTextClipboardSerializer.MIME_TYPE,
      RichTextClipboardSerializer.toJson(fragment),
    );
  }

  /** Converts clipboard or drag data into a fragment: native JSON, then HTML, then text. */
  #readPayload(root: HTMLElement, data: DataTransfer, plain: boolean): RichTextPastePayload | null {
    const text = data.getData("text/plain");
    const inCode = this.#engine.getState().formatting.inCodeBlock;
    if (!plain && !inCode) {
      const json = data.getData(RichTextClipboardSerializer.MIME_TYPE);
      const native = json.length > 0 ? RichTextClipboardSerializer.fromJson(json) : null;
      if (native !== null) {
        return {
          fragment: native,
          plainText: text.length > 0 ? text : RichTextClipboardSerializer.toPlainText(native),
        };
      }
      const html = data.getData("text/html");
      const parserCtor = root.ownerDocument.defaultView?.DOMParser;
      if (html.length > 0 && parserCtor !== undefined) {
        const parsed = new parserCtor().parseFromString(html, "text/html");
        const fragment = RichTextClipboardParser.fromHtml(parsed.body);
        return {
          fragment,
          plainText: text.length > 0 ? text : RichTextClipboardSerializer.toPlainText(fragment),
        };
      }
    }
    if (text.length === 0) {
      return null;
    }
    return {
      fragment: RichTextClipboardParser.fromPlainText(text, !plain && !inCode),
      plainText: text,
    };
  }

  handleClipboard(event: ClipboardEvent): void {
    const root = this.#root;
    const data = event.clipboardData;
    if (root === null || data === null) {
      return;
    }
    this.#adoptDomSelection(root);
    const engine = this.#engine;
    const state = engine.getState();
    if (event.type === "paste") {
      event.preventDefault();
      const plain = this.#plainPasteRequested;
      this.#plainPasteRequested = false;
      if (state.disabled || state.readOnly) {
        return;
      }
      if (state.formatting.inCodeBlock) {
        const text = data.getData("text/plain");
        if (text.length > 0) {
          engine.insertText(text);
        }
        return;
      }
      const payload = this.#readPayload(root, data, plain);
      if (payload !== null) {
        engine.insertFragment(payload);
      }
      return;
    }
    if (RichTextPositionEngine.isCollapsed(state.selection)) {
      return;
    }
    event.preventDefault();
    RichTextDomInputController.#writeFragment(data, engine.getFragment());
    if (event.type === "cut") {
      engine.deleteRange(RichTextPositionEngine.toRange(state.selection));
    }
  }

  handleDragStart(event: DragEvent): void {
    const root = this.#root;
    const data = event.dataTransfer;
    if (root === null || data === null) {
      return;
    }
    this.#adoptDomSelection(root);
    const state = this.#engine.getState();
    if (RichTextPositionEngine.isCollapsed(state.selection)) {
      this.#dragRange = null;
      return;
    }
    this.#dragRange = RichTextPositionEngine.toRange(state.selection);
    RichTextDomInputController.#writeFragment(data, this.#engine.getFragment());
    data.effectAllowed = "copyMove";
  }

  handleDragOver(event: DragEvent): void {
    const state = this.#engine.getState();
    if (state.disabled || state.readOnly) {
      return;
    }
    event.preventDefault();
    const transfer = event.dataTransfer;
    if (transfer !== null) {
      transfer.dropEffect =
        this.#dragRange !== null && !event.altKey && !event.ctrlKey ? "move" : "copy";
    }
  }

  handleDrop(event: DragEvent): void {
    const root = this.#root;
    const data = event.dataTransfer;
    if (root === null || data === null) {
      return;
    }
    event.preventDefault();
    const source = this.#dragRange;
    this.#dragRange = null;
    const state = this.#engine.getState();
    if (state.disabled || state.readOnly) {
      return;
    }
    const target = RichTextDomSelectionController.positionFromPoint(
      root,
      event.clientX,
      event.clientY,
    );
    if (target === null) {
      return;
    }
    if (source !== null && !event.altKey && !event.ctrlKey) {
      this.#engine.moveRange(source, target);
      return;
    }
    const payload = this.#readPayload(root, data, false);
    if (payload !== null) {
      this.#engine.insertFragment(payload, { start: target, end: target });
    }
  }

  // ---------------------------------------------------------------------------------------
  // Links
  // ---------------------------------------------------------------------------------------

  handleClick(event: MouseEvent): void {
    const root = this.#root;
    const target = event.target;
    const elementCtor = root?.ownerDocument.defaultView?.Element;
    if (root === null || elementCtor === undefined || !(target instanceof elementCtor)) {
      return;
    }
    const link = target.closest("a[data-vx-link]");
    if (link === null || !root.contains(link)) {
      return;
    }
    const state = this.#engine.getState();
    const editable = !state.disabled && !state.readOnly;
    if (editable && !RichTextDomInputController.#isMod(event)) {
      // Plain clicks place the caret inside the link text while editing.
      event.preventDefault();
      return;
    }
    const href = link.getAttribute("href");
    event.preventDefault();
    if (href === null || href.length === 0) {
      return;
    }
    (this.#callbacks.onLinkActivate ?? RichTextDomInputController.#defaultOpenLink)(href);
  }
}
