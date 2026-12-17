import type { DoubleTapEvent } from "../types/double_tap_event.js";
import type { DoubleTapPoint } from "../types/double_tap_point.js";
import type { DoubleTapZone } from "../types/double_tap_zone.js";

export class DoubleTapController {
  #lastTapTimeMs: number | null = null;
  #singleTapTimer: ReturnType<typeof setTimeout> | null = null;

  static resolveTapZone(event: DoubleTapEvent): DoubleTapZone {
    const rect = event.currentTarget?.getBoundingClientRect?.();
    if (rect === undefined || rect.width <= 0) {
      return "center";
    }

    const ratio = (event.clientX - rect.left) / rect.width;
    if (ratio < 1 / 3) {
      return "left";
    }
    if (ratio > 2 / 3) {
      return "right";
    }
    return "center";
  }

  clearSingleTapTimer(): void {
    if (this.#singleTapTimer !== null) {
      clearTimeout(this.#singleTapTimer);
      this.#singleTapTimer = null;
    }
  }

  dispose(): void {
    this.clearSingleTapTimer();
    this.#lastTapTimeMs = null;
  }

  handleTap(
    event: DoubleTapEvent,
    config: {
      readonly enabled: boolean;
      readonly windowMs: number;
      readonly onDoubleTap: (zone: DoubleTapZone, point: DoubleTapPoint) => void;
      readonly getOnSingleTap: () => ((point: DoubleTapPoint) => void) | undefined;
    },
  ): void {
    if (!config.enabled) {
      return;
    }

    const nowMs = Date.now();
    const point: DoubleTapPoint = { clientX: event.clientX, clientY: event.clientY };

    if (this.#lastTapTimeMs !== null && nowMs - this.#lastTapTimeMs <= config.windowMs) {
      this.clearSingleTapTimer();
      this.#lastTapTimeMs = null;
      config.onDoubleTap(DoubleTapController.resolveTapZone(event), point);
      return;
    }

    this.#lastTapTimeMs = nowMs;
    this.clearSingleTapTimer();

    if (config.getOnSingleTap() !== undefined) {
      this.#singleTapTimer = setTimeout(() => {
        this.#singleTapTimer = null;
        this.#lastTapTimeMs = null;
        config.getOnSingleTap()?.(point);
      }, config.windowMs);
    }
  }
}
