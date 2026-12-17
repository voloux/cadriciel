import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useMagneticHover } from "../../../../dist/hooks/use-magnetic-hover/index.js";

type MagneticHoverSnapshot = ReturnType<typeof useMagneticHover>;

function useMagneticProbe(props: {
  readonly magnetism: number;
  readonly disabled: boolean;
  readonly reducedMotion: boolean;
  readonly onCapture: (snapshot: MagneticHoverSnapshot) => void;
}): null {
  const snapshot = useMagneticHover(props.magnetism, props.disabled, props.reducedMotion);
  props.onCapture(snapshot);
  return null;
}

await describe("useMagneticHover", async () => {
  await it("computes clamped damped offset and resets on leave or when inactive", () => {
    let snapshot: MagneticHoverSnapshot | undefined;
    const onCapture = (next: MagneticHoverSnapshot): void => {
      snapshot = next;
    };

    const rect = { left: 100, top: 200, width: 100, height: 50 };
    const currentTarget = { getBoundingClientRect: () => rect };

    const view = DomTestController.renderWeb(
      createElement(useMagneticProbe, {
        magnetism: 0.8,
        disabled: false,
        reducedMotion: false,
        onCapture,
      }),
    );
    try {
      assert.ok(snapshot !== undefined);
      assert.equal(snapshot.offsetX, 0);
      assert.equal(snapshot.offsetY, 0);

      // Halfway to right edge (center is 150,225; right edge is 200) -> normalizedX = 0.5 -> 0.5 * 4 = 2
      act(() => {
        snapshot?.onPointerMove({ clientX: 175, clientY: 225, currentTarget });
      });
      assert.equal(snapshot.offsetX, 2);
      assert.equal(snapshot.offsetY, 0);

      // Far beyond bounds clamps to ±(magnetism * 5) = ±4
      act(() => {
        snapshot?.onPointerMove({ clientX: 500, clientY: -100, currentTarget });
      });
      assert.equal(snapshot.offsetX, 4);
      assert.equal(snapshot.offsetY, -4);

      // Leave resets to (0, 0)
      act(() => {
        snapshot?.onPointerLeave();
      });
      assert.equal(snapshot.offsetX, 0);
      assert.equal(snapshot.offsetY, 0);

      // Disabled ignores pointer moves
      view.rerender(
        createElement(useMagneticProbe, {
          magnetism: 0.8,
          disabled: true,
          reducedMotion: false,
          onCapture,
        }),
      );
      act(() => {
        snapshot?.onPointerMove({ clientX: 200, clientY: 250, currentTarget });
      });
      assert.equal(snapshot.offsetX, 0);
      assert.equal(snapshot.offsetY, 0);

      // Reduced motion ignores pointer moves
      view.rerender(
        createElement(useMagneticProbe, {
          magnetism: 0.8,
          disabled: false,
          reducedMotion: true,
          onCapture,
        }),
      );
      act(() => {
        snapshot?.onPointerMove({ clientX: 200, clientY: 250, currentTarget });
      });
      assert.equal(snapshot.offsetX, 0);
      assert.equal(snapshot.offsetY, 0);
    } finally {
      view.unmount();
    }
  });
});
