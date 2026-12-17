import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, useRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { useOutsidePress } from "../../../../../dist/primitives/hooks/use-outside-press/index.web.js";

import type { ReactElement } from "react";

await describe("useOutsidePress", async () => {
  await it("invokes callback for outside pointerdown and ignores inside presses", () => {
    let outsideCount = 0;

    function useSingleRefHarness(): ReactElement {
      const boxRef = useRef<unknown>(null);
      useOutsidePress(boxRef, () => {
        outsideCount += 1;
      });

      return createElement(
        Box,
        null,
        createElement(Box, { ref: boxRef, testId: "inside-box" }, "Inside"),
        createElement(Box, { testId: "outside-box" }, "Outside"),
      );
    }

    const tree = DomTestController.renderWeb(createElement(useSingleRefHarness));

    try {
      DomTestController.dispatchPointer(tree.getByTestId("inside-box"), "pointerdown");
      assert.equal(outsideCount, 0);

      DomTestController.dispatchPointer(tree.getByTestId("outside-box"), "pointerdown");
      assert.equal(outsideCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("supports multi-ref exclusion zones and enabled=false", () => {
    let outsideCount = 0;
    let disabledCount = 0;

    function useMultiRefHarness(): ReactElement {
      const triggerRef = useRef<unknown>(null);
      const panelRef = useRef<unknown>(null);

      useOutsidePress([triggerRef, panelRef], () => {
        outsideCount += 1;
      });
      useOutsidePress(
        triggerRef,
        () => {
          disabledCount += 1;
        },
        false,
      );

      return createElement(
        Box,
        null,
        createElement(Box, { ref: triggerRef, testId: "multi-trigger" }, "Trigger"),
        createElement(Box, { ref: panelRef, testId: "multi-panel" }, "Panel"),
        createElement(Box, { testId: "multi-outside" }, "Outside"),
      );
    }

    const tree = DomTestController.renderWeb(createElement(useMultiRefHarness));

    try {
      DomTestController.dispatchPointer(tree.getByTestId("multi-trigger"), "pointerdown");
      assert.equal(outsideCount, 0);

      DomTestController.dispatchPointer(tree.getByTestId("multi-panel"), "pointerdown");
      assert.equal(outsideCount, 0);

      DomTestController.dispatchPointer(tree.getByTestId("multi-outside"), "pointerdown");
      assert.equal(outsideCount, 1);
      assert.equal(disabledCount, 0);
    } finally {
      tree.unmount();
    }
  });
});
