import { BaseController, DisclosureController, SelectionController } from "@voloux/ui/core";

import { OptionTypeaheadController } from "../../../shared/index.js";
import { MultiSelectModel } from "../models/multi_select_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { MultiSelectKeyEvent } from "../types/multi_select_key_event.js";
import type { MultiSelectOption } from "../types/multi_select_option.js";
import type { MultiSelectState } from "../types/multi_select_state.js";
import type { MultiSelectSyncOptions } from "../types/multi_select_sync_options.js";

export class MultiSelectController extends BaseController<MultiSelectState, MultiSelectModel> {
  static readonly #POPOVER_ID = "listbox";

  #onChange: ((values: readonly string[]) => void) | undefined;
  readonly #disclosure = new DisclosureController();
  readonly #typeahead = new OptionTypeaheadController();

  constructor(
    modelOrOptions:
      | MultiSelectModel
      | {
          readonly options: readonly MultiSelectOption[];
          readonly initialValues?: readonly string[] | undefined;
          readonly controlled?: boolean | undefined;
          readonly searchable?: boolean | undefined;
          readonly maxVisibleChips?: number | undefined;
          readonly min?: number | undefined;
          readonly max?: number | undefined;
          readonly disabled?: boolean | undefined;
          readonly invalid?: boolean | undefined;
        },
  ) {
    super(
      modelOrOptions instanceof MultiSelectModel
        ? modelOrOptions
        : new MultiSelectModel(modelOrOptions),
    );
  }

  syncOptions(options: MultiSelectSyncOptions): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  closeDropdown(): void {
    this.#disclosure.close(MultiSelectController.#POPOVER_ID);
    this.model.closeDropdown();
  }

  /** Choosing all options when all are chosen, or clearing none, changes nothing. */
  #commit(
    nextValues: readonly string[],
    onSelectionFeedback: (() => void) | undefined,
  ): readonly string[] | null {
    const current = new Set(this.getState().values);
    if (nextValues.length === current.size && nextValues.every((value) => current.has(value))) {
      return null;
    }
    this.model.commitValues(nextValues);
    onSelectionFeedback?.();
    this.#onChange?.(nextValues);
    return nextValues;
  }

  toggleOption(
    optionValue: string,
    optionDisabled: boolean | undefined,
    onSelectionFeedback?: () => void,
  ): readonly string[] | null {
    if (this.model.getState().disabled || optionDisabled === true) {
      return null;
    }
    const selection = new SelectionController(this.model.createSelectionModel());
    const nextValues = [...this.model.getLockedValues(), ...selection.toggle(optionValue)];
    return this.#commit(nextValues, onSelectionFeedback);
  }

  removeChip(optionValue: string, onSelectionFeedback?: () => void): readonly string[] | null {
    if (this.model.getState().disabled) {
      return null;
    }
    const selection = new SelectionController(this.model.createSelectionModel());
    const nextValues = [...this.model.getLockedValues(), ...selection.deselect(optionValue)];
    return this.#commit(nextValues, onSelectionFeedback);
  }

  selectAll(onSelectionFeedback?: () => void): readonly string[] | null {
    if (this.model.getState().disabled) {
      return null;
    }
    const selection = new SelectionController(this.model.createSelectionModel());
    const nextValues = [...this.model.getLockedValues(), ...selection.selectAll()];
    return this.#commit(nextValues, onSelectionFeedback);
  }

  clearAll(onSelectionFeedback?: () => void): readonly string[] | null {
    if (this.model.getState().disabled) {
      return null;
    }
    const selection = new SelectionController(this.model.createSelectionModel());
    const nextValues = [...this.model.getLockedValues(), ...selection.clearAll()];
    return this.#commit(nextValues, onSelectionFeedback);
  }

  handleToggleOpen(onSelectionFeedback?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    onSelectionFeedback?.();
    if (state.open) {
      this.closeDropdown();
      return;
    }
    this.#disclosure.open(MultiSelectController.#POPOVER_ID);
    this.model.openDropdown();
  }

  handleKeyDown(event: MultiSelectKeyEvent, onSelectionFeedback?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    if (event.key === "Escape" && state.open) {
      event.preventDefault();
      this.closeDropdown();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!state.open) {
        const firstIdx = MultiSelectModel.findBoundaryIndex(state.filteredOptions, false);
        this.#disclosure.open(MultiSelectController.#POPOVER_ID);
        this.model.openDropdown(firstIdx >= 0 ? firstIdx : state.activeIndex);
        return;
      }
      const nextIdx = MultiSelectModel.findNextEnabledIndex(
        state.filteredOptions,
        state.activeIndex,
        1,
      );
      if (nextIdx >= 0) {
        this.model.setActiveIndex(nextIdx);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!state.open) {
        const lastIdx = MultiSelectModel.findBoundaryIndex(state.filteredOptions, true);
        this.#disclosure.open(MultiSelectController.#POPOVER_ID);
        this.model.openDropdown(lastIdx >= 0 ? lastIdx : state.activeIndex);
        return;
      }
      const prevIdx = MultiSelectModel.findNextEnabledIndex(
        state.filteredOptions,
        state.activeIndex,
        -1,
      );
      if (prevIdx >= 0) {
        this.model.setActiveIndex(prevIdx);
      }
      return;
    }
    if (event.key === "Home" && state.open) {
      event.preventDefault();
      const firstIdx = MultiSelectModel.findBoundaryIndex(state.filteredOptions, false);
      if (firstIdx >= 0) {
        this.model.setActiveIndex(firstIdx);
      }
      return;
    }
    if (event.key === "End" && state.open) {
      event.preventDefault();
      const lastIdx = MultiSelectModel.findBoundaryIndex(state.filteredOptions, true);
      if (lastIdx >= 0) {
        this.model.setActiveIndex(lastIdx);
      }
      return;
    }
    if ((event.key === "Enter" || event.key === " ") && state.open) {
      const target = state.filteredOptions[state.activeIndex];
      if (target !== undefined) {
        event.preventDefault();
        this.toggleOption(target.value, target.disabled, onSelectionFeedback);
      }
    }
  }

  /** Opens the list, or highlights the option that starts with the characters typed in a row. */
  handleCharacter(event: MultiSelectKeyEvent, onSelectionFeedback?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    if (!state.open) {
      this.handleToggleOpen(onSelectionFeedback);
    }
    if (state.searchable) {
      return;
    }
    event.preventDefault();
    const labels = state.filteredOptions.map((option) => option.label);
    const matchedIndex = this.#typeahead.findMatch(labels, event.key);
    const matched = state.filteredOptions[matchedIndex];
    if (matched !== undefined) {
      this.setActiveIndex(matchedIndex, matched.disabled === true);
    }
  }

  /** Whether Space goes on with a text that is being typed, instead of choosing an option. */
  isTyping(): boolean {
    return this.#typeahead.isTyping();
  }

  setSearchQuery(nextText: string): void {
    this.model.setSearchQuery(nextText);
  }

  setActiveIndex(index: number, itemDisabled: boolean): void {
    if (!itemDisabled) {
      this.model.setActiveIndex(index);
    }
  }

  handleTriggerFocus(focusVisible: boolean): void {
    this.model.setTriggerFocused(focusVisible);
  }

  handleTriggerBlur(): void {
    this.model.setTriggerFocused(false);
  }

  deriveTriggerSurfaceState(): SurfaceInteractionState {
    return this.model.deriveTriggerSurfaceState();
  }
}
