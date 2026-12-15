import { useCallback, useEffect, useMemo, useRef } from "react";

import type { HapticEvent } from "../types/haptic-event.js";
import type { TactileAudioController } from "../types/tactile-audio-controller.js";
import type { TactileAudioOptions } from "../types/tactile-audio-options.js";

interface AudioToneSpec {
  readonly frequencyHz: number;
  readonly durationSec: number;
  readonly gain: number;
}

const EVENT_TONES: Record<HapticEvent, AudioToneSpec> = {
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

function hasUserActivation(): boolean {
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

function isContinuousEvent(event: HapticEvent): boolean {
  return event === "selection" || event === "dragMove";
}

async function settleAudioPromise(promise: Promise<void>): Promise<void> {
  try {
    await promise;
  } catch {
    // Swallow Web Audio autoplay or teardown errors.
  }
}

export function useTactileAudio(options: TactileAudioOptions = {}): TactileAudioController {
  const enabled = options.enabled ?? false;
  const profile = options.profile ?? "none";
  const minIntervalMs = Math.max(0, options.minIntervalMs ?? 32);
  const contextRef = useRef<AudioContext | null>(null);
  const lastContinuousAtRef = useRef<number>(Number.NEGATIVE_INFINITY);

  useEffect(
    () => () => {
      const ctx = contextRef.current;
      contextRef.current = null;
      if (ctx !== null) {
        try {
          void settleAudioPromise(ctx.close());
        } catch {
          // Ignore synchronous teardown errors.
        }
      }
    },
    [],
  );

  const play = useCallback(
    (event: HapticEvent = "selection"): void => {
      if (!enabled || profile === "none") {
        return;
      }

      if (!hasUserActivation()) {
        return;
      }

      if (typeof globalThis.AudioContext !== "function") {
        return;
      }

      if (isContinuousEvent(event)) {
        const nowMs = Date.now();
        if (minIntervalMs > 0 && nowMs - lastContinuousAtRef.current < minIntervalMs) {
          return;
        }
        lastContinuousAtRef.current = nowMs;
      }

      try {
        let ctx = contextRef.current;
        if (ctx === null) {
          ctx = new globalThis.AudioContext();
          contextRef.current = ctx;
        }

        if (ctx.state === "suspended") {
          void settleAudioPromise(ctx.resume());
        }

        const spec = EVENT_TONES[event];
        const profileScale = profile === "tactile" ? 1.5 : 1;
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
    },
    [enabled, minIntervalMs, profile],
  );

  return useMemo(() => ({ play }), [play]);
}
