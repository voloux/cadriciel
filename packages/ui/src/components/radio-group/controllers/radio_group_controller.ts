import { BaseController, RovingFocusController, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { RadioGroupModel } from "../models/radio_group_model.js";
import { isRadioRovingKey } from "../utils/is_radio_roving_key.js";

import type { RadioGroupOptionDescriptor } from "../types/radio_group_option_descriptor.js";
import type { RadioGroupState } from "../types/radio_group_state.js";
import type { RadioGroupSyncOptions } from "../types/radio_group_sync_options.js";
import type { RadioKeyEvent } from "../types/radio_key_event.js";
import type { RadioRovingKey } from "../types/radio_roving_key.js";

export class RadioGroupController extends BaseController<RadioGroupState, RadioGroupModel> {
  #onChange: ((value: string) => void) | undefined;

  constructor(
    modelOrOptions:
      | RadioGroupModel
      | {
          readonly options: readonly RadioGroupOptionDescriptor[];
          readonly initialValue?: string | undefined;
          readonly controlled?: boolean | undefined;
          readonly disabled?: boolean | undefined;
        },
  ) {
    super(
      modelOrOptions instanceof RadioGroupModel
        ? modelOrOptions
        : new RadioGroupModel(modelOrOptions),
    );
  }

  syncOptions(options: RadioGroupSyncOptions): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  /** Choosing the chosen option again changes nothing, so nothing is reported. */
  selectOption(optionValue: string, onSelectionFeedback?: () => void): boolean {
    const isChosen = this.getState().selectedValue === optionValue;
    if (isChosen || !this.model.selectOption(optionValue)) {
      return false;
    }
    onSelectionFeedback?.();
    this.#onChange?.(optionValue);
    return true;
  }

  handleKeyDown(
    currentIndex: number,
    event: RadioKeyEvent,
    context: {
      readonly isRtl: boolean;
      readonly itemNodes: readonly unknown[];
      readonly onSelectionFeedback?: (() => void) | undefined;
    },
  ): void {
    const state = this.model.getState();
    if (state.disabled || !isRadioRovingKey(event.key) || isBrowserShortcut(event)) {
      return;
    }
    const options = this.model.getOptions();
    let logicalKey: RadioRovingKey = event.key;
    if (event.key === "ArrowRight") {
      logicalKey = context.isRtl ? "ArrowUp" : "ArrowDown";
    } else if (event.key === "ArrowLeft") {
      logicalKey = context.isRtl ? "ArrowDown" : "ArrowUp";
    }
    const roving = new RovingFocusController({
      count: options.length,
      orientation: "vertical",
      wrap: true,
      initialIndex: currentIndex,
      disabledIndices: state.disabledIndices,
    });
    const nextIndex = roving.move(logicalKey);
    if (nextIndex >= 0 && nextIndex !== currentIndex) {
      event.preventDefault();
      const nextOption = options[nextIndex];
      if (nextOption !== undefined) {
        this.selectOption(nextOption.value, context.onSelectionFeedback);
        DomInteractionController.focusDomElement(context.itemNodes[nextIndex]);
      }
    }
  }

  handleItemFocus(index: number, focusVisible: boolean): void {
    this.model.setFocusedIndex(focusVisible ? index : null);
  }

  handleItemBlur(index: number): void {
    this.model.clearFocusedIndex(index);
    this.model.clearPressedIndex(index);
  }

  handleItemHoverIn(index: number, itemDisabled: boolean): void {
    if (!itemDisabled) {
      this.model.setHoveredIndex(index);
    }
  }

  handleItemHoverOut(index: number): void {
    this.model.clearHoveredIndex(index);
    this.model.clearPressedIndex(index);
  }

  handleItemPressIn(index: number, itemDisabled: boolean): void {
    if (!itemDisabled) {
      this.model.setPressedIndex(index);
    }
  }

  handleItemPressOut(index: number): void {
    this.model.clearPressedIndex(index);
  }
}
