import {
  BaseController,
  NodeBoundsReader,
  RovingFocusController,
  isBrowserShortcut,
} from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController, ReleaseClickController } from "../../../shared/index.js";
import { BottomTabBarModel } from "../models/bottom_tab_bar_model.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { ReleasedPointer } from "../../../shared/index.js";
import type { BottomTabBarModelOptions } from "../types/bottom_tab_bar_model_options.js";
import type { BottomTabBarState } from "../types/bottom_tab_bar_state.js";
import type { BottomTabKeyEvent } from "../types/bottom_tab_key_event.js";
import type { BottomTabScrubPointerEvent } from "../types/bottom_tab_scrub_pointer_event.js";
import type { BottomTabScrubSession } from "../types/bottom_tab_scrub_session.js";

export class BottomTabBarController extends BaseController<BottomTabBarState, BottomTabBarModel> {
  /** The click at the end of a long press must not choose the tab. */
  readonly #releaseClick = new ReleaseClickController();
  #scrubSession: BottomTabScrubSession | null = null;
  #longPressTarget: { readonly id: string; readonly pointer: ReleasedPointer } | null = null;

  constructor(modelOrOptions: BottomTabBarModel | BottomTabBarModelOptions) {
    super(
      modelOrOptions instanceof BottomTabBarModel
        ? modelOrOptions
        : new BottomTabBarModel(modelOrOptions),
    );
  }

