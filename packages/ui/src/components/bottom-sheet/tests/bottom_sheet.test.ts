import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  BottomSheet,
  BottomSheetController,
  BottomSheetModel,
  defaultBottomSheetDetents,
} from "../../../../dist/components/bottom-sheet/index.js";

await describe("BottomSheet", async () => {
  await it("renders detents, applies backdrop blur from config, and cycles detents via keyboard and grab handle", () => {
    const detentChanges: number[] = [];
    const openChanges: boolean[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { sheet: { backdropBlur: true } } } },
        createElement(
          BottomSheet,
          {
            open: true,
            title: "Filter options",
            detents: [0.3, 0.6, 0.9],
            initialDetentIndex: 0,
            testId: "filter-sheet",
            onDetentChange: (idx) => {
              detentChanges.push(idx);
            },
            onOpenChange: (next) => {
              openChanges.push(next);
            },
          },
          "Sheet body",
        ),
      ),
    );

    try {
      const sheet = document.querySelector('[data-testid="filter-sheet"]');
      assert.ok(sheet instanceof HTMLElement);
      assert.equal(sheet.getAttribute("role"), "dialog");
      assert.equal(sheet.getAttribute("aria-modal"), "true");
      assert.ok(sheet.textContent.includes("Filter options"));

      const backdrop = document.querySelector('[data-testid="filter-sheet-backdrop"]');
      assert.ok(backdrop instanceof HTMLElement);
      assert.ok(backdrop.style.backdropFilter.includes("blur"));

      const handle = document.querySelector('[data-testid="filter-sheet-handle"]');
      assert.ok(handle instanceof HTMLElement);
      assert.equal(handle.getAttribute("aria-label"), "Resize sheet (30%)");

      DomTestController.dispatchPointer(handle, "pointerdown");
      DomTestController.dispatchPointer(handle, "pointerup");
      assert.deepEqual(detentChanges, []);

      DomTestController.dispatchKey(handle, "ArrowUp");
      assert.deepEqual(detentChanges, [1]);
      assert.equal(handle.getAttribute("aria-label"), "Resize sheet (60%)");

      act(() => {
        handle.click();
      });
      assert.deepEqual(detentChanges, [1, 2]);
      assert.equal(handle.getAttribute("aria-label"), "Resize sheet (90%)");

      DomTestController.dispatchKey(handle, "Home");
      assert.deepEqual(detentChanges, [1, 2, 0]);

      DomTestController.dispatchKey(handle, "ArrowDown");
      assert.deepEqual(openChanges, [false]);
    } finally {
      tree.unmount();
    }
  });

  await it("dismisses on Escape and renders cleanly in SSR", () => {
    let closed = false;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { sheet: { backdropBlur: false } } } },
        createElement(
          BottomSheet,
          {
            open: true,
            title: "Quick actions",
            testId: "quick-sheet",
            onOpenChange: (next) => {
              if (!next) {
                closed = true;
              }
            },
          },
          "Actions",
        ),
      ),
    );

    try {
      const scope = document.querySelector('[data-testid="quick-sheet-focus-scope"]');
      assert.ok(scope instanceof HTMLElement);
      DomTestController.dispatchKey(scope, "Escape");
      assert.equal(closed, true);
    } finally {
      tree.unmount();
    }

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(BottomSheet, { open: true, title: "SSR Sheet" }, "SSR Content"),
      ),
    );
    assert.ok(html.includes('role="dialog"'));
    assert.ok(html.includes("SSR Sheet"));
  });

  await it("keeps the grab handle usable after the sheet was dragged", async () => {
    const detentChanges: number[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          BottomSheet,
          {
            open: true,
            title: "Drag me",
            detents: [0.3, 0.6, 0.9],
            initialDetentIndex: 0,
            testId: "drag-sheet",
            onDetentChange: (idx) => {
              detentChanges.push(idx);
            },
          },
          "Sheet body",
        ),
      ),
    );

    try {
      const handle = document.querySelector('[data-testid="drag-sheet-handle"]');
      assert.ok(handle instanceof HTMLElement);

      // Far enough to reach the next detent however slowly the events come.
      for (const [type, clientY] of [
        ["pointerdown", 600],
        ["pointermove", 500],
        ["pointermove", 400],
        ["pointerup", 400],
      ] as const) {
        act(() => {
          handle.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientY }));
        });
      }
      const changesAfterDrag = detentChanges.length;
      assert.ok(changesAfterDrag > 0);

      await act(async () => {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 10);
        });
      });

      act(() => {
        handle.click();
      });
      assert.equal(detentChanges.length, changesAfterDrag + 1);
    } finally {
      tree.unmount();
    }
  });

  await it("tracks detent cycling and dismissal via BottomSheetModel and BottomSheetController", () => {
    const detentsChanged: number[] = [];
    const openChanges: boolean[] = [];
    const model = new BottomSheetModel(true, 0);
    const controller = new BottomSheetController(model);
    controller.syncOptions({
      open: true,
      detents: defaultBottomSheetDetents,
      viewportHeight: 800,
      closeOnBackdrop: true,
      gesturesEnabled: true,
      rubberBand: true,
      swipeThresholdPx: 80,
      swipeVelocityPxPerSec: 500,
      onDetentChange: (idx) => {
        detentsChanged.push(idx);
      },
      onOpenChange: (next) => {
        openChanges.push(next);
      },
    });

    assert.equal(controller.getActiveDetent(), 0.35);
    controller.cycleDetent();
    assert.deepEqual(detentsChanged, [1]);
    assert.equal(controller.getActiveDetent(), 0.65);

    controller.requestClose();
    assert.deepEqual(openChanges, [false]);
    assert.equal(controller.getState().open, false);
  });
});
