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

  static readonly SHORTCUTS: readonly MarkdownShortcutSpec[] = [
    { id: "bold", label: "Insert bold", icon: "type-bold", snippet: "**bold**", blockLevel: false },
    {
      id: "italic",
      label: "Insert italic",
      icon: "type-italic",
      snippet: "*italic*",
      blockLevel: false,
    },
    { id: "code", label: "Insert code", icon: "code-slash", snippet: "`code`", blockLevel: false },
    {
      id: "heading",
      label: "Insert heading",
      icon: "type-h2",
      snippet: "## Heading",
      blockLevel: true,
    },
    { id: "quote", label: "Insert quote", icon: "quote", snippet: "> Quote", blockLevel: true },
    { id: "list", label: "Insert list item", icon: "list-ul", snippet: "- Item", blockLevel: true },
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

  static wrapSelection(content: string, start: number, end: number, shortcutId: string): string {
    const before = content.slice(0, start);
    const selected = content.slice(start, end);
    const after = content.slice(end);
    if (shortcutId === "bold") {
      return `${before}**${selected}**${after}`;
    }
    if (shortcutId === "italic") {
      return `${before}*${selected}*${after}`;
    }
    if (shortcutId === "code") {
      return `${before}\`${selected}\`${after}`;
    }
    if (shortcutId === "heading") {
      return `${before}## ${selected}${after}`;
    }
    if (shortcutId === "quote") {
      return `${before}> ${selected}${after}`;
    }
    return `${before}- ${selected}${after}`;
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
    const clamped = state.maxLength !== undefined ? nextValue.slice(0, state.maxLength) : nextValue;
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
