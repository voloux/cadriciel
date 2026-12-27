import { BaseController, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { SearchInputModel } from "../models/search_input_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SearchInputState } from "../types/search_input_state.js";
import type { SearchInputSyncOptions } from "../types/search_input_sync_options.js";

export class SearchInputController extends BaseController<SearchInputState, SearchInputModel> {
  #onChange: ((value: string) => void) | undefined;
  #onSearch: ((query: string) => void) | undefined;
  #onClear: (() => void) | undefined;
  #onFocus: (() => void) | undefined;
  #onBlur: (() => void) | undefined;

  constructor(initialValueOrModel?: string | SearchInputModel, controlled = false) {
    super(
      initialValueOrModel instanceof SearchInputModel
        ? initialValueOrModel
        : new SearchInputModel(initialValueOrModel ?? "", controlled),
    );
  }

  static filterSuggestions(
    recentQueries: readonly string[] | undefined,
    currentValue: string,
  ): readonly string[] {
    return SearchInputModel.filterSuggestions(recentQueries, currentValue);
  }

  syncOptions(options: SearchInputSyncOptions): void {
    this.#onChange = options.onChange;
    this.#onSearch = options.onSearch;
    this.#onClear = options.onClear;
    this.#onFocus = options.onFocus;
    this.#onBlur = options.onBlur;
    this.model.syncExternal(options);
  }

  selectQuery(nextQuery: string): void {
    const { value } = this.getState();
    this.model.setValue(nextQuery, false, -1);
    if (nextQuery !== value) {
      this.#onChange?.(nextQuery);
    }
    this.#onSearch?.(nextQuery);
  }

  handleChangeText(nextValue: string): void {
    this.model.setValue(nextValue, true, -1);
    this.#onChange?.(nextValue);
  }

  handleClear(inputNode: unknown): void {
    const state = this.getState();
    if (state.disabled) {
      return;
    }
    this.model.setValue("", state.listOpen, -1);
    this.#onChange?.("");
    this.#onClear?.();
    // The clear button unmounts with the value; keep keyboard focus in the field.
    DomInteractionController.focusDomElement(inputNode);
  }

  handleFocus(suggestionCount: number): void {
    const state = this.getState();
    this.model.setFocused(true, suggestionCount > 0 ? true : state.listOpen, state.activeIndex);
    this.#onFocus?.();
  }

  handleBlur(): void {
    this.model.setFocused(false, false, -1);
    this.#onBlur?.();
  }

  handleKeyDown(
    event: {
      readonly key: string;
      readonly isComposing?: boolean | undefined;
      readonly preventDefault: () => void;
    },
    suggestions: readonly string[],
    inputNode: unknown,
  ): void {
    const state = this.getState();
    // Enter/arrows during an IME composition pick a candidate; they are not a search.
    if (state.disabled || event.isComposing === true || isBrowserShortcut(event)) {
      return;
    }
    // The list opens with the first letter, but shows only when a recent search matches.
    const isListShown = state.listOpen && suggestions.length > 0;
    if (event.key === "ArrowDown") {
      if (suggestions.length > 0) {
        event.preventDefault();
        const nextIndex = state.activeIndex + 1 >= suggestions.length ? 0 : state.activeIndex + 1;
        this.model.setListState(true, nextIndex);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      if (suggestions.length > 0) {
        event.preventDefault();
        const nextIndex = state.activeIndex <= 0 ? suggestions.length - 1 : state.activeIndex - 1;
        this.model.setListState(true, nextIndex);
      }
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const chosen =
        isListShown && state.activeIndex >= 0 ? suggestions[state.activeIndex] : undefined;
      if (chosen !== undefined) {
        this.selectQuery(chosen);
        return;
      }
      this.model.setListState(false, -1);
      this.#onSearch?.(state.value);
      return;
    }
    if (event.key === "Escape") {
      if (isListShown) {
        event.preventDefault();
        this.model.setListState(false, -1);
      } else if (state.value.length > 0) {
        event.preventDefault();
        // Every recent search matches an empty field, so an open list would show again.
        this.model.setListState(false, -1);
        this.handleClear(inputNode);
      }
    }
  }

  setActiveIndex(index: number): void {
    this.model.setActiveIndex(index);
  }

  handleHoverIn(): void {
    if (!this.getState().disabled) {
      this.model.setHovered(true);
    }
  }

  handleHoverOut(): void {
    this.model.setHovered(false);
  }

  deriveSurfaceState(): SurfaceInteractionState {
    return this.model.deriveSurfaceState();
  }
}
