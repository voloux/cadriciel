import type { HapticEvent } from "../types/haptic_event.js";
import type { TactileAudioOptions } from "../types/tactile_audio_options.js";

export class TactileAudioController {
  static readonly DEFAULT_MIN_INTERVAL_MS = 32;

  static readonly EVENT_TONES: Record<
    HapticEvent,
    { readonly frequencyHz: number; readonly durationSec: number; readonly gain: number }
  > = {
    selection: { frequencyHz: 1400, durationSec: 0.012, gain: 0.018 },
    impactLight: { frequencyHz: 920, durationSec: 0.016, gain: 0.022 },
    impactMedium: { frequencyHz: 720, durationSec: 0.02, gain: 0.028 },
    impactHeavy: { frequencyHz: 520, durationSec: 0.026, gain: 0.034 },
    dragStart: { frequencyHz: 840, durationSec: 0.018, gain: 0.024 },
    dragMove: { frequencyHz: 1520, durationSec: 0.01, gain: 0.014 },
    snap: { frequencyHz: 1240, durationSec: 0.015, gain: 0.026 },
    boundary: { frequencyHz: 460, durationSec: 0.024, gain: 0.03 },
    success: { frequencyHz: 1680, durationSec: 0.022, gain: 0.026 },
    warningError: { frequencyHz: 380, durationSec: 0.03, gain: 0.032 },
  };

  #profile: "none" | "subtle" | "tactile";
  #minIntervalMs: number;
  #lastContinuousAt = Number.NEGATIVE_INFINITY;
  #getAudioContext: (() => AudioContext | null) | undefined;

  constructor(
    options: TactileAudioOptions | "none" | "subtle" | "tactile" = "none",
    getAudioContext?: () => AudioContext | null,
  ) {
    this.#profile = typeof options === "string" ? options : (options.profile ?? "none");
    this.#minIntervalMs = Math.max(
      0,
      typeof options === "string"
        ? TactileAudioController.DEFAULT_MIN_INTERVAL_MS
        : (options.minIntervalMs ?? TactileAudioController.DEFAULT_MIN_INTERVAL_MS),
    );
    this.#getAudioContext = getAudioContext;
  }

  static hasUserActivation(): boolean {
    if (typeof navigator === "undefined") {
      return true;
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

  static isContinuousEvent(event: HapticEvent): boolean {
    return event === "selection" || event === "dragMove";
  }

  static async #settleAudioPromise(promise: Promise<void>): Promise<void> {
    try {
      await promise;
    } catch {
      // Swallow Web Audio autoplay or teardown errors.
    }
  }

  sync(
    options: TactileAudioOptions | "none" | "subtle" | "tactile" = "none",
    getAudioContext?: () => AudioContext | null,
  ): void {
    this.#profile = typeof options === "string" ? options : (options.profile ?? "none");
    this.#minIntervalMs = Math.max(
      0,
      typeof options === "string"
        ? TactileAudioController.DEFAULT_MIN_INTERVAL_MS
        : (options.minIntervalMs ?? TactileAudioController.DEFAULT_MIN_INTERVAL_MS),
    );
    this.#getAudioContext = getAudioContext;
  }

  readonly play = (event: HapticEvent = "selection"): void => {
    if (this.#profile === "none" || this.#getAudioContext === undefined) {
      return;
    }

    if (!TactileAudioController.hasUserActivation()) {
      return;
    }

    if (typeof globalThis.AudioContext !== "function") {
      return;
    }

    if (TactileAudioController.isContinuousEvent(event)) {
      const nowMs = Date.now();
      if (this.#minIntervalMs > 0 && nowMs - this.#lastContinuousAt < this.#minIntervalMs) {
        return;
      }
      this.#lastContinuousAt = nowMs;
    }

    try {
      // One context for the whole page: browsers cap live AudioContexts, so a context per
      // hook instance silently loses audio on control-dense screens. Never closed here.
      const ctx = this.#getAudioContext();
      if (ctx === null) {
        return;
      }

      if (ctx.state === "suspended") {
        void TactileAudioController.#settleAudioPromise(ctx.resume());
      }

      const spec = TactileAudioController.EVENT_TONES[event];
      const profileScale = this.#profile === "tactile" ? 1.5 : 1;
      const peakGain = spec.gain * profileScale;
      const startTime = ctx.currentTime;

      const oscillator = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gainNode = ctx.createGain();

      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(spec.frequencyHz, startTime);

      filter.type = "bandpass";
      filter.frequency.setValueAtTime(spec.frequencyHz, startTime);
      filter.Q.setValueAtTime(2.5, startTime);

      gainNode.gain.setValueAtTime(0.0001, startTime);
      gainNode.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.003);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + spec.durationSec);

      oscillator.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(ctx.destination);

      oscillator.start(startTime);
      oscillator.stop(startTime + spec.durationSec + 0.005);
    } catch {
      // Swallow Web Audio autoplay or context-limit errors to keep interactions resilient.
    }
  };
}
