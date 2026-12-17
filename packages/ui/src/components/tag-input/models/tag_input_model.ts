import { BaseModel } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { TagInputState } from "../types/tag_input_state.js";
import type { TagInputSyncOptions } from "../types/tag_input_sync_options.js";

export class TagInputModel extends BaseModel<TagInputState> {
  static readonly DEFAULT_DELIMITERS: readonly string[] = [",", "Enter"];

  constructor(initialTags: readonly string[] = [], controlled = false) {
    super({
      tags: initialTags,
      controlled,
      draft: "",
      highlightedIndex: null,
      feedback: null,
      focused: false,
      draggedIndex: null,
      dropTargetIndex: null,
      editingIndex: null,
      editingText: "",
      disabled: false,
      invalid: false,
      maxTags: undefined,
      allowDuplicates: false,
      delimiters: TagInputModel.DEFAULT_DELIMITERS,
    });
  }

  static reorderTagList(
    tags: readonly string[],
    fromIndex: number,
    toIndex: number,
  ): readonly string[] {
    if (
      fromIndex < 0 ||
      fromIndex >= tags.length ||
      toIndex < 0 ||
      toIndex >= tags.length ||
      fromIndex === toIndex
    ) {
      return tags;
    }
    const next = [...tags];
    const [moved] = next.splice(fromIndex, 1);
    if (moved === undefined) {
      return tags;
    }
    next.splice(toIndex, 0, moved);
    return next;
  }

  syncExternal(options: TagInputSyncOptions): void {
    this.syncStateSilent((prev) => {
      const nextTags = options.controlled && options.tags !== undefined ? options.tags : prev.tags;
      if (
        prev.tags === nextTags &&
        prev.controlled === options.controlled &&
        prev.disabled === options.disabled &&
        prev.invalid === options.invalid &&
        prev.maxTags === options.maxTags &&
        prev.allowDuplicates === options.allowDuplicates &&
        prev.delimiters === options.delimiters
      ) {
        return prev;
      }
      return {
        ...prev,
        tags: nextTags,
        controlled: options.controlled,
        disabled: options.disabled,
        invalid: options.invalid,
        maxTags: options.maxTags,
        allowDuplicates: options.allowDuplicates,
        delimiters: options.delimiters,
      };
    });
  }

  setTags(nextTags: readonly string[]): void {
    this.updateState((prev) => (prev.controlled ? prev : { ...prev, tags: nextTags }));
  }

  setDraft(draft: string): void {
    this.updateState((prev) => (prev.draft === draft ? prev : { ...prev, draft }));
  }

  setHighlightedIndex(highlightedIndex: number | null): void {
    this.updateState((prev) =>
      prev.highlightedIndex === highlightedIndex ? prev : { ...prev, highlightedIndex },
    );
  }

  setFeedback(feedback: string | null): void {
    this.updateState((prev) => (prev.feedback === feedback ? prev : { ...prev, feedback }));
  }

  setFocused(focused: boolean): void {
    this.updateState((prev) => (prev.focused === focused ? prev : { ...prev, focused }));
  }

  setDragState(draggedIndex: number | null, dropTargetIndex: number | null): void {
    this.updateState((prev) =>
      prev.draggedIndex === draggedIndex && prev.dropTargetIndex === dropTargetIndex
        ? prev
        : { ...prev, draggedIndex, dropTargetIndex },
    );
  }

  setEditing(editingIndex: number | null, editingText: string): void {
    this.updateState((prev) =>
      prev.editingIndex === editingIndex && prev.editingText === editingText
        ? prev
        : { ...prev, editingIndex, editingText },
    );
  }

  setEditingText(editingText: string): void {
    this.updateState((prev) =>
      prev.editingText === editingText ? prev : { ...prev, editingText },
    );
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
}
