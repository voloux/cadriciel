import {
  BaseController,
  DisclosureController,
  isComposingKeyEvent,
  isBrowserShortcut,
} from "@voloux/ui/core";

import { DomInteractionController, ReleaseClickController } from "../../../shared/index.js";
import { ReactionPickerModel } from "../models/reaction_picker_model.js";

import type { ReleasedPointer } from "../../../shared/index.js";
import type { ReactionItem } from "../types/reaction_item.js";
import type { ReactionPickerKeyEvent } from "../types/reaction_picker_key_event.js";
import type { ReactionPickerState } from "../types/reaction_picker_state.js";
import type { ReactionPickerSyncOptions } from "../types/reaction_picker_sync_options.js";
import type { ReactionPressTarget } from "../types/reaction_press_target.js";

export class ReactionPickerController extends BaseController<
  ReactionPickerState,
  ReactionPickerModel
> {
  static readonly #POPOVER_ID = "popover";

  #onToggleReaction: ((reactionId: string, selected: boolean) => void) | undefined;
  #onLongPressReaction: ((reactionId: string) => void) | undefined;
  #longPressTarget: ReactionPressTarget | null = null;
  readonly #releaseClick = new ReleaseClickController();
  readonly #disclosure = new DisclosureController();

  constructor(
    modelOrOptions:
      | ReactionPickerModel
      | {
          readonly reactions: readonly ReactionItem[];
          readonly selectedIds?: readonly string[] | undefined;
          readonly defaultSelectedIds?: readonly string[] | undefined;
          readonly controlled?: boolean | undefined;
          readonly disabled?: boolean | undefined;
        },
  ) {
    super(
      modelOrOptions instanceof ReactionPickerModel
        ? modelOrOptions
        : new ReactionPickerModel(modelOrOptions),
    );
  }

  syncOptions(options: ReactionPickerSyncOptions): void {
    this.#onToggleReaction = options.onToggleReaction;
    this.#onLongPressReaction = options.onLongPressReaction;
    this.model.syncExternal(options);
  }

  computeDisplayCount(item: ReactionItem, isSelected: boolean): number {
    return ReactionPickerModel.computeDisplayCount(
      item,
      this.model.isControlled(),
      isSelected,
      this.model.wasInitiallySelected(item.id),
    );
  }

  prepareLongPressTarget(reactionId: string, event: ReleasedPointer): void {
    this.#releaseClick.end();
    // React takes the element away from the event once it has been handled.
    const { currentTarget, pointerId, pointerType } = event;
    this.#longPressTarget = { reactionId, pointer: { currentTarget, pointerId, pointerType } };
  }

  triggerLongPress(): void {
    const target = this.#longPressTarget;
    if (target !== null) {
      this.#releaseClick.expectAfterRelease(target.pointer);
      this.#onLongPressReaction?.(target.reactionId);
    }
  }

  handleToggle(reactionId: string, onTactile?: () => void): boolean | null {
    if (this.#releaseClick.consumeClick()) {
      return null;
    }
    const nextSelected = this.model.toggleReaction(reactionId);
    if (nextSelected === null) {
      return null;
    }
    onTactile?.();
    this.#onToggleReaction?.(reactionId, nextSelected);
    return nextSelected;
  }

  closePopover(onTactile?: () => void): void {
    const wasOpen = this.model.getState().expanded;
    if (wasOpen) {
      onTactile?.();
    }
    this.#disclosure.close(ReactionPickerController.#POPOVER_ID);
    this.model.setExpanded(false);
  }

  handleToggleExpand(onTactile?: () => void): void {
    const state = this.model.getState();
    if (state.disabled) {
      return;
    }
    onTactile?.();
    if (state.expanded) {
      this.#disclosure.close(ReactionPickerController.#POPOVER_ID);
      this.model.setExpanded(false);
      return;
    }
    this.#disclosure.open(ReactionPickerController.#POPOVER_ID);
    this.model.setExpanded(true);
  }

  /** How many tiles of at least `tileWidth` fit next to each other. */
  static countColumns(gridWidth: number, tileWidth: number, gap: number): number {
    return Math.max(1, Math.floor((gridWidth + gap) / (tileWidth + gap)));
  }

  handlePopoverKeyDown(
    event: ReactionPickerKeyEvent,
    grid: {
      readonly columns: number;
      readonly isRtl: boolean;
      readonly panelNode?: unknown;
      /** Gets the focus from the panel once it closes. */
      readonly returnNode?: unknown;
    },
    onTactile?: () => void,
  ): void {
    const state = this.model.getState();
    // An input method uses the same keys for its list of words.
    if (!state.expanded || isComposingKeyEvent(event) || isBrowserShortcut(event)) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      this.closePopover(onTactile);
      const { panelNode, returnNode } = grid;
      if (
        DomInteractionController.isHtmlElement(panelNode) &&
        panelNode.contains(DomInteractionController.getActiveElement(panelNode))
      ) {
        DomInteractionController.focusDomElement(returnNode);
      }
      return;
    }
    if (state.filteredGridReactions.length === 0) {
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      this.model.moveActiveGridRow(event.key === "ArrowDown" ? 1 : -1, grid.columns);
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const movesForward = (event.key === "ArrowRight") !== grid.isRtl;
      this.model.moveActiveGridIndex(movesForward ? 1 : -1);
    }
  }

  handleSearchKeyDown(event: ReactionPickerKeyEvent, onTactile?: () => void): void {
    const state = this.model.getState();
    if (!state.expanded || event.key !== "Enter" || isComposingKeyEvent(event)) {
      return;
    }
    const chosen = state.filteredGridReactions[state.activeGridIndex];
    if (chosen !== undefined) {
      event.preventDefault();
      this.handleToggle(chosen.id, onTactile);
    }
  }

  setSearchQuery(query: string): void {
    this.model.setSearchQuery(query);
  }

  setActiveGridIndex(index: number): void {
    this.model.setActiveGridIndex(index);
  }

  handleFocus(id: string, focusVisible: boolean): void {
    this.model.setFocusedId(focusVisible ? id : null);
  }

  handleBlur(id: string): void {
    this.model.clearFocusedId(id);
  }

  protected override onUnmount(): void {
    this.#longPressTarget = null;
    this.#releaseClick.end();
  }
}
