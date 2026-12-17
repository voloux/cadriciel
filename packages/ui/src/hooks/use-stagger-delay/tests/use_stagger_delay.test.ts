import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useStaggerDelay } from "../../../../dist/hooks/use-stagger-delay/index.js";

function useStaggerProbe(props: {
  readonly index: number;
  readonly options?:
    | {
        readonly stepMs?: number | undefined;
        readonly maxMs?: number | undefined;
        readonly durationScale?: number | undefined;
        readonly reducedMotion?: boolean | undefined;
      }
    | undefined;
  readonly onCapture: (delay: string | undefined) => void;
}): null {
  const delay = useStaggerDelay(props.index, props.options);
  props.onCapture(delay);
  return null;
}

await describe("useStaggerDelay", async () => {
  await it("computes scaled clamped delay and returns undefined when reduced or zero", () => {
    let captured: string | undefined;
    const onCapture = (delay: string | undefined): void => {
      captured = delay;
    };

    const view = DomTestController.renderWeb(
      createElement(useStaggerProbe, { index: 0, onCapture }),
    );
    try {
      assert.equal(captured, undefined);

      view.rerender(createElement(useStaggerProbe, { index: 2, onCapture }));
      assert.equal(captured, "80ms");

      view.rerender(
        createElement(useStaggerProbe, {
          index: 10,
          options: { stepMs: 50, maxMs: 200, durationScale: 1.5 },
          onCapture,
        }),
      );
      assert.equal(captured, "300ms");

      view.rerender(
        createElement(useStaggerProbe, {
          index: -3,
          options: { stepMs: 50, maxMs: 200 },
          onCapture,
        }),
      );
      assert.equal(captured, undefined);

      view.rerender(
        createElement(useStaggerProbe, {
          index: 3,
          options: { stepMs: 40, reducedMotion: true },
          onCapture,
        }),
      );
      assert.equal(captured, undefined);

      view.rerender(
        createElement(useStaggerProbe, {
          index: 3,
          options: { stepMs: 40, durationScale: 0 },
          onCapture,
        }),
      );
      assert.equal(captured, undefined);
    } finally {
      view.unmount();
    }
  });
});
