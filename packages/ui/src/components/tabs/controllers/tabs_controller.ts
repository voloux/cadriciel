import {
  BaseController,
  RovingFocusController,
  SelectionController,
  isBrowserShortcut,
} from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { TabsModel } from "../models/tabs_model.js";
import { isTabsRovingKey } from "../utils/is_tabs_roving_key.js";
import { resolveHoveredTabIndex } from "../utils/resolve_hovered_tab_index.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { TabItem } from "../types/tab_item.js";
import type { TabsDragOptions } from "../types/tabs_drag_options.js";
import type { TabsDragPointerEvent } from "../types/tabs_drag_pointer_event.js";
import type { TabsDragSession } from "../types/tabs_drag_session.js";
import type { TabsKeyEvent } from "../types/tabs_key_event.js";
import type { TabsKeyboardContext } from "../types/tabs_keyboard_context.js";
import type { TabsModelOptions } from "../types/tabs_model_options.js";
import type { TabsRovingKey } from "../types/tabs_roving_key.js";
import type { TabsState } from "../types/tabs_state.js";

export class TabsController extends BaseController<TabsState, TabsModel> {
  #dragSession: TabsDragSession | null = null;
  #selectionController: SelectionController;

  constructor(modelOrOptions: TabsModel | TabsModelOptions) {
    const model =
      modelOrOptions instanceof TabsModel ? modelOrOptions : new TabsModel(modelOrOptions);
    super(model);
    this.#selectionController = new SelectionController(model.getSelectionModel());
  }

  getSelectionController(): SelectionController {
    return this.#selectionController;
  }

  syncOptions(options: TabsModelOptions): void {
    this.model.syncOptions(options);
    this.#selectionController = new SelectionController(this.model.getSelectionModel());
  }

  resolveOrderedItems<TValue extends string = string>(
    items: ReadonlyArray<TabItem<TValue>>,
    orderedValues: readonly string[] = this.model.getState().orderedValues,
  ): ReadonlyArray<TabItem<TValue>> {
    const byValue = new Map<string, TabItem<TValue>>();
    for (const item of items) {
      byValue.set(item.value, item);
    }
    const result: Array<TabItem<TValue>> = [];
    for (const value of orderedValues) {
      const found = byValue.get(value);
      if (found !== undefined) {
        result.push(found);
        byValue.delete(value);
      }
    }
    for (const remaining of byValue.values()) {
      result.push(remaining);
    }
    return result;
  }

  /** Choosing the open tab again changes nothing, so nothing is reported. */
  selectTab(
    value: string,
    onChange?: (value: string) => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    const isOpen = this.model.getState().activeValue === value;
    if (isOpen || !this.model.selectTab(value)) {
      return false;
    }
    onTactile?.("selection");
    onChange?.(value);
    return true;
  }

  setHoveredValue(value: string, disabled: boolean | undefined): void {
    if (disabled === true) {
      return;
    }
    this.model.setHoveredValue(value);
  }

  clearHoveredValue(value: string): void {
    this.model.clearHoveredValue(value);
  }

  commitOrder(
    fromIndex: number,
    toIndex: number,
    onReorder?: (nextOrder: readonly string[]) => void,
    onTactile?: (event: HapticEvent) => void,
  ): readonly string[] | null {
    const nextOrder = this.model.reorderByIndex(fromIndex, toIndex);
    if (nextOrder === null) {
      return null;
    }
    this.#selectionController = new SelectionController(this.model.getSelectionModel());
    onTactile?.("snap");
    onReorder?.(nextOrder);
    return nextOrder;
  }

