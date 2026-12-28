import { GesturePhysicsController, isBrowserShortcut } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "./dom_interaction_controller.js";

import type { HapticEvent } from "@voloux/ui/motion";

import type { ResizeKeyboardEvent } from "../types/resize_keyboard_event.js";
import type { ResizePointerEvent } from "../types/resize_pointer_event.js";
import type { ResizeSession } from "../types/resize_session.js";

export class ResizeHandleController {
  static readonly DEFAULT_KEYBOARD_STEP = 16;

  #session: ResizeSession | null = null;

  static clampSize(value: number, minSize: number, maxSize: number): number {
    return Math.min(maxSize, Math.max(minSize, value));
  }

  static formatHudLabel(size: number, formatHud?: (size: number) => string): string {
    if (formatHud !== undefined) {
      return formatHud(size);
    }
    return `${Math.round(size)}px`;
  }

  handlePointerDown(
    event: ResizePointerEvent,
    config: {
      readonly enabled: boolean;
      readonly orientation: "horizontal" | "vertical";
      readonly size: number;
      readonly minSize: number;
      readonly maxSize: number;
      readonly onResizingChange: (resizing: boolean) => void;
      readonly onHaptic: (event: HapticEvent) => void;
    },
  ): void {
    if (!config.enabled || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }

    const startCoord = config.orientation === "horizontal" ? event.clientX : event.clientY;
    this.#session = {
      pointerId: event.pointerId ?? 0,
      startCoord,
      startSize: config.size,
      lastSize: config.size,
      lastSnapTarget: null,
      atBoundary: config.size <= config.minSize || config.size >= config.maxSize,
    };
    DomInteractionController.safeSetPointerCapture(event.currentTarget, event.pointerId ?? 0);
    config.onResizingChange(true);
    config.onHaptic("dragStart");
  }

  handlePointerMove(
    event: ResizePointerEvent,
    config: {
      readonly enabled: boolean;
      readonly orientation: "horizontal" | "vertical";
      readonly deltaSign: number;
      readonly snapToGridPx: number;
      readonly snapPoints?: readonly number[] | undefined;
      readonly minSize: number;
      readonly maxSize: number;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onSizeChange: (nextSize: number) => void;
    },
  ): void {
    const session = this.#session;
    if (!config.enabled || session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    const currentCoord = config.orientation === "horizontal" ? event.clientX : event.clientY;
    const rawNext = session.startSize + (currentCoord - session.startCoord) * config.deltaSign;
    const snapped = GesturePhysicsController.snapToGrid({
      value: rawNext,
      snapToGridPx: config.snapToGridPx > 0 ? config.snapToGridPx : undefined,
      snapPoints: config.snapPoints,
    });

    const clamped = ResizeHandleController.clampSize(snapped.value, config.minSize, config.maxSize);
    const isAtBoundary = clamped <= config.minSize || clamped >= config.maxSize;

    if (isAtBoundary && !session.atBoundary) {
      session.atBoundary = true;
      config.onHaptic("boundary");
    } else if (!isAtBoundary) {
      session.atBoundary = false;
    }

    if (
      snapped.snapped &&
      snapped.snapTarget !== null &&
      snapped.snapTarget !== session.lastSnapTarget &&
      clamped === snapped.snapTarget
    ) {
      session.lastSnapTarget = snapped.snapTarget;
      config.onHaptic("snap");
    } else if (!snapped.snapped) {
      session.lastSnapTarget = null;
    }

    if (clamped !== session.lastSize) {
      session.lastSize = clamped;
      config.onSizeChange(clamped);
    }
  }

  handlePointerEnd(
    event: ResizePointerEvent,
    onResizingChange: (resizing: boolean) => void,
    onResizeEnd?: (finalSize: number) => void,
  ): void {
    const session = this.#session;
    if (session === null || session.pointerId !== (event.pointerId ?? 0)) {
      return;
    }

    const finalSize = session.lastSize;
    this.#session = null;
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, event.pointerId ?? 0);
    onResizingChange(false);
    onResizeEnd?.(finalSize);
  }

  /** Ends a drag whose handle is gone, without a size to report. */
  cancel(onResizingChange: (resizing: boolean) => void): void {
    if (this.#session !== null) {
      this.#session = null;
      onResizingChange(false);
    }
  }

  handleKeyDown(
    event: ResizeKeyboardEvent,
    config: {
      readonly enabled: boolean;
      readonly orientation: "horizontal" | "vertical";
      readonly size: number;
      readonly minSize: number;
      readonly maxSize: number;
      readonly baseStep: number;
      readonly deltaSign: number;
      readonly onHaptic: (event: HapticEvent) => void;
      readonly onSizeChange: (nextSize: number) => void;
      readonly onResizeEnd?: ((finalSize: number) => void) | undefined;
    },
  ): void {
    // Alt makes the steps of the arrow keys smaller.
    const isSmallStep = event.altKey === true && event.key.startsWith("Arrow");
    if (!config.enabled || (isBrowserShortcut(event) && !isSmallStep)) {
      return;
    }

    let stepAmount = config.baseStep;
    if (event.shiftKey === true) {
      stepAmount = config.baseStep * 4;
    } else if (event.altKey === true) {
      stepAmount = Math.max(1, Math.round(config.baseStep / 4));
    }

    let candidate: number | null = null;
    if (config.orientation === "horizontal") {
      if (event.key === "ArrowRight") {
        candidate = config.size + stepAmount * config.deltaSign;
      } else if (event.key === "ArrowLeft") {
        candidate = config.size - stepAmount * config.deltaSign;
      }
    } else if (event.key === "ArrowDown") {
      candidate = config.size + stepAmount * config.deltaSign;
    } else if (event.key === "ArrowUp") {
      candidate = config.size - stepAmount * config.deltaSign;
    }

    if (event.key === "Home") {
      candidate = config.minSize;
    } else if (event.key === "End") {
      candidate = config.maxSize;
    }

    if (candidate === null) {
      return;
    }

    event.preventDefault?.();
    const clamped = ResizeHandleController.clampSize(candidate, config.minSize, config.maxSize);
    const hitBoundary =
      clamped <= config.minSize ||
      clamped >= config.maxSize ||
      candidate < config.minSize ||
      candidate > config.maxSize;

    config.onHaptic(hitBoundary ? "boundary" : "selection");
    config.onSizeChange(clamped);
    config.onResizeEnd?.(clamped);
  }

  handleDoubleClick(config: {
    readonly enabled: boolean;
    readonly doubleClickReset: boolean;
    readonly defaultSize: number;
    readonly minSize: number;
    readonly maxSize: number;
    readonly onHaptic: (event: HapticEvent) => void;
    readonly onSizeChange: (nextSize: number) => void;
    readonly onResizeEnd?: ((finalSize: number) => void) | undefined;
  }): void {
    if (!config.enabled || !config.doubleClickReset) {
      return;
    }

    const resetSize = ResizeHandleController.clampSize(
      config.defaultSize,
      config.minSize,
      config.maxSize,
    );
    config.onHaptic("snap");
    config.onSizeChange(resetSize);
    config.onResizeEnd?.(resetSize);
  }
}
