import { BaseController, DisclosureController, TypeaheadController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { SelectModel } from "../models/select_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { SelectKeyEvent } from "../types/select_key_event.js";
import type { SelectOption } from "../types/select_option.js";
import type { SelectOptionGroup } from "../types/select_option_group.js";
import type { SelectState } from "../types/select_state.js";
import type { SelectSyncOptions } from "../types/select_sync_options.js";

export class SelectController extends BaseController<SelectState, SelectModel> {
  static readonly #POPOVER_ID = "listbox";

  #onChange: ((value: string) => void) | undefined;
  #typeahead: { readonly labelsKey: string; readonly controller: TypeaheadController } | null =
    null;
  readonly #disclosure = new DisclosureController();

  constructor(
    modelOrOptions:
      | SelectModel
      | {
          readonly options: ReadonlyArray<SelectOption | SelectOptionGroup>;
          readonly initialValue?: string | undefined;
          readonly controlled?: boolean | undefined;
          readonly disabled?: boolean | undefined;
          readonly invalid?: boolean | undefined;
          readonly searchable?: boolean | undefined;
        },
  ) {
    super(modelOrOptions instanceof SelectModel ? modelOrOptions : new SelectModel(modelOrOptions));
  }

  syncOptions(options: SelectSyncOptions): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  closeDropdown(): void {
    this.#disclosure.close(SelectController.#POPOVER_ID);
    this.model.closeDropdown();
  }

  commitSelection(
    optionValue: string,
    optionDisabled: boolean | undefined,
    triggerNode: unknown,
    onSelectionFeedback?: () => void,
  ): boolean {
    if (!this.model.commitSelection(optionValue, optionDisabled)) {
      return false;
    }
    this.#disclosure.close(SelectController.#POPOVER_ID);
    onSelectionFeedback?.();
    DomInteractionController.focusDomElement(triggerNode);
    this.#onChange?.(optionValue);
    return true;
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
    const currentIdx = state.allFlatOptions.findIndex(
      (item) => item.option.value === state.selectedValue,
    );
    this.#disclosure.open(SelectController.#POPOVER_ID);
    this.model.openDropdown(Math.max(currentIdx, 0));
  }

  handleKeyDown(
    event: SelectKeyEvent,
    context: {
      readonly triggerNode: unknown;
      readonly onSelectionFeedback?: (() => void) | undefined;
    },
  ): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    if (event.key === "Tab") {
      // Focus moves on to the next field, unless the open list offers its search field first.
      if (!state.searchable) {
        this.closeDropdown();
      }
      return;
    }

    if (event.key === "Escape" && state.open) {
      event.preventDefault();
      this.closeDropdown();
      DomInteractionController.focusDomElement(context.triggerNode);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!state.open) {
        this.#openFromKeyboard(false);
        return;
      }
      const nextIdx = SelectModel.findNextEnabledOptionIndex(
        state.visibleOptions,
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
        this.#openFromKeyboard(true);
        return;
      }
      const prevIdx = SelectModel.findNextEnabledOptionIndex(
        state.visibleOptions,
        state.activeIndex,
        -1,
      );
      if (prevIdx >= 0) {
        this.model.setActiveIndex(prevIdx);
      }
      return;
    }

    if (event.key === "Home" && state.open && state.visibleOptions.length > 0) {
      event.preventDefault();
      const firstIdx = SelectModel.findBoundaryEnabledOptionIndex(state.visibleOptions, false);
      if (firstIdx >= 0) {
        this.model.setActiveIndex(firstIdx);
      }
      return;
    }

    if (event.key === "End" && state.open && state.visibleOptions.length > 0) {
      event.preventDefault();
      const lastIdx = SelectModel.findBoundaryEnabledOptionIndex(state.visibleOptions, true);
      if (lastIdx >= 0) {
        this.model.setActiveIndex(lastIdx);
      }
      return;
    }

    if (event.key === "Enter" && state.open) {
      event.preventDefault();
      const target = state.visibleOptions[state.activeIndex];
      if (target !== undefined) {
        this.commitSelection(
          target.option.value,
          target.option.disabled,
          context.triggerNode,
          context.onSelectionFeedback,
        );
      }
      return;
    }

    if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      event.key !== " "
    ) {
      const matchedIndex = this.#getTypeaheadController().pushChar(event.key, Date.now());
      if (matchedIndex >= 0) {
        const matched = state.visibleOptions[matchedIndex];
        if (matched !== undefined && matched.option.disabled !== true) {
          this.model.setActiveIndex(matchedIndex);
          if (!state.open) {
            this.commitSelection(
              matched.option.value,
              matched.option.disabled,
              context.triggerNode,
              context.onSelectionFeedback,
            );
          }
        }
      }
    }
  }

  handleSearchChange(nextText: string): void {
    this.model.setSearchQuery(nextText);
  }

  handleSearchKeyDown(
    event: SelectKeyEvent,
    triggerNode: unknown,
    onSelectionFeedback?: () => void,
  ): void {
    const state = this.model.getState();
    if (event.key === "Tab") {
      this.closeDropdown();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      this.closeDropdown();
      DomInteractionController.focusDomElement(triggerNode);
      return;
    }
    if (event.key === "ArrowDown" && state.visibleOptions.length > 0) {
      event.preventDefault();
      const nextIdx = SelectModel.findNextEnabledOptionIndex(
        state.visibleOptions,
        state.activeIndex,
        1,
      );
      if (nextIdx >= 0) {
        this.model.setActiveIndex(nextIdx);
      }
      return;
    }
    if (event.key === "ArrowUp" && state.visibleOptions.length > 0) {
      event.preventDefault();
      const prevIdx = SelectModel.findNextEnabledOptionIndex(
        state.visibleOptions,
        state.activeIndex,
        -1,
      );
      if (prevIdx >= 0) {
        this.model.setActiveIndex(prevIdx);
      }
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const target = state.visibleOptions[state.activeIndex];
      if (target !== undefined) {
        this.commitSelection(
          target.option.value,
          target.option.disabled,
          triggerNode,
          onSelectionFeedback,
        );
      }
    }
  }

  handleOptionHover(idx: number, itemDisabled: boolean): void {
    if (!itemDisabled) {
      this.model.setActiveIndex(idx);
    }
  }

  handleTriggerFocus(focusVisible: boolean): void {
    this.model.setTriggerFocused(focusVisible);
  }

  handleTriggerBlur(): void {
    this.model.setTriggerFocused(false);
  }

  handleTriggerHoverIn(): void {
    this.model.setTriggerHovered(true);
  }

  handleTriggerHoverOut(): void {
    this.model.setTriggerHovered(false);
  }

  deriveTriggerSurfaceState(): SurfaceInteractionState {
    return this.model.deriveTriggerSurfaceState();
  }

  /** Starts at the selected option, or at the first or last one when nothing is selected. */
  #openFromKeyboard(fromEnd: boolean): void {
    const state = this.model.getState();
    const selectedIdx = state.visibleOptions.findIndex(
      (item) => item.option.value === state.selectedValue && item.option.disabled !== true,
    );
    const startIdx =
      selectedIdx !== -1
        ? selectedIdx
        : SelectModel.findBoundaryEnabledOptionIndex(state.visibleOptions, fromEnd);
    this.#disclosure.open(SelectController.#POPOVER_ID);
    this.model.openDropdown(startIdx >= 0 ? startIdx : state.activeIndex);
  }

  #getTypeaheadController(): TypeaheadController {
    const labels = this.model.getState().visibleOptions.map((item) => item.option.label);
    const labelsKey = labels.join("\0");
    if (this.#typeahead === null || this.#typeahead.labelsKey !== labelsKey) {
      this.#typeahead = { labelsKey, controller: new TypeaheadController({ items: labels }) };
    }
    return this.#typeahead.controller;
  }

  protected override onUnmount(): void {
    this.#typeahead = null;
  }
}
