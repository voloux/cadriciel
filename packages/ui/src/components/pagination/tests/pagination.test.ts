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

await describe("Pagination", async () => {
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
