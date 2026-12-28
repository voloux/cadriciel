import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useCallback, useRef, useState } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { useOutsidePress } from "../../../../../dist/primitives/hooks/use-outside-press/index.web.js";

import type { ReactElement } from "react";

async function settle(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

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

  await it("invokes callback once Tab has moved focus outside, but not for focus moved in code", async () => {
    let leaveCount = 0;
    function usePanelHarness(): ReactElement {
      const panelRef = useRef<unknown>(null);
      const handleLeave = useCallback((): void => {
        leaveCount += 1;
      }, []);
      useOutsidePress(panelRef, handleLeave);

      return createElement(
        Box,
        null,
        createElement(
          Box,
          { ref: panelRef },
          createElement("button", { "data-testid": "first", type: "button" }),
          createElement("button", { "data-testid": "second", type: "button" }),
        ),
        createElement("button", { "data-testid": "after", type: "button" }),
      );
    }

    const tree = DomTestController.renderWeb(createElement(usePanelHarness));

    try {
      const first = tree.getByTestId("first");
      const second = tree.getByTestId("second");
      const after = tree.getByTestId("after");

      first.focus();
      DomTestController.dispatchKey(first, "Tab");
      second.focus();
      await settle();
      assert.equal(leaveCount, 0);

      after.focus();
      await settle();
      assert.equal(leaveCount, 0);

      second.focus();
      DomTestController.dispatchKey(second, "Tab");
      after.focus();
      await settle();
      assert.equal(leaveCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("goes on listening while the panel renders with new functions", async () => {
    let leaveCount = 0;
    function useInlineHarness(): ReactElement {
      const panelRef = useRef<unknown>(null);
      useOutsidePress([panelRef], () => {
        leaveCount += 1;
      });
      return createElement(
        Box,
        null,
        createElement("button", { ref: panelRef, "data-testid": "inside", type: "button" }),
        createElement("button", { "data-testid": "after", type: "button" }),
      );
    }

    const tree = DomTestController.renderWeb(createElement(useInlineHarness));
    try {
      const inside = tree.getByTestId("inside");
      inside.focus();
      DomTestController.dispatchKey(inside, "Tab");
      tree.getByTestId("after").focus();
      tree.rerender(createElement(useInlineHarness));
      await settle();
      assert.equal(leaveCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the click of a press that it consumes, also when the panel closes at once", () => {
    const log: string[] = [];
    function usePanelHarness({
      mode,
    }: {
      readonly mode: "consume" | "pass-through";
    }): ReactElement {
      const panelRef = useRef<unknown>(null);
      const [isOpen, setIsOpen] = useState(true);
      useOutsidePress(
        panelRef,
        () => {
          log.push("close");
          setIsOpen(false);
        },
        isOpen,
        { mode },
      );
      return createElement(
        Box,
        null,
        isOpen ? createElement(Box, { ref: panelRef }, "Panel") : null,
        createElement("button", {
          "data-testid": "behind",
          onClick: () => {
            log.push("click");
          },
          type: "button",
        }),
      );
    }

    for (const [mode, expected] of [
      ["consume", ["close", "click"]],
      ["pass-through", ["close", "click", "click"]],
    ] as const) {
      const tree = DomTestController.renderWeb(createElement(usePanelHarness, { mode }));
      try {
        const behind = tree.getByTestId("behind");
        for (let press = 0; press < 2; press += 1) {
          DomTestController.dispatchPointer(behind, "pointerdown");
          act(() => {
            behind.click();
          });
        }
        assert.deepEqual(log.splice(0), expected, mode);
      } finally {
        tree.unmount();
      }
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
