import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { usePressRipple } from "../../../../dist/hooks/use-press-ripple/index.js";

import type { PressRippleItem } from "../../../../dist/shared/index.js";

type PressRippleSnapshot = ReturnType<typeof usePressRipple>;

function useRippleProbe(props: {
  readonly enabled: boolean;
  readonly reducedMotion: boolean;
  readonly onCapture: (snapshot: PressRippleSnapshot) => void;
}): null {
  const snapshot = usePressRipple(props.enabled, props.reducedMotion);
  props.onCapture(snapshot);
  return null;
}

await describe("usePressRipple", async () => {
  await it("captures relative/center coords, caps at 3 ripples, and expires after 500ms", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    let snapshot: PressRippleSnapshot | undefined;
    const onCapture = (next: PressRippleSnapshot): void => {
      snapshot = next;
    };

    const rect = { left: 10, top: 20, width: 100, height: 40 };
    const currentTarget = { getBoundingClientRect: () => rect };

    const view = DomTestController.renderWeb(
      createElement(useRippleProbe, { enabled: true, reducedMotion: false, onCapture }),
    );
    try {
      assert.ok(snapshot !== undefined);
      assert.equal(snapshot.ripples.length, 0);

      // Pointer trigger with explicit coordinates
      act(() => {
        snapshot?.triggerRipple({ clientX: 35, clientY: 32, currentTarget });
      });
      assert.equal(snapshot.ripples.length, 1);
      const first: PressRippleItem | undefined = snapshot.ripples[0];
      assert.ok(first !== undefined);
      assert.equal(first.x, 25);
      assert.equal(first.y, 12);
      assert.equal(first.size, 200);

      // Keyboard/programmatic trigger without coordinates defaults to center
      act(() => {
        snapshot?.triggerRipple({ currentTarget });
      });
      assert.equal(snapshot.ripples.length, 2);
      const second: PressRippleItem | undefined = snapshot.ripples[1];
      assert.ok(second !== undefined);
      assert.equal(second.x, 50);
      assert.equal(second.y, 20);

      // Trigger two more to exceed cap of 3
      act(() => {
        snapshot?.triggerRipple({ clientX: 15, clientY: 25, currentTarget });
        snapshot?.triggerRipple({ clientX: 90, clientY: 50, currentTarget });
      });
      assert.equal(snapshot.ripples.length, 3);
      assert.equal(snapshot.ripples[0]?.id, second.id);

      // All ripples expire after 500ms
      act(() => {
        t.mock.timers.tick(500);
      });
      assert.equal(snapshot.ripples.length, 0);

      // Disabled or reducedMotion suppresses ripples
      view.rerender(
        createElement(useRippleProbe, { enabled: false, reducedMotion: false, onCapture }),
      );
      act(() => {
        snapshot?.triggerRipple({ clientX: 35, clientY: 32, currentTarget });
      });
      assert.equal(snapshot.ripples.length, 0);

      view.rerender(
        createElement(useRippleProbe, { enabled: true, reducedMotion: true, onCapture }),
      );
      act(() => {
        snapshot?.triggerRipple({ clientX: 35, clientY: 32, currentTarget });
      });
      assert.equal(snapshot.ripples.length, 0);
    } finally {
      view.unmount();
    }
  });
});
