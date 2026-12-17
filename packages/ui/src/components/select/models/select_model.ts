import { BaseModel, SelectionModel } from "@voloux/ui/core";

import { flattenSelectOptions } from "../utils/flatten_select_options.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { FlattenedSelectOption } from "../types/flattened_select_option.js";
import type { SelectOption } from "../types/select_option.js";
import type { SelectOptionGroup } from "../types/select_option_group.js";
import type { SelectState } from "../types/select_state.js";

export class SelectModel extends BaseModel<SelectState> {
  static readonly DEFAULT_ANCHOR_RECT: BoundingRect = { x: 0, y: 0, width: 200, height: 40 };

  #options: ReadonlyArray<SelectOption | SelectOptionGroup>;
  #controlled: boolean;
  #selectionModel: SelectionModel;

  constructor(options: {
    readonly options: ReadonlyArray<SelectOption | SelectOptionGroup>;
    readonly initialValue?: string | undefined;
    readonly controlled?: boolean | undefined;
    readonly disabled?: boolean | undefined;
    readonly invalid?: boolean | undefined;
    readonly searchable?: boolean | undefined;
  }) {
    const allFlatOptions = flattenSelectOptions(options.options, "");
    const selectionModel = new SelectionModel({
      mode: "single",
      items: allFlatOptions.map((item) => item.option.value),
      initialSelected: options.initialValue !== undefined ? [options.initialValue] : [],
    });
    const selectedValue = options.initialValue ?? selectionModel.getSelectedIds()[0];
    const selectedOption = allFlatOptions.find(
      (item) => item.option.value === selectedValue,
    )?.option;

    super({
      selectedValue,
      selectedOption,
      allFlatOptions,
      visibleOptions: allFlatOptions,
      open: false,
      anchorRect: SelectModel.DEFAULT_ANCHOR_RECT,
      searchQuery: "",
      activeIndex: 0,
      triggerHovered: false,
      triggerFocused: false,
      disabled: options.disabled === true,
      invalid: options.invalid === true,
      searchable: options.searchable === true,
    });
    this.#options = options.options;
    this.#controlled = options.controlled === true;
    this.#selectionModel = selectionModel;
  }

  static findNextEnabledOptionIndex(
    options: readonly FlattenedSelectOption[],
    startIndex: number,
    direction: 1 | -1,
  ): number {
    const count = options.length;
    if (count === 0) {
      return -1;
    }
    for (let step = 1; step <= count; step += 1) {
      const candidate = (startIndex + direction * step + count * 2) % count;
      if (options[candidate]?.option.disabled !== true) {
        return candidate;
      }
    }
    return -1;
  }

  static findBoundaryEnabledOptionIndex(
    options: readonly FlattenedSelectOption[],
    fromEnd: boolean,
  ): number {
    if (fromEnd) {
      for (let idx = options.length - 1; idx >= 0; idx -= 1) {
        if (options[idx]?.option.disabled !== true) {
          return idx;
        }
      }
      return -1;
    }
    for (let idx = 0; idx < options.length; idx += 1) {
      if (options[idx]?.option.disabled !== true) {
        return idx;
      }
    }
    return -1;
  }

  syncExternal(options: {
    readonly options: ReadonlyArray<SelectOption | SelectOptionGroup>;
    readonly controlled: boolean;
    readonly value?: string | undefined;
    readonly disabled: boolean;
    readonly invalid: boolean;
    readonly searchable: boolean;
  }): void {
    const optionsChanged = this.#options !== options.options;
    this.#options = options.options;
    this.#controlled = options.controlled;

    this.syncStateSilent((prev) => {
      const allFlatOptions = optionsChanged
        ? flattenSelectOptions(this.#options, "")
        : prev.allFlatOptions;
      const visibleOptions =
        optionsChanged || prev.searchable !== options.searchable
          ? flattenSelectOptions(this.#options, options.searchable ? prev.searchQuery : "")
          : prev.visibleOptions;
      const nextSelectedValue = options.controlled ? options.value : prev.selectedValue;
      const selectedOption =
        optionsChanged || nextSelectedValue !== prev.selectedValue
          ? allFlatOptions.find((item) => item.option.value === nextSelectedValue)?.option
          : prev.selectedOption;

      if (
        !optionsChanged &&
        prev.selectedValue === nextSelectedValue &&
        prev.disabled === options.disabled &&
        prev.invalid === options.invalid &&
        prev.searchable === options.searchable
      ) {
        return prev;
      }
      this.#selectionModel = new SelectionModel({
        mode: "single",
        items: allFlatOptions.map((item) => item.option.value),
        initialSelected: nextSelectedValue !== undefined ? [nextSelectedValue] : [],
      });
      return {
        ...prev,
        selectedValue: nextSelectedValue,
        selectedOption,
        allFlatOptions,
        visibleOptions,
        disabled: options.disabled,
        invalid: options.invalid,
        searchable: options.searchable,
      };
    });
  }

  commitSelection(optionValue: string, optionDisabled: boolean | undefined): boolean {
    const state = this.getState();
    if (state.disabled || optionDisabled === true) {
      return false;
    }
    if (!this.#controlled) {
      this.#selectionModel.select(optionValue);
    }
    this.updateState((prev) => {
      const nextSelectedValue = this.#controlled ? prev.selectedValue : optionValue;
      const selectedOption = this.#controlled
        ? prev.selectedOption
        : prev.allFlatOptions.find((item) => item.option.value === optionValue)?.option;
      return {
        ...prev,
        selectedValue: nextSelectedValue,
        selectedOption,
        open: false,
        searchQuery: "",
        visibleOptions: prev.allFlatOptions,
      };
    });
    return true;
  }

  openDropdown(anchorRect: BoundingRect, activeIndex: number): void {
    this.updateState((prev) => ({ ...prev, open: true, anchorRect, activeIndex }));
  }

  closeDropdown(): void {
    this.updateState((prev) =>
      !prev.open && prev.searchQuery === ""
        ? prev
        : { ...prev, open: false, searchQuery: "", visibleOptions: prev.allFlatOptions },
    );
  }

  setSearchQuery(searchQuery: string): void {
    this.updateState((prev) => ({
      ...prev,
      searchQuery,
      activeIndex: 0,
      visibleOptions: flattenSelectOptions(this.#options, prev.searchable ? searchQuery : ""),
    }));
  }

  setActiveIndex(activeIndex: number): void {
    this.updateState((prev) =>
      prev.activeIndex === activeIndex ? prev : { ...prev, activeIndex },
    );
  }

  setTriggerHovered(triggerHovered: boolean): void {
    this.updateState((prev) => {
      const next = prev.disabled ? false : triggerHovered;
      return prev.triggerHovered === next ? prev : { ...prev, triggerHovered: next };
    });
  }

  setTriggerFocused(triggerFocused: boolean): void {
    this.updateState((prev) =>
      prev.triggerFocused === triggerFocused ? prev : { ...prev, triggerFocused },
    );
  }

  deriveTriggerSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.open || state.triggerFocused) {
      return "focus";
    }
    if (state.invalid) {
      return "invalid";
    }
    if (state.triggerHovered) {
      return "hover";
    }
    return "rest";
  }
}
