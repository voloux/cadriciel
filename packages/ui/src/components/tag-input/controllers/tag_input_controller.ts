import { BaseController } from "@voloux/ui/core";

import { TagInputModel } from "../models/tag_input_model.js";
import { splitTagCandidates } from "../utils/split_tag_candidates.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { TagActionFeedback } from "../types/tag_action_feedback.js";
import type { TagInputState } from "../types/tag_input_state.js";
import type { TagInputSyncOptions } from "../types/tag_input_sync_options.js";
import type { TagKeyEvent } from "../types/tag_key_event.js";

export class TagInputController extends BaseController<TagInputState, TagInputModel> {
  static readonly DEFAULT_DELIMITERS = TagInputModel.DEFAULT_DELIMITERS;

  #onChange: ((tags: readonly string[]) => void) | undefined;

  constructor(initialTagsOrModel?: readonly string[] | TagInputModel, controlled = false) {
    super(
      initialTagsOrModel instanceof TagInputModel
        ? initialTagsOrModel
        : new TagInputModel(initialTagsOrModel ?? [], controlled),
    );
  }

  /** The index that a dragged tag gets when it is dropped at a point. Tags flow in lines. */
  static resolveDropIndex(
    point: { readonly clientX: number; readonly clientY: number },
    context: {
      readonly fromIndex: number;
      readonly tagCount: number;
      readonly chipNodes: ReadonlyMap<number, unknown>;
      readonly isRtl: boolean;
    },
  ): number {
    let nextIndex = context.tagCount;
    for (let index = 0; index < context.tagCount; index += 1) {
      const node = context.chipNodes.get(index);
      if (TagInputController.#isMeasurableChipNode(node)) {
        const { left, top, width, height } = node.getBoundingClientRect();
        const middle = left + width / 2;
        const isBeforeMiddle = context.isRtl ? point.clientX > middle : point.clientX < middle;
        if (point.clientY < top || (point.clientY <= top + height && isBeforeMiddle)) {
          nextIndex = index;
          break;
        }
      }
    }
    return nextIndex > context.fromIndex ? nextIndex - 1 : nextIndex;
  }

