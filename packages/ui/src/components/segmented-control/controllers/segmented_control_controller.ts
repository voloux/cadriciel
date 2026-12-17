import { BaseController, RovingFocusController } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { SegmentedControlModel } from "../models/segmented_control_model.js";
import { isSegmentRovingKey } from "../utils/is_segment_roving_key.js";

import type { SegmentKeyEvent } from "../types/segment_key_event.js";
import type { SegmentPointerEvent } from "../types/segment_pointer_event.js";
import type { SegmentRovingKey } from "../types/segment_roving_key.js";
import type { SegmentScrubSession } from "../types/segment_scrub_session.js";
import type { SegmentedControlOptionDescriptor } from "../types/segmented_control_option_descriptor.js";
import type { SegmentedControlState } from "../types/segmented_control_state.js";
import type { SegmentedControlSyncOptions } from "../types/segmented_control_sync_options.js";

export class SegmentedControlController extends BaseController<
  SegmentedControlState,
  SegmentedControlModel
> {
  #onChange: ((value: string) => void) | undefined;
  #suppressNextPress = false;
  #scrubSession: SegmentScrubSession | null = null;

  constructor(
    modelOrOptions:
      | SegmentedControlModel
      | {
          readonly options: readonly SegmentedControlOptionDescriptor[];
          readonly initialValue?: string | undefined;
          readonly defaultValue?: string | undefined;
          readonly controlled?: boolean | undefined;
          readonly disabled?: boolean | undefined;
        },
  ) {
    super(
      modelOrOptions instanceof SegmentedControlModel
        ? modelOrOptions
        : new SegmentedControlModel(modelOrOptions),
    );
  }

  syncOptions(options: SegmentedControlSyncOptions): void {
    this.#onChange = options.onChange;
    this.model.syncExternal(options);
  }

  selectOption(optionValue: string, onTactile?: () => void): boolean {
    if (!this.model.selectOption(optionValue)) {
      return false;
    }
    onTactile?.();
    this.#onChange?.(optionValue);
    return true;
  }

  handleSegmentPress(optionValue: string, onTactile?: () => void): boolean {
    if (this.#suppressNextPress) {
      this.#suppressNextPress = false;
      return false;
    }
    return this.selectOption(optionValue, onTactile);
  }

  handleTrackPointerDown(event: SegmentPointerEvent, scrubEnabled: boolean): void {
    this.#suppressNextPress = false;
    if (!scrubEnabled || event.clientX === undefined) {
      return;
    }
    this.#scrubSession = {
      pointerId: event.pointerId ?? 1,
      startX: event.clientX,
      activated: false,
      lastIndex: this.model.getState().selectedIndex,
    };
  }

  handleTrackPointerMove(
    event: SegmentPointerEvent,
    context: {
      readonly scrubEnabled: boolean;
      readonly isRtl: boolean;
      readonly itemNodes: readonly unknown[];
      readonly onActiveSegmentNode?: ((node: unknown) => void) | undefined;
      readonly onTactile?: (() => void) | undefined;
    },
  ): void {
    const session = this.#scrubSession;
    const pointerId = event.pointerId ?? 1;
    if (
      !context.scrubEnabled ||
      session === null ||
      session.pointerId !== pointerId ||
      event.clientX === undefined
    ) {
      return;
    }
    if (!session.activated) {
      if (Math.abs(event.clientX - session.startX) < 4) {
        return;
      }
      session.activated = true;
      DomInteractionController.safeSetPointerCapture(event.currentTarget, session.pointerId);
    }
    const options = this.model.getOptions();
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0 || options.length === 0) {
      return;
    }
    const rawRatio = Math.max(0, Math.min(0.9999, (event.clientX - rect.left) / rect.width));
    const ratio = context.isRtl ? 1 - rawRatio : rawRatio;
    const targetIndex = Math.min(
      options.length - 1,
      Math.max(0, Math.floor(ratio * options.length)),
    );
    if (targetIndex === session.lastIndex) {
      return;
    }
    const targetOption = options[targetIndex];
    if (targetOption === undefined || targetOption.disabled === true) {
      return;
    }
    session.lastIndex = targetIndex;
    const targetNode = context.itemNodes[targetIndex];
    if (targetNode !== undefined && targetNode !== null) {
      context.onActiveSegmentNode?.(targetNode);
    }
    this.selectOption(targetOption.value, context.onTactile);
  }

  handleTrackPointerEnd(event: SegmentPointerEvent): void {
    const session = this.#scrubSession;
    const pointerId = event.pointerId ?? 1;
    if (session === null || session.pointerId !== pointerId) {
      return;
    }
    if (session.activated) {
      DomInteractionController.safeReleasePointerCapture(event.currentTarget, session.pointerId);
      this.#suppressNextPress = true;
    }
    this.#scrubSession = null;
  }

  handleKeyDown(
    currentIndex: number,
    event: SegmentKeyEvent,
    context: {
      readonly isRtl: boolean;
      readonly itemNodes: readonly unknown[];
      readonly onTactile?: (() => void) | undefined;
    },
  ): void {
    this.#suppressNextPress = false;
    const state = this.model.getState();
    if (state.disabled || !isSegmentRovingKey(event.key)) {
      return;
    }
    const options = this.model.getOptions();
    let mappedKey: SegmentRovingKey = event.key;
    if (event.key === "ArrowDown") {
      mappedKey = "ArrowRight";
    } else if (event.key === "ArrowUp") {
      mappedKey = "ArrowLeft";
    } else if (context.isRtl) {
      if (event.key === "ArrowRight") {
        mappedKey = "ArrowLeft";
      } else if (event.key === "ArrowLeft") {
        mappedKey = "ArrowRight";
      }
    }
    const roving = new RovingFocusController({
      count: options.length,
      orientation: "horizontal",
      wrap: true,
      initialIndex: currentIndex,
      disabledIndices: state.disabledIndices,
    });
    const nextIndex = roving.move(mappedKey);
    if (nextIndex >= 0 && nextIndex !== currentIndex) {
      event.preventDefault();
      const nextOption = options[nextIndex];
      if (nextOption !== undefined) {
        this.selectOption(nextOption.value, context.onTactile);
        DomInteractionController.focusDomElement(context.itemNodes[nextIndex]);
      }
    }
  }

  handleItemFocus(index: number, focusVisible: boolean): void {
    if (focusVisible) {
      this.model.setFocusedIndex(index);
    }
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

  protected override onUnmount(): void {
    this.#scrubSession = null;
    this.#suppressNextPress = false;
  }
}