  static #findTabIndexAtClientX(tabNodes: readonly unknown[], clientX: number): number {
    for (let i = 0; i < tabNodes.length; i += 1) {
      const rect = NodeBoundsReader.read(tabNodes[i]);
      if (rect !== null && clientX >= rect.left && clientX <= rect.left + rect.width) {
        return i;
      }
    }
    return -1;
  }

  static #isHorizontalKey(key: string): key is "ArrowLeft" | "ArrowRight" | "Home" | "End" {
    return key === "ArrowLeft" || key === "ArrowRight" || key === "Home" || key === "End";
  }

  syncOptions(options: BottomTabBarModelOptions): void {
    this.model.syncOptions(options);
  }

  /** Runs when a tab has been held for long enough. The rest of that press does nothing more. */
  handleLongPress(onLongPress?: (id: string) => void): void {
    const target = this.#longPressTarget;
    if (target === null || this.#scrubSession?.scrubbing === true) {
      return;
    }
    this.#releaseClick.expectAfterRelease(target.pointer);
    this.#scrubSession = null;
    onLongPress?.(target.id);
  }

  pressTab(
    itemId: string,
    disabled: boolean | undefined,
    callbacks: {
      readonly onSelect: (id: string) => void;
      readonly onReselect?: ((id: string) => void) | undefined;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    const endsLongPress = this.#releaseClick.consumeClick();
    if (disabled === true || endsLongPress) {
      return;
    }
    if (itemId === this.model.getState().activeId) {
      callbacks.onHaptic?.("impactLight");
      callbacks.onReselect?.(itemId);
      return;
    }
    callbacks.onHaptic?.("selection");
    callbacks.onSelect(itemId);
  }

  handlePointerDown(
    event: BottomTabScrubPointerEvent,
    context: {
      readonly tabNodes: readonly unknown[];
      readonly gesturesEnabled: boolean;
      readonly onLongPressDown: (point: {
        readonly pointerId?: number | undefined;
        readonly clientX: number;
        readonly clientY: number;
      }) => void;
    },
  ): void {
    if (DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    this.#releaseClick.end();
    const items = this.model.getItems();
    const hitIdx = BottomTabBarController.#findTabIndexAtClientX(context.tabNodes, event.clientX);
    const hitItem = hitIdx >= 0 ? items[hitIdx] : undefined;
    if (hitItem !== undefined && hitItem.disabled !== true) {
      // React takes the element away from the event once it has been handled.
      const { currentTarget, pointerId, pointerType } = event;
      this.#longPressTarget = {
        id: hitItem.id,
        pointer: { currentTarget, pointerId, pointerType },
      };
      context.onLongPressDown({
        pointerId: event.pointerId,
        clientX: event.clientX,
        clientY: event.clientY,
      });
    }
    if (!context.gesturesEnabled) {
      return;
    }
    this.#scrubSession = {
      pointerId: event.pointerId ?? 0,
      startX: event.clientX,
      scrubbing: false,
      lastSelectedId: this.model.getState().activeId,
    };
  }

  handlePointerMove(
    event: BottomTabScrubPointerEvent,
    context: {
      readonly tabListNode: unknown;
      readonly tabNodes: readonly unknown[];
      readonly indicatorWidth: number | null;
      readonly gesturesEnabled: boolean;
      readonly onSelect: (id: string) => void;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
      readonly onLongPressMove: (point: {
        readonly pointerId?: number | undefined;
        readonly clientX: number;
        readonly clientY: number;
      }) => void;
    },
  ): void {
    context.onLongPressMove({
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
    });
    const session = this.#scrubSession;
    const pointerId = event.pointerId ?? 0;
    if (!context.gesturesEnabled || session === null || session.pointerId !== pointerId) {
      return;
    }
    if (!session.scrubbing) {
      if (Math.abs(event.clientX - session.startX) < 8) {
        return;
      }
      session.scrubbing = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, pointerId);
    }
    const listRect = NodeBoundsReader.read(context.tabListNode);
    if (listRect !== null && context.indicatorWidth !== null) {
      const rawX = event.clientX - listRect.left - context.indicatorWidth / 2;
      const clampedX = Math.max(0, Math.min(listRect.width - context.indicatorWidth, rawX));
      this.model.setScrubIndicatorX(clampedX);
    }
    const items = this.model.getItems();
    const hitIdx = BottomTabBarController.#findTabIndexAtClientX(context.tabNodes, event.clientX);
    const hitItem = hitIdx >= 0 ? items[hitIdx] : undefined;
    if (
      hitItem !== undefined &&
      hitItem.disabled !== true &&
      hitItem.id !== session.lastSelectedId
    ) {
      session.lastSelectedId = hitItem.id;
      context.onHaptic?.("selection");
      context.onSelect(hitItem.id);
    }
  }

  handlePointerEnd(
    event: BottomTabScrubPointerEvent,
    onLongPressUp: (point: {
      readonly pointerId?: number | undefined;
      readonly clientX: number;
      readonly clientY: number;
    }) => void,
  ): void {
    onLongPressUp({ pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY });
    const session = this.#scrubSession;
    const pointerId = event.pointerId ?? 0;
    if (session?.pointerId === pointerId) {
      if (session.scrubbing) {
        DomInteractionController.safeReleasePointerCapture(event.currentTarget, pointerId);
      }
      this.#scrubSession = null;
      this.model.setScrubIndicatorX(null);
    }
  }

  handleKeyDown(
    currentIndex: number,
    event: BottomTabKeyEvent,
    context: {
      readonly isRtl: boolean;
      readonly tabNodes: readonly unknown[];
      readonly onSelect: (id: string) => void;
      readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
    },
  ): void {
    this.#releaseClick.end();
    if (!BottomTabBarController.#isHorizontalKey(event.key) || isBrowserShortcut(event)) {
      return;
    }
    const items = this.model.getItems();
    const roving = new RovingFocusController({
      count: items.length,
      orientation: "horizontal",
      wrap: true,
      initialIndex: currentIndex,
      disabledIndices: this.model.getState().disabledIndices,
    });
    let mappedKey: "ArrowLeft" | "ArrowRight" | "Home" | "End" = event.key;
    if (context.isRtl) {
      if (event.key === "ArrowLeft") {
        mappedKey = "ArrowRight";
      } else if (event.key === "ArrowRight") {
        mappedKey = "ArrowLeft";
      }
    }
    const nextIndex = roving.move(mappedKey);
    if (nextIndex >= 0 && nextIndex !== currentIndex) {
      event.preventDefault();
      const nextItem = items[nextIndex];
      if (nextItem !== undefined && nextItem.disabled !== true) {
        context.onHaptic?.("selection");
        context.onSelect(nextItem.id);
        DomInteractionController.focusDomElement(context.tabNodes[nextIndex]);
      }
    }
  }

  protected override onUnmount(): void {
    this.#scrubSession = null;
    this.#longPressTarget = null;
    this.#releaseClick.end();
  }
}
