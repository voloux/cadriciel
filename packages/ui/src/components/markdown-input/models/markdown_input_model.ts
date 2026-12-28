import { BaseModel } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { MarkdownInputMode } from "../types/markdown_input_mode.js";
import type { MarkdownInputState } from "../types/markdown_input_state.js";
import type { MarkdownInputSyncOptions } from "../types/markdown_input_sync_options.js";
import type { MarkdownModeTab } from "../types/markdown_mode_tab.js";
import type { MarkdownShortcutSpec } from "../types/markdown_shortcut_spec.js";

export class MarkdownInputModel extends BaseModel<MarkdownInputState> {
  static readonly MODE_TABS: readonly MarkdownModeTab[] = [
    { id: "write", label: "Write" },
    { id: "preview", label: "Preview" },
    { id: "split", label: "Split" },
  ];

  /** A line is a heading or an item of a list, but not both. Inside of a quote it can be either. */
  static readonly #BLOCK_START = /^(\s*(?:>\s*)*)((?:#{1,6}|[-*+]|\d+[.)])\s+)?/u;

  static readonly SHORTCUTS: readonly MarkdownShortcutSpec[] = [
    {
      id: "bold",
      label: "Insert bold",
      icon: "type-bold",
      keys: "Mod+B",
      marker: "**",
      placeholder: "bold",
    },
    {
      id: "italic",
      label: "Insert italic",
      icon: "type-italic",
      keys: "Mod+I",
      marker: "*",
      placeholder: "italic",
    },
    { id: "code", label: "Insert code", icon: "code-slash", marker: "`", placeholder: "code" },
    {
      id: "heading",
      label: "Insert heading",
      icon: "type-h2",
      marker: "## ",
      placeholder: "Heading",
      lineStart: MarkdownInputModel.#BLOCK_START,
    },
    {
      id: "quote",
      label: "Insert quote",
      icon: "quote",
      marker: "> ",
      placeholder: "Quote",
      lineStart: /^(\s*)(>\s?)?/u,
    },
    {
      id: "list",
      label: "Insert list item",
      icon: "list-ul",
      marker: "- ",
      placeholder: "Item",
      lineStart: MarkdownInputModel.#BLOCK_START,
    },
  ];

  constructor(
    initialValue = "",
    initialMode: MarkdownInputMode = "write",
    controlledValue = false,
    controlledMode = false,
  ) {
    super({
      value: initialValue,
      controlledValue,
      mode: initialMode,
      controlledMode,
      focused: false,
      disabled: false,
      readOnly: false,
      invalid: false,
      maxLength: undefined,
    });
  }

  syncExternal(options: MarkdownInputSyncOptions): void {
    this.syncStateSilent((prev) => {
      const nextValue =
        options.controlledValue && options.value !== undefined ? options.value : prev.value;
      const nextMode =
        options.controlledMode && options.mode !== undefined ? options.mode : prev.mode;
      if (
        prev.value === nextValue &&
        prev.controlledValue === options.controlledValue &&
        prev.mode === nextMode &&
        prev.controlledMode === options.controlledMode &&
        prev.disabled === options.disabled &&
        prev.readOnly === options.readOnly &&
        prev.invalid === options.invalid &&
        prev.maxLength === options.maxLength
      ) {
        return prev;
      }
      return {
        ...prev,
        value: nextValue,
        controlledValue: options.controlledValue,
        mode: nextMode,
        controlledMode: options.controlledMode,
        disabled: options.disabled,
        readOnly: options.readOnly,
        invalid: options.invalid,
        maxLength: options.maxLength,
      };
    });
  }

  setValue(nextValue: string): string {
    const state = this.getState();
    // A text that is too long already can become shorter without losing its end.
    const clamped =
      state.maxLength !== undefined
        ? nextValue.slice(0, Math.max(state.maxLength, state.value.length))
        : nextValue;
    this.updateState((prev) =>
      prev.controlledValue || prev.value === clamped ? prev : { ...prev, value: clamped },
    );
    return clamped;
  }

  setMode(nextMode: MarkdownInputMode): void {
    this.updateState((prev) =>
      prev.controlledMode || prev.mode === nextMode ? prev : { ...prev, mode: nextMode },
    );
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => (prev.focused === focused ? prev : { ...prev, focused }));
  }

  deriveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.focused) {
      return "focus";
    }
    if (state.invalid) {
      return "invalid";
    }
    return "rest";
  }

  formatCharCountLabel(): string {
    const state = this.getState();
    return state.maxLength !== undefined
      ? `${String(state.value.length)} / ${String(state.maxLength)} characters`
      : `${String(state.value.length)} characters`;
  }
}
