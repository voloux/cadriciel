import { BaseController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { MarkdownInputModel } from "../models/markdown_input_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { MarkdownInputMode } from "../types/markdown_input_mode.js";
import type { MarkdownInputState } from "../types/markdown_input_state.js";
import type { MarkdownInputSyncOptions } from "../types/markdown_input_sync_options.js";
import type { MarkdownShortcutSpec } from "../types/markdown_shortcut_spec.js";

export class MarkdownInputController extends BaseController<
  MarkdownInputState,
  MarkdownInputModel
> {
  static readonly MODE_TABS = MarkdownInputModel.MODE_TABS;
  static readonly SHORTCUTS = MarkdownInputModel.SHORTCUTS;

  #onChange: ((value: string) => void) | undefined;
  #onModeChange: ((mode: MarkdownInputMode) => void) | undefined;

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

  static #isSelectionRangeTarget(
    value: unknown,
  ): value is { readonly selectionStart: number | null; readonly selectionEnd: number | null } {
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

  handleShortcut(shortcut: MarkdownShortcutSpec, textareaNode: unknown): void {
    const state = this.getState();
    if (state.disabled || state.readOnly) {
      return;
    }
    const content = state.value;
    if (
      MarkdownInputController.#isSelectionRangeTarget(textareaNode) &&
      typeof textareaNode.selectionStart === "number" &&
      typeof textareaNode.selectionEnd === "number" &&
      textareaNode.selectionEnd > textareaNode.selectionStart
    ) {
      this.updateValue(
        MarkdownInputModel.wrapSelection(
          content,
          textareaNode.selectionStart,
          textareaNode.selectionEnd,
          shortcut.id,
        ),
      );
      return;
    }
    if (shortcut.blockLevel) {
      const prefix = content.length > 0 && !content.endsWith("\n") ? "\n" : "";
      this.updateValue(`${content}${prefix}${shortcut.snippet}`);
      return;
    }
    const prefix =
      content.length > 0 && !content.endsWith(" ") && !content.endsWith("\n") ? " " : "";
    this.updateValue(`${content}${prefix}${shortcut.snippet}`);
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

  setFocused(focused: boolean): void {
    this.model.setFocused(focused);
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }

  formatCharCountLabel(): string {
    return this.model.formatCharCountLabel();
  }
}
