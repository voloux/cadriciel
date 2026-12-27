import {
  BaseController,
  DisclosureController,
  RovingFocusController,
  isBrowserShortcut,
} from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { AccordionModel } from "../models/accordion_model.js";
import { isAccordionNavKey } from "../utils/is_accordion_nav_key.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { AccordionKeyEvent } from "../types/accordion_key_event.js";
import type { AccordionModelOptions } from "../types/accordion_model_options.js";
import type { AccordionState } from "../types/accordion_state.js";

export class AccordionController extends BaseController<AccordionState, AccordionModel> {
  #disclosureController: DisclosureController;

  constructor(modelOrOptions: AccordionModel | AccordionModelOptions) {
    const model =
      modelOrOptions instanceof AccordionModel
        ? modelOrOptions
        : new AccordionModel(modelOrOptions);
    super(model);
    this.#disclosureController = new DisclosureController(model.getDisclosureModel());
  }

  getDisclosureController(): DisclosureController {
    return this.#disclosureController;
  }

  syncOptions(options: AccordionModelOptions): void {
    this.model.syncOptions(options);
    this.#disclosureController = new DisclosureController(this.model.getDisclosureModel());
  }

  toggleItem(
    itemId: string,
    onOpenChange?: (nextOpenIds: readonly string[]) => void,
    onTactile?: (event: HapticEvent) => void,
  ): readonly string[] | null {
    const nextOpenIds = this.model.toggleItem(itemId);
    if (nextOpenIds === null) {
      return null;
    }
    onTactile?.("selection");
    onOpenChange?.(nextOpenIds);
    return nextOpenIds;
  }

  handleHeaderKeyDown(
    currentIndex: number,
    event: AccordionKeyEvent,
    headerNodes: readonly unknown[],
  ): number {
    if (!isAccordionNavKey(event.key) || isBrowserShortcut(event)) {
      return currentIndex;
    }
    const roving = new RovingFocusController({
      count: this.model.getItemCount(),
      orientation: "vertical",
      wrap: true,
      initialIndex: currentIndex,
      disabledIndices: this.model.getState().disabledIndices,
    });
    const nextIndex = roving.move(event.key);
    if (nextIndex >= 0 && nextIndex !== currentIndex) {
      event.preventDefault();
      DomInteractionController.focusDomElement(headerNodes[nextIndex]);
      return nextIndex;
    }
    return currentIndex;
  }

  handleHoverIn(itemId: string, disabled: boolean | undefined): void {
    if (disabled !== true) {
      this.model.setHoveredId(itemId);
    }
  }

  handleHoverOut(itemId: string): void {
    this.model.clearHoveredId(itemId);
  }

  handlePressIn(itemId: string, disabled: boolean | undefined): void {
    if (disabled !== true) {
      this.model.setPressedId(itemId);
    }
  }

  handlePressOut(itemId: string): void {
    this.model.clearPressedId(itemId);
  }

  handleFocus(itemId: string, disabled: boolean | undefined, shouldShowFocusRing: boolean): void {
    if (disabled !== true && shouldShowFocusRing) {
      this.model.setFocusedId(itemId);
    }
  }

  handleBlur(itemId: string): void {
    this.model.clearFocusedId(itemId);
  }
}
