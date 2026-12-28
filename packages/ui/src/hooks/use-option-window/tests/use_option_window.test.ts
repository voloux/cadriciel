import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, createRef } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InputModalityController } from "@voloux/ui/core";

import { useOptionWindow } from "../../../../dist/hooks/use-option-window/index.js";

import type { ReactElement } from "react";

const containerRef = createRef<HTMLDivElement>();
const ROW_HEIGHT = 32;
const GAP = 2;
const VIEWPORT_HEIGHT = 200;

type OptionWindowSnapshot = ReturnType<typeof useOptionWindow>;

function useOptionWindowProbe(props: {
  readonly count: number;
  readonly activeIndex: number;
  readonly onCapture: (value: OptionWindowSnapshot) => void;
}): ReactElement {
  const rows = useOptionWindow({
    containerRef,
    count: props.count,
    activeIndex: props.activeIndex,
    activeOptionId: `option-${String(props.activeIndex)}`,
    rowHeight: ROW_HEIGHT,
    gap: GAP,
    viewportHeight: VIEWPORT_HEIGHT,
  });
  props.onCapture(rows);
  return createElement(
    "div",
    { ref: containerRef },
    createElement(
      "div",
      { "data-testid": "scroller", ref: rows.scrollRef },
      rows.indices.map((index) =>
        createElement("div", { id: `option-${String(index)}`, key: index }),
      ),
    ),
  );
}

function renderWindow(count: number): {
  readonly rows: () => OptionWindowSnapshot;
  readonly activate: (index: number) => void;
  readonly scrollTop: () => number;
  readonly unmount: () => void;
} {
  let latest: OptionWindowSnapshot | undefined;
  const onCapture = (value: OptionWindowSnapshot): void => {
    latest = value;
  };
  const tree = DomTestController.renderWeb(
    createElement(useOptionWindowProbe, { count, activeIndex: 0, onCapture }),
  );
  const detach = InputModalityController.attach();
  return {
    rows: () => {
      assert.ok(latest !== undefined);
      return latest;
    },
    activate: (activeIndex): void => {
      DomTestController.dispatchKey(document.body, "ArrowUp");
      tree.rerender(createElement(useOptionWindowProbe, { count, activeIndex, onCapture }));
    },
    scrollTop: () => tree.getByTestId("scroller").scrollTop,
    unmount: (): void => {
      detach();
      tree.unmount();
    },
  };
}

/** Height that all rows would have, including those left out. */
function totalHeight(rows: OptionWindowSnapshot): number {
  // The placeholders are rows themselves, so there is a gap next to each of them.
  const placeholders = [rows.spaceBefore, rows.spaceAfter].filter((space) => space > 0);
  const rowCount = rows.indices.length + placeholders.length;
  return (
    rows.indices.length * ROW_HEIGHT +
    placeholders.reduce((sum, space) => sum + space, 0) +
    (rowCount - 1) * GAP
  );
}

await describe("useOptionWindow", async () => {
  await it("renders every option of a list with up to 50 entries", () => {
    const list = renderWindow(50);
    try {
      const rows = list.rows();
      assert.equal(rows.isWindowed, false);
      assert.equal(rows.indices.length, 50);
      assert.equal(rows.spaceBefore, 0);
      assert.equal(rows.spaceAfter, 0);
      assert.equal(rows.onScroll, undefined);
    } finally {
      list.unmount();
    }
  });

  await it("renders the rows in view of a longer list, and keeps the scroll bar as it would be", () => {
    const list = renderWindow(400);
    try {
      const atStart = list.rows();
      assert.equal(atStart.isWindowed, true);
      assert.equal(atStart.indices[0], 0);
      assert.ok(atStart.indices.length < 20);
      assert.equal(atStart.spaceBefore, 0);
      const fullHeight = 400 * ROW_HEIGHT + 399 * GAP;
      assert.equal(totalHeight(atStart), fullHeight);

      act(() => {
        list
          .rows()
          .onScroll?.({
            offsetX: 0,
            offsetY: 3400,
            viewportWidth: 200,
            viewportHeight: VIEWPORT_HEIGHT,
            contentWidth: 200,
            contentHeight: fullHeight,
          });
      });
      const inMiddle = list.rows();
      assert.ok(inMiddle.indices.includes(100), "the row at 3400px");
      assert.ok(inMiddle.indices.includes(105), "the last row in view");
      assert.ok(!inMiddle.indices.includes(0));
      assert.equal(totalHeight(inMiddle), fullHeight);
    } finally {
      list.unmount();
    }
  });

  await it("scrolls to an active option far away and renders it", () => {
    const list = renderWindow(400);
    try {
      assert.ok(!list.rows().indices.includes(399));
      // ArrowUp on the first option goes to the last one.
      list.activate(399);
      assert.ok(list.rows().indices.includes(399));
      assert.ok(list.scrollTop() > 0);
      assert.equal(list.rows().spaceAfter, 0);
    } finally {
      list.unmount();
    }
  });
});
