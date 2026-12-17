import { BaseModel, FuzzyMatcher } from "@voloux/ui/core";

import type { BoundingRect } from "@voloux/ui/core";

import type { ReactionItem } from "../types/reaction_item.js";
import type { ReactionPickerState } from "../types/reaction_picker_state.js";

export class ReactionPickerModel extends BaseModel<ReactionPickerState> {
  static readonly DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 200, height: 32 };

  #reactions: readonly ReactionItem[];
  #controlled: boolean;
  readonly #initialSelectedSet: ReadonlySet<string>;

  constructor(options: {
    readonly reactions: readonly ReactionItem[];
    readonly selectedIds?: readonly string[] | undefined;
    readonly defaultSelectedIds?: readonly string[] | undefined;
    readonly controlled?: boolean | undefined;
    readonly disabled?: boolean | undefined;
  }) {
    const initialIds = options.selectedIds ?? options.defaultSelectedIds ?? [];
    super({
      selectedIds: initialIds,
      expanded: false,
      anchorRect: ReactionPickerModel.DEFAULT_ANCHOR_RECT,
      searchQuery: "",
      activeGridIndex: 0,
      focusedId: null,
      filteredGridReactions: ReactionPickerModel.#filterReactions(options.reactions, ""),
      disabled: options.disabled === true,
    });
    this.#reactions = options.reactions;
    this.#controlled = options.controlled === true;
    this.#initialSelectedSet = new Set(options.defaultSelectedIds ?? []);
  }

  static #filterReactions(
    reactions: readonly ReactionItem[],
    query: string,
  ): readonly ReactionItem[] {
    return FuzzyMatcher.fuzzyFilterItems(
      reactions,
      query,
      (item) => `${item.label} ${item.emoji}`,
    ).map((entry) => entry.item);
  }

  static #sameStringArray(left: readonly string[], right: readonly string[]): boolean {
    if (left.length !== right.length) {
      return false;
    }
    for (let i = 0; i < left.length; i += 1) {
      if (left[i] !== right[i]) {
        return false;
      }
    }
    return true;
  }

  static computeDisplayCount(
    item: ReactionItem,
    isControlled: boolean,
    isSelected: boolean,
    wasInitiallySelected: boolean,
  ): number {
    if (isControlled) {
      return item.count;
    }
    if (isSelected && !wasInitiallySelected) {
      return item.count + 1;
    }
    if (!isSelected && wasInitiallySelected) {
      return Math.max(0, item.count - 1);
    }
    return item.count;
  }

  wasInitiallySelected(id: string): boolean {
    return this.#initialSelectedSet.has(id);
  }

  isControlled(): boolean {
    return this.#controlled;
  }

  syncExternal(options: {
    readonly reactions: readonly ReactionItem[];
    readonly controlled: boolean;
    readonly selectedIds?: readonly string[] | undefined;
    readonly disabled?: boolean | undefined;
  }): void {
    const reactionsChanged = this.#reactions !== options.reactions;
    this.#reactions = options.reactions;
    this.#controlled = options.controlled;
    const disabled = options.disabled === true;

    this.syncStateSilent((prev) => {
      const nextSelected =
        options.controlled && options.selectedIds !== undefined
          ? options.selectedIds
          : prev.selectedIds;
      const nextFiltered = reactionsChanged
        ? ReactionPickerModel.#filterReactions(this.#reactions, prev.searchQuery)
        : prev.filteredGridReactions;
      if (
        ReactionPickerModel.#sameStringArray(prev.selectedIds, nextSelected) &&
        prev.disabled === disabled &&
        !reactionsChanged
      ) {
        return prev;
      }
      return { ...prev, selectedIds: nextSelected, disabled, filteredGridReactions: nextFiltered };
    });
  }

  toggleReaction(reactionId: string): boolean | null {
    const state = this.getState();
    if (state.disabled) {
      return null;
    }
    const nextSelected = !state.selectedIds.includes(reactionId);
    if (!this.#controlled) {
      this.updateState((prev) => ({
        ...prev,
        selectedIds: nextSelected
          ? [...prev.selectedIds, reactionId]
          : prev.selectedIds.filter((id) => id !== reactionId),
      }));
    }
    return nextSelected;
  }

  setExpanded(expanded: boolean, anchorRect?: BoundingRect): void {
    this.updateState((prev) => ({
      ...prev,
      expanded,
      anchorRect: anchorRect ?? prev.anchorRect,
      activeGridIndex: 0,
      searchQuery: expanded ? prev.searchQuery : "",
      filteredGridReactions: expanded
        ? prev.filteredGridReactions
        : ReactionPickerModel.#filterReactions(this.#reactions, ""),
    }));
  }

  setSearchQuery(searchQuery: string): void {
    const filtered = ReactionPickerModel.#filterReactions(this.#reactions, searchQuery);
    this.updateState((prev) => ({
      ...prev,
      searchQuery,
      activeGridIndex: 0,
      filteredGridReactions: filtered,
    }));
  }

  setActiveGridIndex(index: number): void {
    this.updateState((prev) =>
      prev.activeGridIndex === index ? prev : { ...prev, activeGridIndex: index },
    );
  }

  moveActiveGridIndex(delta: -1 | 1): void {
    this.updateState((prev) => {
      const count = prev.filteredGridReactions.length;
      if (count === 0) {
        return prev;
      }
      let nextIndex: number;
      if (delta === 1) {
        nextIndex = (prev.activeGridIndex + 1) % count;
      } else if (prev.activeGridIndex <= 0) {
        nextIndex = count - 1;
      } else {
        nextIndex = prev.activeGridIndex - 1;
      }
      return prev.activeGridIndex === nextIndex ? prev : { ...prev, activeGridIndex: nextIndex };
    });
  }

  setFocusedId(focusedId: string | null): void {
    this.updateState((prev) => (prev.focusedId === focusedId ? prev : { ...prev, focusedId }));
  }

  clearFocusedId(id: string): void {
    this.updateState((prev) => (prev.focusedId === id ? { ...prev, focusedId: null } : prev));
  }
}
