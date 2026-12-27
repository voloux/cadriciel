import { BaseController } from "@voloux/ui/core";
import { DragOwnershipController } from "@voloux/ui/primitives";

import { DomInteractionController } from "../../../shared/index.js";
import { ContentPressController } from "../../card/index.js";
import { SCRUB_HAPTIC_THROTTLE_MS } from "../constants/scrub_haptic_throttle_ms.js";
import { StatCardModel } from "../models/stat_card_model.js";
import { readSparklineRect } from "../utils/read_sparkline_rect.js";

import type { BoundingRect } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";

import type { ContentPressEvent } from "../../card/index.js";
import type { SparklinePointerEvent } from "../types/sparkline_pointer_event.js";
import type { StatCardModelOptions } from "../types/stat_card_model_options.js";
import type { StatCardState } from "../types/stat_card_state.js";

export class StatCardController extends BaseController<StatCardState, StatCardModel> {
  readonly #contentPress = new ContentPressController();
  #scrubPointerId: number | null = null;
  #lastScrubIndex: number | null = null;
  #lastScrubHapticMs = 0;

  constructor(modelOrOptions?: StatCardModel | StatCardModelOptions) {
    const model =
      modelOrOptions instanceof StatCardModel ? modelOrOptions : new StatCardModel(modelOrOptions);
    super(model);
  }

  /** The sparkline is one Tab stop. Arrow keys, Home, and End move along its points. */
  static resolvePointIndexForKey(key: string, current: number, count: number): number | null {
    switch (key) {
      case "ArrowLeft": {
        return Math.max(0, current - 1);
      }
      case "ArrowRight": {
        return Math.min(count - 1, current + 1);
      }
      case "Home": {
        return 0;
      }
      case "End": {
        return count - 1;
      }
      default: {
        return null;
      }
    }
  }

  /** Takes the button of the card, which gets the focus with a press anywhere on the card. */
  readonly setButton = (node: unknown): void => {
    this.#contentPress.setButton(node);
  };

  handleSparklineMeasure(rect: BoundingRect): void {
    if (rect.width > 0) {
      this.model.setSparklineWidth(rect.width);
    }
  }

  markSparklineDrawn(): void {
    this.model.setSparklineDrawn(true);
  }

  setHoveredPointIndex(index: number | null): void {
    this.model.setHoveredPointIndex(index);
  }

  handleLeaveSparkline(): void {
    if (this.#scrubPointerId !== null) {
      return;
    }
    this.model.setHoveredPointIndex(null);
  }

  handleSparklinePointerDown(
    event: SparklinePointerEvent,
    pointCount: number,
    scrubbingEnabled: boolean,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    if (!scrubbingEnabled || pointCount === 0 || DragOwnershipController.isSecondaryPress(event)) {
      return;
    }
    event.stopPropagation?.();
    const pointerId = event.pointerId ?? 0;
    this.#scrubPointerId = pointerId;
    this.#lastScrubIndex = null;
    this.model.setIsScrubbing(true);
    DomInteractionController.safeSetPointerCapture(event.currentTarget, pointerId);
    this.#updateScrubIndex(event.clientX, event.currentTarget, pointCount, onTactile);
  }

  handleSparklinePointerMove(
    event: SparklinePointerEvent,
    pointCount: number,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    if (this.#scrubPointerId !== (event.pointerId ?? 0)) {
      return;
    }
    this.#updateScrubIndex(event.clientX, event.currentTarget, pointCount, onTactile);
  }

  endSparklineScrub(event: SparklinePointerEvent): void {
    const pointerId = event.pointerId ?? 0;
    if (this.#scrubPointerId !== pointerId) {
      return;
    }
    this.#scrubPointerId = null;
    this.#lastScrubIndex = null;
    this.model.setIsScrubbing(false);
    DomInteractionController.safeReleasePointerCapture(event.currentTarget, pointerId);
  }

  handleCardFocus(shouldShowFocusRing: boolean): void {
    this.model.setCardFocused(shouldShowFocusRing);
  }

  handleCardBlur(): void {
    this.model.setCardFocused(false);
  }

  handleCardPress(onPress?: () => void, onTactile?: (event: HapticEvent) => void): boolean {
    if (onPress === undefined) {
      return false;
    }
    onTactile?.("selection");
    onPress();
    return true;
  }

  handleCardPointerDown(event: ContentPressEvent): void {
    this.#contentPress.begin(event);
  }

  /** A click anywhere on the card counts, except on a control that handles its own press. */
  handleCardClick(
    event: ContentPressEvent,
    onPress?: () => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    return this.#contentPress.accept(event) && this.handleCardPress(onPress, onTactile);
  }

  #updateScrubIndex(
    clientX: number,
    target: unknown,
    pointCount: number,
    onTactile?: (event: HapticEvent) => void,
  ): void {
    if (pointCount === 0) {
      return;
    }
    const rect = readSparklineRect(target);
    if (rect === null) {
      return;
    }
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const nextIndex = Math.min(pointCount - 1, Math.max(0, Math.round(ratio * (pointCount - 1))));
    if (nextIndex !== this.#lastScrubIndex) {
      this.#lastScrubIndex = nextIndex;
      this.model.setHoveredPointIndex(nextIndex);
      const now = Date.now();
      if (now - this.#lastScrubHapticMs >= SCRUB_HAPTIC_THROTTLE_MS) {
        this.#lastScrubHapticMs = now;
        onTactile?.("selection");
      }
    }
  }

  protected override onUnmount(): void {
    this.#scrubPointerId = null;
    this.#lastScrubIndex = null;
  }
}
