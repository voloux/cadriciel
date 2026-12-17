import { BaseController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { BreadcrumbsModel } from "../models/breadcrumbs_model.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";

import type { BreadcrumbItem } from "../types/breadcrumb_item.js";
import type { BreadcrumbKeyEvent } from "../types/breadcrumb_key_event.js";
import type { BreadcrumbsModelOptions } from "../types/breadcrumbs_model_options.js";
import type { BreadcrumbsState } from "../types/breadcrumbs_state.js";

export class BreadcrumbsController extends BaseController<BreadcrumbsState, BreadcrumbsModel> {
  constructor(modelOrOptions: BreadcrumbsModel | BreadcrumbsModelOptions) {
    super(
      modelOrOptions instanceof BreadcrumbsModel
        ? modelOrOptions
        : new BreadcrumbsModel(modelOrOptions),
    );
  }

  syncOptions(options: BreadcrumbsModelOptions): void {
    this.model.syncOptions(options);
  }

  closeMenu(): void {
    this.model.setMenuOpen(false);
  }

  closeMenuAndRestoreFocus(ellipsisButtonNode: unknown): void {
    this.model.setMenuOpen(false);
    DomInteractionController.focusDomElement(ellipsisButtonNode);
  }

  toggleMenu(onHaptic?: (event: HapticEvent) => void): void {
    onHaptic?.("selection");
    this.model.toggleMenu();
  }

  focusFirstHiddenItem(hiddenItemNodes: readonly unknown[]): void {
    DomInteractionController.focusDomElement(hiddenItemNodes[0]);
  }

  pressBreadcrumb(item: BreadcrumbItem, onHaptic?: (event: HapticEvent) => void): void {
    onHaptic?.("selection");
    item.onPress?.();
  }

  pressHiddenBreadcrumb(
    item: BreadcrumbItem,
    context: {
      readonly ellipsisButtonNode: unknown;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    context.onHaptic?.("selection");
    this.closeMenuAndRestoreFocus(context.ellipsisButtonNode);
    item.onPress?.();
  }

  handleMenuKeyDown(
    event: BreadcrumbKeyEvent,
    context: {
      readonly ellipsisButtonNode: unknown;
      readonly hiddenItemNodes: readonly unknown[];
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const state = this.model.getState();
    if (!state.menuOpen) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.closeMenuAndRestoreFocus(context.ellipsisButtonNode);
      context.onHaptic?.("impactLight");
      return;
    }
    if (event.key === "Tab") {
      event.stopPropagation();
      this.closeMenuAndRestoreFocus(context.ellipsisButtonNode);
      return;
    }
    if (state.hiddenItems.length === 0) {
      return;
    }
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown") {
      nextIndex = (state.focusedHiddenIndex + 1) % state.hiddenItems.length;
    } else if (event.key === "ArrowUp") {
      nextIndex =
        (state.focusedHiddenIndex - 1 + state.hiddenItems.length) % state.hiddenItems.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = state.hiddenItems.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      event.stopPropagation();
      this.model.setFocusedHiddenIndex(nextIndex);
      DomInteractionController.focusDomElement(context.hiddenItemNodes[nextIndex]);
      context.onHaptic?.("selection");
    }
  }

  setHoveredKey(key: string | null): void {
    this.model.setHoveredKey(key);
  }

  clearHoveredKey(key: string): void {
    this.model.clearHoveredKey(key);
  }

  setEllipsisHovered(hovered: boolean): void {
    this.model.setEllipsisHovered(hovered);
  }

  hoverHiddenItem(key: string, idx: number): void {
    this.model.setHoveredHiddenKey(key);
    this.model.setFocusedHiddenIndex(idx);
  }

  clearHoveredHiddenKey(key: string): void {
    this.model.clearHoveredHiddenKey(key);
  }

  setFocusedHiddenIndex(idx: number): void {
    this.model.setFocusedHiddenIndex(idx);
  }

  setAnchorRect(rect: BoundingRect): void {
    this.model.setAnchorRect(rect);
  }

  setFloatingRect(rect: BoundingRect): void {
    this.model.setFloatingRect(rect);
  }
}
