import { BaseController } from "@voloux/ui/core";

import { ActionBarModel } from "../models/action_bar_model.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ActionBarPlacement } from "../types/action_bar_placement.js";
import type { ActionBarState } from "../types/action_bar_state.js";

export class ActionBarController extends BaseController<ActionBarState, ActionBarModel> {
  constructor(modelOrSelectedCount?: ActionBarModel | number) {
    super(
      modelOrSelectedCount instanceof ActionBarModel
        ? modelOrSelectedCount
        : new ActionBarModel(modelOrSelectedCount ?? 0),
    );
  }

  static formatCountText(
    selectedCount: number,
    selectionLabel?: (count: number) => string,
  ): string {
    return selectionLabel !== undefined
      ? selectionLabel(selectedCount)
      : `${String(selectedCount)} selected`;
  }

  static resolvePlacement(style: PrimitiveStyle | undefined): ActionBarPlacement {
    const {
      position = "fixed",
      inset,
      insetInline,
      insetInlineStart,
      insetInlineEnd,
    } = style ?? {};
    if (position !== "fixed" && position !== "absolute") {
      return "in-flow";
    }
    const sides = [style?.left, style?.right, inset, insetInline, insetInlineStart, insetInlineEnd];
    return sides.every((side) => side === undefined) ? "centered" : "anchored";
  }

  static shouldClearOnKey(key: string): boolean {
    return key === "Escape";
  }

  syncSelectedCount(selectedCount: number): void {
    this.model.syncSelectedCount(selectedCount);
  }

  handleClearHoverIn(): void {
    this.model.setClearHovered(true);
  }

  handleClearHoverOut(): void {
    this.model.setClearHovered(false);
  }

  handleClearFocus(focusVisible: boolean): void {
    this.model.setClearFocused(focusVisible);
  }

  handleClearBlur(): void {
    this.model.setClearFocused(false);
  }
}
