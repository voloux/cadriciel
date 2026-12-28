import { NestedEventGuard } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import type { LongPressPoint } from "../types/long_press_point.js";
import type { LongPressPointerEvent } from "../types/long_press_pointer_event.js";
import type { LongPressSession } from "../types/long_press_session.js";

export class LongPressController {
  static readonly DEFAULT_MOVE_THRESHOLD_PX = 8;

  #session: LongPressSession | null = null;
  #timer: ReturnType<typeof setTimeout> | null = null;

  clearTimer(): void {
    if (this.#timer !== null) {
      clearTimeout(this.#timer);
      this.#timer = null;
    }
  }

  dispose(): void {
    this.clearTimer();
    this.#session = null;
  }

  cancel(
    onPressingChange: (pressing: boolean) => void,
    getOnLongPressEnd: () => ((completed: boolean) => void) | undefined,
  ): void {
    if (this.#session === null) {
      return;
    }
    this.clearTimer();
    this.#session = null;
    onPressingChange(false);
    getOnLongPressEnd()?.(false);
  }

  handlePointerDown(
    event: LongPressPointerEvent,
    config: {
      readonly enabled: boolean;
      readonly delayMs: number;
      readonly touchOnly: boolean;
      readonly onPressingChange: (pressing: boolean) => void;
      readonly onTriggerHaptic: () => void;
      readonly getOnLongPress: () => (point: LongPressPoint) => void;
      readonly getOnLongPressStart: () => (() => void) | undefined;
      readonly getOnLongPressEnd: () => ((completed: boolean) => void) | undefined;
    },
  ): void {
    // The other buttons of a mouse open a menu, which gets the release instead of the element.
    if (
      !config.enabled ||
      DragOwnershipController.isSecondaryPress(event) ||
      NestedEventGuard.isFromPanel(event)
    ) {
      return;
    }
    if (config.touchOnly && event.pointerType !== "touch") {
      return;
    }

    this.clearTimer();
    this.#session = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
    config.onPressingChange(true);
    config.getOnLongPressStart()?.();

    const point: LongPressPoint = { clientX: event.clientX, clientY: event.clientY };
    this.#timer = setTimeout(() => {
      this.#timer = null;
      this.#session = null;
      config.onPressingChange(false);
      config.onTriggerHaptic();
      config.getOnLongPress()(point);
      config.getOnLongPressEnd()?.(true);
    }, config.delayMs);
  }

  handlePointerMove(
    event: LongPressPointerEvent,
    moveThresholdPx: number,
    onPressingChange: (pressing: boolean) => void,
    getOnLongPressEnd: () => ((completed: boolean) => void) | undefined,
  ): void {
    const session = this.#session;
    if (session === null) {
      return;
    }
    if (session.pointerId !== undefined && event.pointerId !== session.pointerId) {
      return;
    }

    const distance = Math.hypot(event.clientX - session.startX, event.clientY - session.startY);
    if (distance > moveThresholdPx) {
      this.cancel(onPressingChange, getOnLongPressEnd);
    }
  }

  handlePointerEnd(
    event: LongPressPointerEvent,
    onPressingChange: (pressing: boolean) => void,
    getOnLongPressEnd: () => ((completed: boolean) => void) | undefined,
  ): void {
    const session = this.#session;
    if (session === null) {
      return;
    }
    if (session.pointerId !== undefined && event.pointerId !== session.pointerId) {
      return;
    }
    this.cancel(onPressingChange, getOnLongPressEnd);
  }
}
