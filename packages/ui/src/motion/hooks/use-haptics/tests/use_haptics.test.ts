import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useHaptics as useElectronHaptics } from "../../../../../dist/motion/hooks/use-haptics/index.electron.js";
import { useHaptics } from "../../../../../dist/motion/hooks/use-haptics/index.web.js";

import type { HapticEvent, HapticsController } from "../../../../../dist/motion/index.web.js";

await describe("useHaptics", async () => {
  await it("gates web haptics by intensity none and scales patterns by intensity", () => {
    const calls: Array<number | number[]> = [];
    let controller: HapticsController | undefined;
    let scalarDisabledController: HapticsController | undefined;

    function useHapticsHarness(props: {
      readonly intensity: "none" | "subtle" | "standard" | "crisp";
    }): null {
      controller = useHaptics({ intensity: props.intensity, minIntervalMs: 0 });
      scalarDisabledController = useHaptics("none");
      return null;
    }

    const tree = DomTestController.renderWeb(
      createElement(useHapticsHarness, { intensity: "none" }),
    );
    try {
      Object.defineProperty(globalThis.navigator, "vibrate", {
        configurable: true,
        writable: true,
        value: (pattern: number | number[]): boolean => {
          calls.push(pattern);
          return true;
        },
      });

      assert.ok(controller !== undefined);
      assert.ok(scalarDisabledController !== undefined);
      controller.trigger("selection");
      scalarDisabledController.trigger("impactLight");
      assert.equal(calls.length, 0);

      tree.rerender(createElement(useHapticsHarness, { intensity: "subtle" }));
      const allEvents: readonly HapticEvent[] = [
        "selection",
        "impactLight",
        "impactMedium",
        "success",
        "warningError",
      ];
      for (const event of allEvents) {
        controller.trigger(event);
      }
      assert.equal(calls.length, 5);
      assert.deepEqual(calls[0], [5]);

      tree.rerender(createElement(useHapticsHarness, { intensity: "crisp" }));
      controller.trigger("selection");
      assert.deepEqual(calls[5], [11]);

      controller.cancel();
      assert.equal(calls[6], 0);
    } finally {
      tree.unmount();
    }
  });

  await it("supports expanded haptic events and throttles continuous selection and dragMove events", () => {
    const calls: Array<number | readonly number[]> = [];
    const originalVibrate = navigator.vibrate;
    const originalNow = Date.now;
    let fakeNow = 1000;
    let haptics: HapticsController | undefined;

    function useHapticsHarness(): null {
      haptics = useHaptics({ intensity: "standard", minIntervalMs: 40 });
      return null;
    }

    const tree = DomTestController.renderWeb(createElement(useHapticsHarness));
    try {
      Date.now = (): number => fakeNow;
      Object.defineProperty(navigator, "vibrate", {
        configurable: true,
        value: (pattern: number | readonly number[]): boolean => {
          calls.push(pattern);
          return true;
        },
      });

      assert.ok(haptics !== undefined);
      haptics.trigger("impactHeavy");
      haptics.trigger("dragStart");
      haptics.trigger("snap");
      haptics.trigger("boundary");
      assert.equal(calls.length, 4);

      // Continuous events are throttled within minIntervalMs
      haptics.trigger("dragMove");
      fakeNow += 10;
      haptics.trigger("dragMove");
      haptics.trigger("selection");
      assert.equal(calls.length, 5);

      // Discrete events bypass the continuous throttle
      haptics.trigger("snap");
      assert.equal(calls.length, 6);

      // Once minIntervalMs elapses, continuous events fire again
      fakeNow += 40;
      haptics.trigger("selection");
      assert.equal(calls.length, 7);
    } finally {
      Date.now = originalNow;
      Object.defineProperty(navigator, "vibrate", { configurable: true, value: originalVibrate });
      tree.unmount();
    }
  });

  await it("falls back to web vibration on electron when no native haptic adapter handles the event", () => {
    const calls: Array<number | readonly number[]> = [];
    let electronController: HapticsController | undefined;

    function useElectronHapticsHarness(): null {
      electronController = useElectronHaptics({ intensity: "standard", minIntervalMs: 0 });
      return null;
    }

    const tree = DomTestController.renderWeb(createElement(useElectronHapticsHarness));
    const originalVibrate = navigator.vibrate;
    try {
      Object.defineProperty(navigator, "vibrate", {
        configurable: true,
        value: (pattern: number | readonly number[]): boolean => {
          calls.push(pattern);
          return true;
        },
      });

      assert.ok(electronController !== undefined);
      electronController.trigger("snap");
      electronController.cancel();
      assert.deepEqual(calls, [[10, 14, 10], 0]);
    } finally {
      Object.defineProperty(navigator, "vibrate", { configurable: true, value: originalVibrate });
      tree.unmount();
    }
  });
});
