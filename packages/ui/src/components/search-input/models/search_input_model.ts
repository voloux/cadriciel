import { BaseModel } from "@voloux/ui/core";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SearchInputState } from "../types/search_input_state.js";
import type { SearchInputSyncOptions } from "../types/search_input_sync_options.js";

export class SearchInputModel extends BaseModel<SearchInputState> {
  constructor(initialValue = "", controlled = false) {
    super({
      value: initialValue,
      controlled,
      focused: false,
      hovered: false,
      listOpen: false,
      activeIndex: -1,
      disabled: false,
      invalid: false,
    });
  }

  static filterSuggestions(
    recentQueries: readonly string[] | undefined,
    currentValue: string,
  ): readonly string[] {
    const source = recentQueries ?? [];
    const normalized = currentValue.trim().toLowerCase();
    const seen = new Set<string>();
    const filtered: string[] = [];
    for (const item of source) {
      if (item.length === 0 || seen.has(item)) {
        continue;
      }
      if (normalized.length === 0 || item.toLowerCase().includes(normalized)) {
        seen.add(item);
        filtered.push(item);
      }
    }
    return filtered;
  }

  syncExternal(options: SearchInputSyncOptions): void {
    this.syncStateSilent((prev) => {
      const nextValue =
        options.controlled && options.value !== undefined ? options.value : prev.value;
      if (
        prev.value === nextValue &&
        prev.controlled === options.controlled &&
        prev.disabled === options.disabled &&
        prev.invalid === options.invalid
      ) {
        return prev;
      }
      return {
        ...prev,
        value: nextValue,
        controlled: options.controlled,
        disabled: options.disabled,
        invalid: options.invalid,
      };
    });
  }

  setValue(nextValue: string, listOpen: boolean, activeIndex: number): void {
    this.updateState((prev) => ({
      ...prev,
      value: prev.controlled ? prev.value : nextValue,
      listOpen,
      activeIndex,
    }));
  }

  setListState(listOpen: boolean, activeIndex: number): void {
    this.updateState((prev) =>
      prev.listOpen === listOpen && prev.activeIndex === activeIndex
        ? prev
        : { ...prev, listOpen, activeIndex },
    );
  }

  setActiveIndex(activeIndex: number): void {
    this.updateState((prev) =>
      prev.activeIndex === activeIndex ? prev : { ...prev, activeIndex },
    );
  }

  setFocused(focused: boolean, listOpen: boolean, activeIndex: number): void {
    this.updateState((prev) => ({ ...prev, focused, listOpen, activeIndex }));
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => (prev.hovered === hovered ? prev : { ...prev, hovered }));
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
    if (state.hovered) {
      return "hover";
    }
    return "rest";
  }
}