  static #isMeasurableChipNode(
    value: unknown,
  ): value is {
    readonly getBoundingClientRect: () => {
      readonly left: number;
      readonly top: number;
      readonly width: number;
      readonly height: number;
    };
  } {
    return (
      typeof value === "object" &&
      value !== null &&
      "getBoundingClientRect" in value &&
      typeof value.getBoundingClientRect === "function"
    );
  }

  syncOptions(options: TagInputSyncOptions): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  commitTags(nextTags: readonly string[]): void {
    this.model.setTags(nextTags);
    this.#onChange?.(nextTags);
  }

  addCandidates(candidates: readonly string[]): TagActionFeedback {
    if (candidates.length === 0) {
      return { changed: false, rejected: false };
    }
    const state = this.getState();
    const nextTags = [...state.tags];
    let nextFeedback: string | null = null;

    for (const rawCandidate of candidates) {
      const candidate = rawCandidate.trim();
      if (candidate.length === 0) {
        continue;
      }
      if (state.maxTags !== undefined && nextTags.length >= state.maxTags) {
        nextFeedback = `Maximum of ${String(state.maxTags)} tags reached`;
        break;
      }
      const isDuplicate = nextTags.some(
        (existing) => existing.toLowerCase() === candidate.toLowerCase(),
      );
      if (!state.allowDuplicates && isDuplicate) {
        nextFeedback = `Duplicate tag "${candidate}" rejected`;
        continue;
      }
      nextTags.push(candidate);
    }

    this.model.setFeedback(nextFeedback);
    this.model.setHighlightedIndex(null);
    const changed = nextTags.length !== state.tags.length;
    if (changed) {
      this.commitTags(nextTags);
    }
    return { changed, rejected: nextFeedback !== null };
  }

  handleRemoveTagAtIndex(index: number): boolean {
    const state = this.getState();
    if (state.disabled || index < 0 || index >= state.tags.length) {
      return false;
    }
    const nextTags = [...state.tags.slice(0, index), ...state.tags.slice(index + 1)];
    this.model.setHighlightedIndex(null);
    this.model.setFeedback(null);
    this.commitTags(nextTags);
    return true;
  }

  startInlineEdit(index: number): boolean {
    const state = this.getState();
    if (index < 0 || index >= state.tags.length) {
      return false;
    }
    this.model.setEditing(index, state.tags[index] ?? "");
    return true;
  }

  cancelInlineEdit(): void {
    this.model.setEditing(null, "");
  }

  setEditingText(text: string): void {
    this.model.setEditingText(text);
  }

  commitInlineEdit(): TagActionFeedback {
    const state = this.getState();
    if (state.editingIndex === null) {
      return { changed: false, rejected: false };
    }
    const trimmed = state.editingText.trim();
    const targetIdx = state.editingIndex;
    this.model.setEditing(null, "");

    if (trimmed.length === 0) {
      const removed = this.handleRemoveTagAtIndex(targetIdx);
      return { changed: removed, rejected: false, removed };
    }

    const currentTag = state.tags[targetIdx];
    if (trimmed === currentTag) {
      return { changed: false, rejected: false };
    }

    const isDuplicate = state.tags.some(
      (existing, idx) => idx !== targetIdx && existing.toLowerCase() === trimmed.toLowerCase(),
    );
    if (!state.allowDuplicates && isDuplicate) {
      this.model.setFeedback(`Duplicate tag "${trimmed}" rejected`);
      return { changed: false, rejected: true };
    }

    const nextTags = state.tags.map((tag, idx) => (idx === targetIdx ? trimmed : tag));
    this.model.setFeedback(null);
    this.commitTags(nextTags);
    return { changed: true, rejected: false };
  }

  handleReorderTag(fromIndex: number, toIndex: number, canReorder: boolean): TagActionFeedback {
    if (!canReorder) {
      return { changed: false, rejected: false };
    }
    const state = this.getState();
    if (toIndex < 0 || toIndex >= state.tags.length) {
      return { changed: false, rejected: false, boundary: true };
    }
    if (fromIndex === toIndex) {
      return { changed: false, rejected: false };
    }
    const nextTags = TagInputModel.reorderTagList(state.tags, fromIndex, toIndex);
    this.commitTags(nextTags);
    return { changed: true, rejected: false };
  }

  setDraft(nextText: string): void {
    this.model.setDraft(nextText);
  }

  handleTextChange(nextText: string): TagActionFeedback {
    const state = this.getState();
    if (state.disabled) {
      return { changed: false, rejected: false };
    }
    this.model.setHighlightedIndex(null);
    this.model.setFeedback(null);
    const parsed = splitTagCandidates(nextText, state.delimiters);
    const feedback =
      parsed.committed.length > 0
        ? this.addCandidates(parsed.committed)
        : { changed: false, rejected: false };
    this.model.setDraft(parsed.remainder);
    return feedback;
  }

  handleKeyDown(event: TagKeyEvent): TagActionFeedback {
    const state = this.getState();
    // Enter/"," while an IME composition is open confirms the candidate, not the tag.
    if (state.disabled || event.isComposing === true) {
      return { changed: false, rejected: false };
    }
    if (state.delimiters.includes(event.key)) {
      const candidate = state.draft.trim();
      if (candidate.length > 0) {
        event.preventDefault();
        const feedback = this.addCandidates([candidate]);
        this.model.setDraft("");
        return feedback;
      }
      return { changed: false, rejected: false };
    }

    if (event.key === "Backspace" && state.draft.length === 0 && state.tags.length > 0) {
      event.preventDefault();
      const lastIndex = state.tags.length - 1;
      if (state.highlightedIndex === lastIndex) {
        this.commitTags(state.tags.slice(0, -1));
        this.model.setHighlightedIndex(null);
        return { changed: true, rejected: false, removed: true };
      }
      this.model.setHighlightedIndex(lastIndex);
    }
    return { changed: false, rejected: false };
  }

  setFocused(focused: boolean): void {
    this.model.setFocused(focused);
  }

  setDragState(draggedIndex: number | null, dropTargetIndex: number | null): void {
    this.model.setDragState(draggedIndex, dropTargetIndex);
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }
}
