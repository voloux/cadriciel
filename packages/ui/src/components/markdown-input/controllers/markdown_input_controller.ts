import { BaseController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { MarkdownInputModel } from "../models/markdown_input_model.js";
import { MarkdownFormatter } from "../utils/markdown_formatter.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { MarkdownEdit } from "../types/markdown_edit.js";
import type { MarkdownInputMode } from "../types/markdown_input_mode.js";
import type { MarkdownInputState } from "../types/markdown_input_state.js";
import type { MarkdownInputSyncOptions } from "../types/markdown_input_sync_options.js";
import type { MarkdownRange } from "../types/markdown_range.js";
import type { MarkdownShortcutSpec } from "../types/markdown_shortcut_spec.js";
import type { MarkdownTextNode } from "../types/markdown_text_node.js";

export class MarkdownInputController extends BaseController<
  MarkdownInputState,
  MarkdownInputModel
> {
  static readonly MODE_TABS = MarkdownInputModel.MODE_TABS;
  static readonly SHORTCUTS = MarkdownInputModel.SHORTCUTS;

  #onChange: ((value: string) => void) | undefined;
  #onModeChange: ((mode: MarkdownInputMode) => void) | undefined;
  #pendingEdit: MarkdownEdit | null = null;
  #visitedNode: unknown = null;

  constructor(
    initialValueOrModel?: string | MarkdownInputModel,
    initialMode: MarkdownInputMode = "write",
    controlledValue = false,
    controlledMode = false,
  ) {
    super(
      initialValueOrModel instanceof MarkdownInputModel
        ? initialValueOrModel
        : new MarkdownInputModel(
            initialValueOrModel ?? "",
            initialMode,
            controlledValue,
            controlledMode,
          ),
    );
  }

  static #isTextNode(value: unknown): value is MarkdownTextNode {
    return (
      typeof value === "object" &&
      value !== null &&
      "selectionStart" in value &&
      "selectionEnd" in value
    );
  }

  syncOptions(options: MarkdownInputSyncOptions): void {
    this.#onChange = options.onChange;
    this.#onModeChange = options.onModeChange;
    this.model.syncExternal(options);
  }

  updateValue(nextValue: string): void {
    const clamped = this.model.setValue(nextValue);
    this.#onChange?.(clamped);
  }

  handleModeChange(nextMode: MarkdownInputMode): void {
    const { mode } = this.getState();
    this.model.setMode(nextMode);
    if (nextMode !== mode) {
      this.#onModeChange?.(nextMode);
    }
  }

  handleTabKeyDown(
    event: { readonly key: string; readonly preventDefault: () => void },
    index: number,
    isRtl: boolean,
    tabNodes: ReadonlyMap<MarkdownInputMode, unknown>,
  ): void {
    const tabs = MarkdownInputController.MODE_TABS;
    let nextIndex = -1;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const forward = (event.key === "ArrowRight") !== isRtl;
      nextIndex = (index + (forward ? 1 : -1) + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }
    const nextTab = tabs[nextIndex];
    if (nextTab === undefined) {
      return;
    }
    event.preventDefault();
    this.handleModeChange(nextTab.id);
    DomInteractionController.focusDomElement(tabNodes.get(nextTab.id));
  }

  /** Applies a shortcut where the cursor is, and leaves the focus in the text. */
  handleShortcut(shortcut: MarkdownShortcutSpec, textareaNode: unknown): void {
    const { disabled, maxLength, readOnly, value } = this.getState();
    if (disabled || readOnly) {
      return;
    }
    const selection = this.#readSelection(textareaNode);
    const edit =
      selection === null
        ? MarkdownFormatter.append(value, shortcut)
        : MarkdownFormatter.format(value, selection.start, selection.end, shortcut);
    DomInteractionController.focusDomElement(textareaNode);
    // Marks that do not fit any more would push the end of the text out.
    if (maxLength === undefined || edit.value.length <= Math.max(maxLength, value.length)) {
      this.#pendingEdit = edit;
      if (edit.value === value) {
        this.restoreSelection(textareaNode);
      } else {
        this.updateValue(edit.value);
      }
    }
  }

  /** Browsers put the cursor behind a text that a script has changed. This puts it back. */
  restoreSelection(textareaNode: unknown): void {
    const edit = this.#pendingEdit;
    this.#pendingEdit = null;
    const isFocused = DomInteractionController.getActiveElement(textareaNode) === textareaNode;
    if (
      isFocused &&
      edit?.value === this.getState().value &&
      MarkdownInputController.#isTextNode(textareaNode)
    ) {
      textareaNode.setSelectionRange?.(edit.start, edit.end);
    }
  }

  /** For `onMouseDown` of the bars around the text: a press beside their buttons is one of it. */
  handleBarPress(
    event: { readonly button?: number | undefined; readonly preventDefault: () => void },
    textareaNode: unknown,
  ): void {
    const { disabled, value } = this.getState();
    if (
      disabled ||
      (event.button ?? 0) !== 0 ||
      !MarkdownInputController.#isTextNode(textareaNode) ||
      DomInteractionController.isFromNestedControl(event)
    ) {
      return;
    }
    // The browser would move the focus to the page.
    event.preventDefault();
    if (this.#readSelection(textareaNode) === null) {
      textareaNode.setSelectionRange?.(value.length, value.length);
    }
    DomInteractionController.focusDomElement(textareaNode);
  }

  handleEditorKeyDown(
    event: {
      readonly key: string;
      readonly metaKey: boolean;
      readonly ctrlKey: boolean;
      readonly preventDefault: () => void;
    },
    textareaNode: unknown,
  ): void {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return;
    }
    if (event.metaKey || event.ctrlKey) {
      const lower = event.key.toLowerCase();
      if (lower === "b") {
        const boldShortcut = MarkdownInputController.SHORTCUTS[0];
        if (boldShortcut !== undefined) {
          event.preventDefault();
          this.handleShortcut(boldShortcut, textareaNode);
        }
        return;
      }
      if (lower === "i") {
        const italicShortcut = MarkdownInputController.SHORTCUTS[1];
        if (italicShortcut !== undefined) {
          event.preventDefault();
          this.handleShortcut(italicShortcut, textareaNode);
        }
      }
    }
  }

  handleFocus(textareaNode: unknown): void {
    this.#visitedNode = textareaNode;
    this.model.setFocused(true);
  }

  handleBlur(): void {
    this.model.setFocused(false);
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }

  formatCharCountLabel(): string {
    return this.model.formatCharCountLabel();
  }

  /** `null` where no cursor has been put yet. It would be in front of the text. */
  #readSelection(textareaNode: unknown): MarkdownRange | null {
    if (!MarkdownInputController.#isTextNode(textareaNode)) {
      return null;
    }
    const { selectionStart: start, selectionEnd: end } = textareaNode;
    const isPut = start !== end || textareaNode === this.#visitedNode;
    return isPut && start !== null && end !== null ? { start, end } : null;
  }

  protected override onUnmount(): void {
    this.#pendingEdit = null;
    this.#visitedNode = null;
  }
}
