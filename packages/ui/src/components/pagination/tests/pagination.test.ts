import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { BaseController, BaseModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Pagination,
  PaginationController,
  PaginationModel,
} from "../../../../dist/components/pagination/index.js";

import type { ReactElement } from "react";

function onPage(content: ReactElement | null): ReactElement {
  const config = { preset: "elevated", typography: { baseSize: 16 } } as const;
  return createElement(VolouxProvider, { config }, content);
}

/** The entries of the pager in a container of this width, or its compact label. */
function readEntries(width: number, page: number): readonly string[] {
  const view = DomTestController.renderWeb(onPage(null));
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => ({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: 34, width, height: 34 }),
  });
  try {
    view.rerender(onPage(createElement(Pagination, { page, totalPages: 40, testId: "pager" })));
    return [...view.queryAll('[data-testid^="pager-page-"], [data-testid$="compact-label"]')].map(
      (entry) => entry.textContent.trim(),
    );
  } finally {
    Reflect.deleteProperty(HTMLElement.prototype, "getBoundingClientRect");
    view.unmount();
  }
}

await describe("Pagination", async () => {
  await it("shows as many pages as fit, and else the compact label", () => {
    assert.deepEqual(readEntries(400, 20), ["1", "19", "20", "21", "40"]);
    assert.deepEqual(readEntries(300, 20), ["1", "20", "40"]);
    assert.deepEqual(readEntries(200, 20), ["20 / 40"]);
  });

  await it("keeps the width of its row on every page, and never adds pages nobody asked for", () => {
    const metrics = { buttonSize: 34, gap: 4, digitWidth: 9, inset: 18 };
    const options = { page: 1, totalPages: 40, siblingCount: 2, boundaryCount: 2, metrics };
    const controller = new PaginationController(options);
    const { fullWidth } = controller.getState();
    const countAt = (width: number): number => {
      controller.measureRoom(width);
      return controller.getState().windowEntries.length;
    };
    assert.deepEqual([countAt(5000), countAt(fullWidth), countAt(fullWidth - 1)], [11, 11, 9]);
    assert.deepEqual([countAt(350), countAt(270)], [7, 5]);
    assert.equal(controller.getState().fitsPages, true);
    controller.syncOptions({ ...options, page: 40 });
    assert.equal(controller.getState().windowEntries.length, 5);
    assert.equal(controller.getState().fullWidth, fullWidth);
    assert.equal(countAt(200), 0);
    assert.equal(controller.getState().fitsPages, false);
    // A page that is hidden has no width, which says nothing about its room.
    assert.equal(countAt(0), 0);
    assert.equal(countAt(5000), 11);
  });

  await it("renders page window with aria-current and handles page changes", () => {
    const visited: number[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Pagination, {
          page: 5,
          totalPages: 12,
          testId: "pager",
          onPageChange: (nextPage: number) => {
            visited.push(nextPage);
          },
        }),
      ),
    );

    try {
      const current = view.getByTestId("pager-page-5");
      assert.equal(current.getAttribute("aria-current"), "page");

      act(() => {
        view.getByTestId("pager-next").click();
      });
      act(() => {
        view.getByTestId("pager-prev").click();
      });
      act(() => {
        view.getByTestId("pager-page-1").click();
      });

      assert.deepEqual(visited, [6, 4, 1]);
    } finally {
      view.unmount();
    }
  });

  await it("supports compact mode, jump input, and page size options", () => {
    const pages: number[] = [];
    const sizes: number[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Pagination, {
          page: 2,
          totalPages: 10,
          compact: true,
          showJumpInput: true,
          pageSize: 25,
          pageSizeOptions: [10, 25, 50],
          testId: "compact-pager",
          onPageChange: (nextPage: number) => {
            pages.push(nextPage);
          },
          onPageSizeChange: (nextSize: number) => {
            sizes.push(nextSize);
          },
        }),
      ),
    );

    try {
      const label = view.getByTestId("compact-pager-compact-label");
      assert.ok(label.textContent.includes("2 / 10"));

      const size50 = view.getByTestId("compact-pager-page-size-50");
      assert.equal(size50.getAttribute("aria-pressed"), "false");
      act(() => {
        size50.click();
      });
      assert.deepEqual(sizes, [50]);

      const input = view.getByTestId("compact-pager-jump-input");
      assert.equal(input.getAttribute("aria-label"), "Jump to page");
      assert.equal(pages.length, 0);

      // The input suppresses its native outline, so its frame must show the focus state.
      const jumpFrame = input.parentElement;
      assert.ok(jumpFrame !== null);
      const restStyle = jumpFrame.style.cssText;
      act(() => {
        input.focus();
      });
      assert.notEqual(jumpFrame.style.cssText, restStyle);
      act(() => {
        input.blur();
      });
      assert.equal(jumpFrame.style.cssText, restStyle);
    } finally {
      view.unmount();
    }
  });

  await it("renders in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Pagination, { page: 1, totalPages: 5, ariaLabel: "Results pagination" }),
      ),
    );
    assert.ok(html.includes('aria-label="Results pagination"'));
    assert.ok(html.includes('aria-current="page"'));
  });

  await it("extends BaseModel and BaseController using ViewportWindowController", () => {
    const visited: number[] = [];
    const model = new PaginationModel({ page: 5, totalPages: 12 });
    const controller = new PaginationController(model);

    assert.ok(model instanceof BaseModel);
    assert.ok(controller instanceof BaseController);
    assert.equal(controller.getState().clampedPage, 5);
    assert.ok(controller.getState().windowEntries.some((entry) => entry.value === "ellipsis"));

    controller.goNext({
      disabled: false,
      onPageChange: (nextPage) => {
        visited.push(nextPage);
      },
    });
    assert.deepEqual(visited, [6]);
  });
});
