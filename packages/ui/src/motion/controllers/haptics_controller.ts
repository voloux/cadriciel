import type { HapticEvent } from "../types/haptic_event.js";
import type { HapticsOptions } from "../types/haptics_options.js";

export class HapticsController {
  static readonly BASE_PATTERNS: Record<HapticEvent, readonly number[]> = {
    selection: [8],
    impactLight: [14],
    impactMedium: [24],
    impactHeavy: [36],
    dragStart: [16, 18, 12],
    dragMove: [6],
    snap: [10, 14, 10],
    boundary: [22, 24, 22],
    success: [12, 36, 18],
    warningError: [28, 32, 28, 32, 36],
  };

  static readonly INTENSITY_MULTIPLIERS: Record<"subtle" | "standard" | "crisp", number> = {
    subtle: 0.6,
    standard: 1,
    crisp: 1.35,
  };

  static readonly DEFAULT_MIN_INTERVAL_MS = 32;

  #intensity: "none" | "subtle" | "standard" | "crisp";
  #minIntervalMs: number;
  #lastContinuousAt = Number.NEGATIVE_INFINITY;
  #canTrigger: (() => boolean) | undefined;
  #onTrigger: ((event: HapticEvent, scaledPattern: readonly number[]) => void) | undefined;
  #onCancel: (() => void) | undefined;

  constructor(
    options: HapticsOptions | "none" | "subtle" | "standard" | "crisp" = "standard",
    handlers?: {
      readonly canTrigger?: (() => boolean) | undefined;
      readonly onTrigger?:
        | ((event: HapticEvent, scaledPattern: readonly number[]) => void)
        | undefined;
      readonly onCancel?: (() => void) | undefined;
    },
  ) {
    this.#intensity = typeof options === "string" ? options : (options.intensity ?? "standard");
    this.#minIntervalMs = Math.max(
      0,
      typeof options === "string"
        ? HapticsController.DEFAULT_MIN_INTERVAL_MS
        : (options.minIntervalMs ?? HapticsController.DEFAULT_MIN_INTERVAL_MS),
    );
    this.#canTrigger = handlers?.canTrigger;
    this.#onTrigger = handlers?.onTrigger;
    this.#onCancel = handlers?.onCancel;
  }

  static isContinuousEvent(event: HapticEvent): boolean {
    return event === "selection" || event === "dragMove";
  }

  static scalePattern(
    pattern: readonly number[],
    intensity: "subtle" | "standard" | "crisp",
  ): number[] {
    const multiplier = HapticsController.INTENSITY_MULTIPLIERS[intensity];
    const scaled: number[] = [];

    for (const duration of pattern) {
      scaled.push(Math.max(1, Math.round(duration * multiplier)));
    }

    return scaled;
  }

  static canVibrate(): boolean {
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
      return false;
    }

    if ("userActivation" in navigator) {
      const activation: unknown = Reflect.get(navigator, "userActivation");
      if (
        typeof activation === "object" &&
        activation !== null &&
        "hasBeenActive" in activation &&
        activation.hasBeenActive === false
      ) {
        return false;
      }
    }

    return true;
  }

  static vibrateWeb(pattern: readonly number[]): void {
    if (!HapticsController.canVibrate()) {
      return;
    }

    navigator.vibrate([...pattern]);
  }

  static cancelWebVibration(): void {
    if (!HapticsController.canVibrate()) {
      return;
    }

    navigator.vibrate(0);
  }

  sync(
    options: HapticsOptions | "none" | "subtle" | "standard" | "crisp" = "standard",
    handlers?: {
      readonly canTrigger?: (() => boolean) | undefined;
      readonly onTrigger?:
        | ((event: HapticEvent, scaledPattern: readonly number[]) => void)
        | undefined;
      readonly onCancel?: (() => void) | undefined;
    },
  ): void {
    this.#intensity = typeof options === "string" ? options : (options.intensity ?? "standard");
    this.#minIntervalMs = Math.max(
      0,
      typeof options === "string"
        ? HapticsController.DEFAULT_MIN_INTERVAL_MS
        : (options.minIntervalMs ?? HapticsController.DEFAULT_MIN_INTERVAL_MS),
    );
    if (handlers !== undefined) {
      this.#canTrigger = handlers.canTrigger;
      this.#onTrigger = handlers.onTrigger;
      this.#onCancel = handlers.onCancel;
    }
  }

  readonly trigger = (event: HapticEvent): void => {
    if (this.#intensity === "none") {
      return;
    }

    if (this.#canTrigger !== undefined && !this.#canTrigger()) {
      return;
    }

    if (HapticsController.isContinuousEvent(event)) {
      const now = Date.now();
      if (this.#minIntervalMs > 0 && now - this.#lastContinuousAt < this.#minIntervalMs) {
        return;
      }
      this.#lastContinuousAt = now;
    }

    const scaled = HapticsController.scalePattern(
      HapticsController.BASE_PATTERNS[event],
      this.#intensity,
    );
    this.#onTrigger?.(event, scaled);
  };

  readonly cancel = (): void => {
    this.#onCancel?.();
  };
}