  handleKeyDown(currentIndex: number, event: TabsKeyEvent, context: TabsKeyboardContext): void {
    if (!isTabsRovingKey(event.key)) {
      return;
    }

    const state = this.model.getState();
    const isVertical = context.orientation === "vertical";

    if (event.altKey === true && context.canReorder) {
      let delta = 0;
      if (!isVertical) {
        if (event.key === "ArrowLeft") {
          delta = context.isRtl ? 1 : -1;
        } else if (event.key === "ArrowRight") {
          delta = context.isRtl ? -1 : 1;
        }
      } else if (event.key === "ArrowUp") {
        delta = -1;
      } else if (event.key === "ArrowDown") {
        delta = 1;
      }
      if (delta !== 0) {
        // Also for the first and last tab, where the browser would leave the page.
        event.preventDefault();
        event.stopPropagation();
        const targetIndex = currentIndex + delta;
        if (targetIndex >= 0 && targetIndex < state.orderedValues.length) {
          this.commitOrder(currentIndex, targetIndex, context.onReorder, context.onTactile);
          DomInteractionController.focusDomElement(context.tabNodes[targetIndex]);
        }
        return;
      }
    }
    if (isBrowserShortcut(event)) {
      return;
    }

    const roving = new RovingFocusController({
      count: state.orderedValues.length,
      orientation: context.orientation,
      wrap: true,
      initialIndex: currentIndex,
      disabledIndices: state.disabledIndices,
    });

    let mappedKey: TabsRovingKey = event.key;
    if (context.orientation === "horizontal" && context.isRtl) {
      if (event.key === "ArrowLeft") {
        mappedKey = "ArrowRight";
      } else if (event.key === "ArrowRight") {
        mappedKey = "ArrowLeft";
      }
    }

    const nextIndex = roving.move(mappedKey);
    if (nextIndex >= 0 && nextIndex !== currentIndex) {
      event.preventDefault();
      const nextValue = state.orderedValues[nextIndex];
      if (nextValue !== undefined && !this.model.isValueDisabled(nextValue)) {
        this.selectTab(nextValue, context.onChange, context.onTactile);
        DomInteractionController.focusDomElement(context.tabNodes[nextIndex]);
      }
    }
  }

  handleSwipeCommit(
    dir: -1 | 1,
    onChange?: (value: string) => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    const state = this.model.getState();
    if (state.activeIndex < 0) {
      return false;
    }
    const roving = new RovingFocusController({
      count: state.orderedValues.length,
      orientation: "horizontal",
      wrap: false,
      initialIndex: state.activeIndex,
      disabledIndices: state.disabledIndices,
    });
    const nextIdx = roving.move(dir === -1 ? "ArrowRight" : "ArrowLeft");
    const nextValue = state.orderedValues[nextIdx];
    if (nextIdx >= 0 && nextIdx !== state.activeIndex && nextValue !== undefined) {
      return this.selectTab(nextValue, onChange, onTactile);
    }
    return false;
  }

  handleDragPointerDown(
    index: number,
    value: string,
    event: TabsDragPointerEvent,
    options: Pick<TabsDragOptions, "canReorder" | "isVertical">,
  ): void {
    if (!options.canReorder || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    const pointerId = event.pointerId ?? 0;
    this.#dragSession = {
      pointerId,
      startIndex: index,
      startCoord: options.isVertical ? event.clientY : event.clientX,
      dragValue: value,
      activated: false,
      overIndex: index,
    };
  }

  handleDragPointerMove(event: TabsDragPointerEvent, options: TabsDragOptions): void {
    const session = this.#dragSession;
    const pointerId = event.pointerId ?? 0;
    if (!options.canReorder || session === null || session.pointerId !== pointerId) {
      return;
    }
    const coord = options.isVertical ? event.clientY : event.clientX;
    if (!session.activated) {
      if (Math.abs(coord - session.startCoord) < options.activationDistancePx) {
        return;
      }
      session.activated = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, pointerId);
      options.onTactile?.("dragStart");
      this.model.setDragVisual({ draggingValue: session.dragValue, overIndex: session.overIndex });
    }
    const nextOver = resolveHoveredTabIndex(
      options.tabNodes,
      coord,
      options.isVertical,
      session.overIndex,
    );
    if (nextOver !== session.overIndex) {
      session.overIndex = nextOver;
      options.onTactile?.("dragMove");
      this.model.setDragVisual({ draggingValue: session.dragValue, overIndex: nextOver });
    }
  }

  handleDragPointerEnd(
    event: TabsDragPointerEvent,
    commit: boolean,
    options: Pick<TabsDragOptions, "onReorder" | "onTactile">,
  ): void {
    const session = this.#dragSession;
    const pointerId = event.pointerId ?? 0;
    if (session === null || session.pointerId !== pointerId) {
      return;
    }
    this.#dragSession = null;
    if (session.activated) {
      DomInteractionController.safeReleasePointerCapture(event.currentTarget, pointerId);
      this.model.setDragVisual(null);
      if (commit && session.overIndex !== session.startIndex) {
        this.commitOrder(
          session.startIndex,
          session.overIndex,
          options.onReorder,
          options.onTactile,
        );
      }
    }
  }

  protected override onUnmount(): void {
    this.#dragSession = null;
  }
}
