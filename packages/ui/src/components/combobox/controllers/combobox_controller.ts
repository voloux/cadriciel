import { BaseController, DisclosureController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { ComboboxModel } from "../models/combobox_model.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ComboboxKeyEvent } from "../types/combobox_key_event.js";
import type { ComboboxOption } from "../types/combobox_option.js";
import type { ComboboxState } from "../types/combobox_state.js";
import type { ComboboxSyncOptions } from "../types/combobox_sync_options.js";

export class ComboboxController extends BaseController<ComboboxState, ComboboxModel> {
  static readonly #POPOVER_ID = "listbox";

  #onChange: ((value: string) => void) | undefined;
  #onCreateOption: ((query: string) => void) | undefined;
  readonly #disclosure = new DisclosureController();

  constructor(
    modelOrOptions:
      | ComboboxModel
      | {
          readonly options: readonly ComboboxOption[];
          readonly initialValue?: string | undefined;
          readonly controlled?: boolean | undefined;
          readonly disabled?: boolean | undefined;
          readonly invalid?: boolean | undefined;
          readonly loading?: boolean | undefined;
          readonly creatable?: boolean | undefined;
        },
  ) {
    super(
      modelOrOptions instanceof ComboboxModel ? modelOrOptions : new ComboboxModel(modelOrOptions),
    );
  }

  static #hasBoundingRect(
    node: unknown,
  ): node is {
    readonly getBoundingClientRect: () => {
      readonly left: number;
      readonly top: number;
      readonly width: number;
      readonly height: number;
    };
  } {
    return (
      typeof node === "object" &&
      node !== null &&
      "getBoundingClientRect" in node &&
      typeof node.getBoundingClientRect === "function"
    );
  }

  static readAnchorRect(node: unknown): BoundingRect {
    if (ComboboxController.#hasBoundingRect(node)) {
      const rect = node.getBoundingClientRect();
      return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    }
    return ComboboxModel.DEFAULT_ANCHOR_RECT;
  }

  static resolveOptionBackground(
    isActive: boolean,
    isSelected: boolean,
    activeColor: string,
    selectedColor: string,
  ): string {
    return ComboboxModel.resolveOptionBackground(isActive, isSelected, activeColor, selectedColor);
  }

  syncOptions(options: ComboboxSyncOptions): void {
    this.#onChange = options.onChange;
    this.#onCreateOption = options.onCreateOption;
    this.model.syncExternal(options);
  }

  closeDropdown(): void {
    this.#disclosure.close(ComboboxController.#POPOVER_ID);
    this.model.closeDropdown(true);
  }

  selectOption(option: ComboboxOption, onSelectionFeedback?: () => void): boolean {
    if (!this.model.selectOption(option)) {
      return false;
    }
    this.#disclosure.close(ComboboxController.#POPOVER_ID);
    onSelectionFeedback?.();
    this.#onChange?.(option.value);
    return true;
  }

  triggerCreate(onSelectionFeedback?: () => void): string | null {
    const created = this.model.createFromQuery();
    if (created === null) {
      return null;
    }
    this.#disclosure.close(ComboboxController.#POPOVER_ID);
    onSelectionFeedback?.();
    this.#onCreateOption?.(created);
    this.#onChange?.(created);
    return created;
  }

  handleChangeText(nextText: string, containerNode: unknown): void {
    if (this.model.getState().disabled) {
      return;
    }
    this.#disclosure.open(ComboboxController.#POPOVER_ID);
    this.model.setQueryAndOpen(nextText, ComboboxController.readAnchorRect(containerNode));
  }

  handleFocus(containerNode: unknown): void {
    if (this.model.getState().disabled) {
      return;
    }
    this.#disclosure.open(ComboboxController.#POPOVER_ID);
    this.model.setFocused(true, ComboboxController.readAnchorRect(containerNode));
  }

  handleBlur(): void {
    this.model.setFocused(false);
  }

  handleToggleOpen(containerNode: unknown, inputNode: unknown): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    if (state.open) {
      this.#disclosure.close(ComboboxController.#POPOVER_ID);
      this.model.closeDropdown(false);
      return;
    }
    this.#disclosure.open(ComboboxController.#POPOVER_ID);
    this.model.openDropdown(ComboboxController.readAnchorRect(containerNode));
    DomInteractionController.focusDomElement(inputNode);
  }

  handleKeyDown(event: ComboboxKeyEvent, onSelectionFeedback?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!state.open) {
        this.#disclosure.open(ComboboxController.#POPOVER_ID);
        this.model.openDropdown(undefined, 0);
        return;
      }
      if (state.totalActionableCount > 0) {
        this.model.setActiveIndex((state.activeIndex + 1) % state.totalActionableCount);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!state.open) {
        this.#disclosure.open(ComboboxController.#POPOVER_ID);
        this.model.openDropdown(undefined, Math.max(0, state.totalActionableCount - 1));
        return;
      }
      if (state.totalActionableCount > 0) {
        this.model.setActiveIndex(
          (state.activeIndex - 1 + state.totalActionableCount) % state.totalActionableCount,
        );
      }
      return;
    }
    if (event.key === "Enter") {
      if (!state.open) {
        return;
      }
      event.preventDefault();
      if (
        state.clampedActiveIndex >= 0 &&
        state.clampedActiveIndex < state.filteredOptions.length
      ) {
        const option = state.filteredOptions[state.clampedActiveIndex];
        if (option !== undefined) {
          this.selectOption(option, onSelectionFeedback);
        }
        return;
      }
      if (state.showCreateRow) {
        this.triggerCreate(onSelectionFeedback);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      this.#disclosure.close(ComboboxController.#POPOVER_ID);
      this.model.closeDropdown(false);
      return;
    }
    if (event.key === "Tab") {
      this.closeDropdown();
    }
  }

  setActiveIndex(index: number): void {
    this.model.setActiveIndex(index);
  }

  deriveInputSurfaceState(): SurfaceInteractionState {
    return this.model.deriveInputSurfaceState();
  }
}
