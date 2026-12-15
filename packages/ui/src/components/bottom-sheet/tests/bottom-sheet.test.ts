import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { BottomSheet } from "../../../../dist/components/bottom-sheet/index.js";

await describe("BottomSheet", async () => {
  await it("renders detents, applies backdrop blur from config, and cycles detents via keyboard and grab handle", () => {
    const detentChanges: number[] = [];
    const openChanges: boolean[] = [];

    const tree = renderWeb(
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

      dispatchKey(handle, "ArrowUp");
      assert.deepEqual(detentChanges, [1]);
      assert.equal(handle.getAttribute("aria-label"), "Resize sheet (60%)");

      act(() => {
        handle.click();
      });
      assert.deepEqual(detentChanges, [1, 2]);
      assert.equal(handle.getAttribute("aria-label"), "Resize sheet (90%)");

      dispatchKey(handle, "Home");
      assert.deepEqual(detentChanges, [1, 2, 0]);

      dispatchKey(handle, "ArrowDown");
      assert.deepEqual(openChanges, [false]);
    } finally {
      tree.unmount();
    }
  });

  await it("dismisses on Escape and renders cleanly in SSR", () => {
    let closed = false;
    const tree = renderWeb(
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
      dispatchKey(scope, "Escape");
      assert.equal(closed, true);
    } finally {
      tree.unmount();
    }

    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(BottomSheet, { open: true, title: "SSR Sheet" }, "SSR Content"),
      ),
    );
    assert.ok(html.includes('role="dialog"'));
    assert.ok(html.includes("SSR Sheet"));
  });
});
