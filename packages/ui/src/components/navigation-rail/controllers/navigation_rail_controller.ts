import { BaseController, RovingFocusController, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { NavigationRailModel } from "../models/navigation_rail_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { NavigationRailKeyEvent } from "../types/navigation_rail_key_event.js";
import type { NavigationRailModelOptions } from "../types/navigation_rail_model_options.js";
import type { NavigationRailState } from "../types/navigation_rail_state.js";

export class NavigationRailController extends BaseController<
  NavigationRailState,
  NavigationRailModel
> {
  constructor(modelOrOptions: NavigationRailModel | NavigationRailModelOptions) {
    super(
      modelOrOptions instanceof NavigationRailModel
        ? modelOrOptions
        : new NavigationRailModel(modelOrOptions),
    );
  }

  static #isVerticalKey(key: string): key is "ArrowUp" | "ArrowDown" | "Home" | "End" {
    return key === "ArrowUp" || key === "ArrowDown" || key === "Home" || key === "End";
  }

  syncOptions(options: NavigationRailModelOptions): void {
    this.model.syncOptions(options);
  }

  setExpanded(
    nextExpanded: boolean,
    callbacks?: {
      readonly onExpandedChange?: ((expanded: boolean) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (this.model.setExpanded(nextExpanded)) {
      callbacks?.onHaptic?.("snap");
      callbacks?.onExpandedChange?.(nextExpanded);
    }
  }

  handleSwipeCommit(
    dir: -1 | 1,
    callbacks?: {
      readonly onExpandedChange?: ((expanded: boolean) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const isExpanded = this.model.getState().expanded;
    if (dir === 1 && !isExpanded) {
      this.setExpanded(true, callbacks);
    } else if (dir === -1 && isExpanded) {
      this.setExpanded(false, callbacks);
    }
  }

  selectItem(
    itemId: string,
    disabled: boolean | undefined,
    callbacks: {
      readonly onSelect: (id: string) => void;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (disabled === true) {
      return;
    }
    callbacks.onHaptic?.("selection");
    callbacks.onSelect(itemId);
  }

  handleKeyDown(
    currentIndex: number,
    event: NavigationRailKeyEvent,
    context: {
      readonly itemNodes: readonly unknown[];
      readonly onSelect: (id: string) => void;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    if (!NavigationRailController.#isVerticalKey(event.key) || isBrowserShortcut(event)) {
      return;
    }
    const items = this.model.getItems();
    const roving = new RovingFocusController({
      count: items.length,
      orientation: "vertical",
      wrap: true,
      initialIndex: currentIndex,
      disabledIndices: this.model.getState().disabledIndices,
    });
    const nextIndex = roving.move(event.key);
    if (nextIndex >= 0 && nextIndex !== currentIndex) {
      event.preventDefault();
      const nextItem = items[nextIndex];
      if (nextItem !== undefined && nextItem.disabled !== true) {
        this.selectItem(nextItem.id, nextItem.disabled, {
          onSelect: context.onSelect,
          onHaptic: context.onHaptic,
        });
        DomInteractionController.focusDomElement(context.itemNodes[nextIndex]);
      }
    }
  }

  setPressedId(id: string | null): void {
    this.model.setPressedId(id);
  }

  clearPressedId(id: string): void {
    this.model.clearPressedId(id);
  }
}
