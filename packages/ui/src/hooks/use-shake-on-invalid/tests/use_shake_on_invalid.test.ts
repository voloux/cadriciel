import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useShakeOnInvalid } from "../../../../dist/hooks/use-shake-on-invalid/index.js";

function useShakeProbe(props: {
  readonly invalid: boolean;
  readonly reducedMotion: boolean;
  readonly onCapture: (animation: string | undefined) => void;
}): null {
  const animation = useShakeOnInvalid(props.invalid, props.reducedMotion);
  props.onCapture(animation);
  return null;
}

await describe("useShakeOnInvalid", async () => {
  await it("triggers shake only on false-to-true transition and clears after timeout", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    let captured: string | undefined;
    const onCapture = (animation: string | undefined): void => {
      captured = animation;
    };

    const view = DomTestController.renderWeb(
      createElement(useShakeProbe, { invalid: false, reducedMotion: false, onCapture }),
    );
    try {
      assert.equal(captured, undefined);

      view.rerender(
        createElement(useShakeProbe, { invalid: true, reducedMotion: false, onCapture }),
      );
      assert.equal(captured, "vx-shake 320ms var(--vx-motion-ease-standard, ease-in-out)");

      act(() => {
        t.mock.timers.tick(350);
      });
      assert.equal(captured, undefined);

      // Reset to false, then transition to true with reducedMotion enabled
      view.rerender(
        createElement(useShakeProbe, { invalid: false, reducedMotion: true, onCapture }),
      );
      view.rerender(
        createElement(useShakeProbe, { invalid: true, reducedMotion: true, onCapture }),
      );
      assert.equal(captured, undefined);
    } finally {
      view.unmount();
    }

    // Mounting with invalid already true should not trigger a shake
    let initialInvalidCaptured: string | undefined = "sentinel";
    const initialView = DomTestController.renderWeb(
      createElement(useShakeProbe, {
        invalid: true,
        reducedMotion: false,
        onCapture: (animation) => {
          initialInvalidCaptured = animation;
        },
      }),
    );
    try {
      assert.equal(initialInvalidCaptured, undefined);
    } finally {
      initialView.unmount();
    }
  });
});
