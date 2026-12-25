import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useOverflowMeasure } from "../../../../dist/hooks/use-overflow-measure/index.js";

import type { BoundingRect } from "../../../../dist/core/index.js";
import type {
  OverflowMeasureOptions,
  OverflowMeasureResult,
} from "../../../../dist/shared/index.js";

interface OverflowProbeProps {
  readonly options: OverflowMeasureOptions;
  readonly onRender: (result: OverflowMeasureResult) => void;
}

const FOUR_ITEMS: OverflowMeasureOptions = {
  itemKeys: ["a", "b", "c", "d"],
  gap: 10,
  overflowButtonWidth: 40,
};

function useOverflowProbe(props: OverflowProbeProps): null {
  props.onRender(useOverflowMeasure(props.options));
  return null;
}

function rectOf(width: number): BoundingRect {
  return { x: 0, y: 0, width, height: 40 };
}

/** Runs the hook, and gives access to its latest result. */
function renderOverflow(options: OverflowMeasureOptions): {
  readonly latest: () => OverflowMeasureResult;
  readonly rerender: (next: OverflowMeasureOptions) => void;
  readonly unmount: () => void;
} {
  const results: OverflowMeasureResult[] = [];
  const onRender = (result: OverflowMeasureResult): void => {
    results.push(result);
  };
  const view = DomTestController.renderWeb(createElement(useOverflowProbe, { options, onRender }));
  return {
    latest: () => {
      const result = results.at(-1);
      assert.ok(result !== undefined);
      return result;
    },
    rerender: (next) => {
      view.rerender(createElement(useOverflowProbe, { options: next, onRender }));
    },
    unmount: () => {
      view.unmount();
    },
  };
}

await describe("useOverflowMeasure", async () => {
  await it("shows every item until all of them have been measured", () => {
    const hook = renderOverflow(FOUR_ITEMS);
    try {
      assert.equal(hook.latest().visibleCount, 4);
      act(() => {
        hook.latest().measureContainer(rectOf(200));
        for (const key of ["a", "b", "c"]) {
          hook.latest().measureItem(key, rectOf(100));
        }
      });
      assert.equal(hook.latest().visibleCount, 4);
      act(() => {
        hook.latest().measureItem("d", rectOf(100));
      });
      assert.equal(hook.latest().visibleCount, 1);
    } finally {
      hook.unmount();
    }
  });

  await it("follows the width of the container in both directions", () => {
    const hook = renderOverflow(FOUR_ITEMS);
    const resizeTo = (width: number): number => {
      act(() => {
        hook.latest().measureContainer(rectOf(width));
      });
      return hook.latest().visibleCount;
    };
    try {
      act(() => {
        for (const key of FOUR_ITEMS.itemKeys) {
          hook.latest().measureItem(key, rectOf(100));
        }
      });
      assert.equal(resizeTo(430), 4);
      assert.equal(resizeTo(429), 3);
      assert.equal(resizeTo(280), 2);
      assert.equal(resizeTo(50), 1);
      assert.equal(resizeTo(430), 4);
    } finally {
      hook.unmount();
    }
  });

  await it("does not take a shrunken item for a narrow one", () => {
    const hook = renderOverflow({ ...FOUR_ITEMS, itemKeys: ["a", "b"] });
    try {
      act(() => {
        hook.latest().measureContainer(rectOf(90));
        hook.latest().measureItem("a", rectOf(100));
        hook.latest().measureItem("b", rectOf(100));
      });
      assert.equal(hook.latest().visibleCount, 1);
      act(() => {
        hook.latest().measureItem("a", rectOf(40));
        hook.latest().measureContainer(rectOf(150));
      });
      // With the real 100px, "b" does not fit next to "a".
      assert.equal(hook.latest().visibleCount, 1);
    } finally {
      hook.unmount();
    }
  });

  await it("lets the first item shrink only when it really is too wide", () => {
    const hook = renderOverflow({ ...FOUR_ITEMS, itemKeys: ["a", "b"] });
    const fitInto = (width: number): readonly [number, boolean] => {
      act(() => {
        hook.latest().measureContainer(rectOf(width));
      });
      const { visibleCount, isTight } = hook.latest();
      return [visibleCount, isTight];
    };
    try {
      assert.equal(hook.latest().isTight, false, "not measured yet");
      act(() => {
        hook.latest().measureItem("a", rectOf(100));
        hook.latest().measureItem("b", rectOf(100));
      });
      assert.deepEqual(fitInto(210), [2, false]);
      assert.deepEqual(fitInto(150), [1, false]);
      assert.deepEqual(fitInto(149), [1, true]);
    } finally {
      hook.unmount();
    }
  });

  await it("moves every item behind the button before the first one gets too narrow", () => {
    const hook = renderOverflow({ ...FOUR_ITEMS, itemKeys: ["a", "b"], minimumItemWidth: 60 });
    try {
      act(() => {
        hook.latest().measureContainer(rectOf(110));
        hook.latest().measureItem("a", rectOf(100));
        hook.latest().measureItem("b", rectOf(100));
      });
      assert.equal(hook.latest().visibleCount, 1);
      act(() => {
        hook.latest().measureContainer(rectOf(100));
      });
      assert.equal(hook.latest().visibleCount, 0);
    } finally {
      hook.unmount();
    }
  });

  await it("keeps room for the parts that always stay, and measures a new label again", () => {
    const options = { ...FOUR_ITEMS, fixedKeys: ["count"], fixedWidth: 20 };
    const hook = renderOverflow(options);
    try {
      act(() => {
        hook.latest().measureContainer(rectOf(430));
        hook.latest().measureItem("count", rectOf(80));
        for (const key of options.itemKeys) {
          hook.latest().measureItem(key, rectOf(100));
        }
      });
      assert.equal(hook.latest().visibleCount, 2);
      hook.rerender({ ...options, itemKeys: ["a", "b", "c", "new label"] });
      assert.equal(hook.latest().visibleCount, 4);
    } finally {
      hook.unmount();
    }
  });
});
