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

import type { ReactElement } from "react";

const draggedSheet = (open: boolean, onDetentChange?: (index: number) => void): ReactElement =>
  createElement(
    VolouxProvider,
    null,
    createElement(BottomSheet, { open, title: "Details", testId: "dragged", onDetentChange }),
  );

/** Finds the handle of the sheet, and reads how far the sheet is moved from its place. */
function readDraggedSheet(): { readonly handle: HTMLElement; readonly moved: string } {
  const handle = document.querySelector('[data-testid="dragged-handle"]');
  const sheet = document.querySelector('[data-testid="dragged"]');
  assert.ok(handle instanceof HTMLElement && sheet?.parentElement instanceof HTMLElement);
  return { handle, moved: sheet.parentElement.style.transform };
}

function dragTo(handle: HTMLElement, type: string, clientY: number): void {
  act(() => {
    handle.dispatchEvent(new PointerEvent(type, { bubbles: true, clientY, pointerId: 1 }));
  });
}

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

  await it("tells the app how it was closed", () => {
    const reasons: Array<string | undefined> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(BottomSheet, {
          open: true,
          onOpenChange: (_open, details) => {
            reasons.push(details?.reason);
          },
          detents: [0.5],
          title: "Details",
          testId: "sheet",
        }),
      ),
    );
    try {
      const handle = document.querySelector('[data-testid="sheet-handle"]');
      const backdrop = document.querySelector('[data-testid="sheet-backdrop"]');
      assert.ok(handle instanceof HTMLElement && backdrop instanceof HTMLElement);
      DomTestController.dispatchPointer(handle, "pointerdown");
      DomTestController.dispatchPointer(handle, "pointerup");
      DomTestController.dispatchKey(handle, "ArrowDown");
      DomTestController.dispatchPointer(backdrop, "pointerdown");
      act(() => {
        backdrop.click();
      });
      DomTestController.dispatchKey(handle, "Escape");
      assert.deepEqual(reasons, ["close-button", "outside-press", "escape-key"]);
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

  await it("opens at its place after the app closed it in the middle of a drag", () => {
    const detentChanges: number[] = [];
    const sheet = (open: boolean): ReactElement =>
      draggedSheet(open, (index) => {
        detentChanges.push(index);
      });
    const tree = DomTestController.renderWeb(sheet(true));
    try {
      const { handle, moved: atRest } = readDraggedSheet();
      dragTo(handle, "pointerdown", 300);
      dragTo(handle, "pointermove", 360);
      assert.notEqual(readDraggedSheet().moved, atRest);

      tree.rerender(sheet(false));
      tree.rerender(sheet(true));
      const { handle: nextHandle, moved } = readDraggedSheet();
      assert.equal(moved, atRest);
      dragTo(nextHandle, "pointermove", 380);
      assert.equal(readDraggedSheet().moved, atRest, "no longer follows the pointer");
      act(() => {
        nextHandle.click();
      });
      assert.equal(detentChanges.length, 1, "the handle can be pressed");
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
