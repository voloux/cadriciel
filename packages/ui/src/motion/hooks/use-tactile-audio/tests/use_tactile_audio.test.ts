import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { AudioContextController } from "../../../../../dist/motion/controllers/audio_context_controller.web.js";
import { useTactileAudio as useElectronTactileAudio } from "../../../../../dist/motion/hooks/use-tactile-audio/index.electron.js";
import { useTactileAudio as useNativeTactileAudio } from "../../../../../dist/motion/hooks/use-tactile-audio/index.native.js";
import { useTactileAudio } from "../../../../../dist/motion/hooks/use-tactile-audio/index.web.js";

import type { TactileAudioController } from "../../../../../dist/motion/index.web.js";

await describe("useTactileAudio", async () => {
  await it("synthesizes gated tactile audio only for active profile and handles absence safely", () => {
    let disabledAudio: TactileAudioController | undefined;
    let scalarDisabledAudio: TactileAudioController | undefined;
    let activeAudio: TactileAudioController | undefined;

    function useAudioHarness(): null {
      disabledAudio = useTactileAudio({ profile: "none" });
      scalarDisabledAudio = useTactileAudio("none");
      activeAudio = useTactileAudio({ profile: "tactile", minIntervalMs: 32 });
      return null;
    }

    let oscillatorStarts = 0;
    const originalAudioContext = globalThis.AudioContext;
    const originalNow = Date.now;
    let fakeNow = 2000;

    class MockAudioContext {
      readonly currentTime = 0;
      readonly state = "running";
      readonly destination = {};

      createOscillator(): {
        type: string;
        frequency: { setValueAtTime: () => void };
        connect: () => void;
        start: () => void;
        stop: () => void;
      } {
        return {
          type: "sine",
          frequency: { setValueAtTime: (): void => undefined },
          connect: (): void => undefined,
          start: (): void => {
            oscillatorStarts += 1;
          },
          stop: (): void => undefined,
        };
      }

      createBiquadFilter(): {
        type: string;
        frequency: { setValueAtTime: () => void };
        Q: { setValueAtTime: () => void };
        connect: () => void;
      } {
        return {
          type: "lowpass",
          frequency: { setValueAtTime: (): void => undefined },
          Q: { setValueAtTime: (): void => undefined },
          connect: (): void => undefined,
        };
      }

      createGain(): {
        gain: { setValueAtTime: () => void; exponentialRampToValueAtTime: () => void };
        connect: () => void;
      } {
        return {
          gain: {
            setValueAtTime: (): void => undefined,
            exponentialRampToValueAtTime: (): void => undefined,
          },
          connect: (): void => undefined,
        };
      }

      async resume(): Promise<void> {
        await Promise.resolve();
      }

      async close(): Promise<void> {
        await Promise.resolve();
      }
    }

    const tree = DomTestController.renderWeb(createElement(useAudioHarness));
    try {
      Date.now = (): number => fakeNow;
      Object.defineProperty(globalThis, "AudioContext", {
        configurable: true,
        value: MockAudioContext,
      });

      assert.ok(disabledAudio !== undefined);
      assert.ok(scalarDisabledAudio !== undefined);
      assert.ok(activeAudio !== undefined);

      disabledAudio.play("snap");
      scalarDisabledAudio.play("snap");
      assert.equal(oscillatorStarts, 0);

      activeAudio.play("selection");
      assert.equal(oscillatorStarts, 1);

      // Throttled within minIntervalMs
      fakeNow += 10;
      activeAudio.play("dragMove");
      assert.equal(oscillatorStarts, 1);

      // Discrete event plays immediately
      activeAudio.play("snap");
      assert.equal(oscillatorStarts, 2);

      // After interval elapses, continuous plays again
      fakeNow += 40;
      activeAudio.play("selection");
      assert.equal(oscillatorStarts, 3);
    } finally {
      Date.now = originalNow;
      Object.defineProperty(globalThis, "AudioContext", {
        configurable: true,
        value: originalAudioContext,
      });
      tree.unmount();
    }
  });

  await it("plays every tactile-audio hook instance through one shared AudioContext that survives unmount", () => {
    let constructed = 0;
    let closed = 0;
    let oscillatorStarts = 0;
    const originalAudioContext = globalThis.AudioContext;

    class CountingAudioContext {
      readonly currentTime = 0;
      readonly state = "running";
      readonly destination = {};

      constructor() {
        constructed += 1;
      }

      createOscillator(): {
        type: string;
        frequency: { setValueAtTime: () => void };
        connect: () => void;
        start: () => void;
        stop: () => void;
      } {
        return {
          type: "sine",
          frequency: { setValueAtTime: (): void => undefined },
          connect: (): void => undefined,
          start: (): void => {
            oscillatorStarts += 1;
          },
          stop: (): void => undefined,
        };
      }

      createBiquadFilter(): {
        type: string;
        frequency: { setValueAtTime: () => void };
        Q: { setValueAtTime: () => void };
        connect: () => void;
      } {
        return {
          type: "lowpass",
          frequency: { setValueAtTime: (): void => undefined },
          Q: { setValueAtTime: (): void => undefined },
          connect: (): void => undefined,
        };
      }

      createGain(): {
        gain: { setValueAtTime: () => void; exponentialRampToValueAtTime: () => void };
        connect: () => void;
      } {
        return {
          gain: {
            setValueAtTime: (): void => undefined,
            exponentialRampToValueAtTime: (): void => undefined,
          },
          connect: (): void => undefined,
        };
      }

      async resume(): Promise<void> {
        await Promise.resolve();
      }

      async close(): Promise<void> {
        closed += 1;
        await Promise.resolve();
      }
    }

    const controlCount = 8;
    const controllers: TactileAudioController[] = [];

    function useAudioControlHarness(props: { readonly index: number }): null {
      controllers[props.index] = useTactileAudio("tactile");
      return null;
    }

    Object.defineProperty(globalThis, "AudioContext", {
      configurable: true,
      value: CountingAudioContext,
    });

    try {
      // More controls than Chrome's live-context cap (about six)
      const tree = DomTestController.renderWeb(
        createElement(
          "div",
          null,
          Array.from({ length: controlCount }, (_unused, index) =>
            createElement(useAudioControlHarness, { key: index, index }),
          ),
        ),
      );
      assert.equal(controllers.length, controlCount);

      for (const controller of controllers) {
        controller.play("snap");
      }
      assert.equal(oscillatorStarts, controlCount);
      assert.equal(constructed, 1);

      const shared = AudioContextController.getSharedAudioContext();
      assert.ok(shared instanceof CountingAudioContext);
      assert.equal(AudioContextController.getSharedAudioContext(), shared);
      assert.equal(constructed, 1);

      // Unmounting the controls must not close the context other callers still play through
      tree.unmount();
      assert.equal(closed, 0);

      const remounted = DomTestController.renderWeb(
        createElement(useAudioControlHarness, { index: 0 }),
      );
      controllers[0]?.play("snap");
      assert.equal(oscillatorStarts, controlCount + 1);
      assert.equal(constructed, 1);
      remounted.unmount();
      assert.equal(closed, 0);
    } finally {
      Object.defineProperty(globalThis, "AudioContext", {
        configurable: true,
        value: originalAudioContext,
      });
    }

    // Without Web Audio there is no shared context, and asking for one does not throw
    if (typeof globalThis.AudioContext !== "function") {
      assert.equal(AudioContextController.getSharedAudioContext(), null);
    }
  });

  await it("acts as a safe no-op on native and returns a controller on electron", () => {
    let nativeAudio: TactileAudioController | undefined;
    let electronAudio: TactileAudioController | undefined;

    function usePlatformHarness(): null {
      nativeAudio = useNativeTactileAudio("tactile");
      electronAudio = useElectronTactileAudio("none");
      return null;
    }

    const tree = DomTestController.renderWeb(createElement(usePlatformHarness));
    try {
      assert.ok(nativeAudio !== undefined);
      assert.ok(electronAudio !== undefined);
      nativeAudio.play("snap");
      electronAudio.play("snap");
    } finally {
      tree.unmount();
    }
  });
});
