import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  DiffViewer,
  DiffViewerController,
  DiffViewerModel,
} from "../../../../dist/components/diff-viewer/index.js";

const BEFORE_TEXT = ["line 1", "line 2", "line 3", "line 4", "line 5", "line 6", "old value"].join(
  "\n",
);

const AFTER_TEXT = ["line 1", "line 2", "line 3", "line 4", "line 5", "line 6", "new value"].join(
  "\n",
);

const noop = (): void => {};

/** Empty places of the size of a comment button. */
function countSpacers(onAddComment?: () => void): number {
  const view = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      null,
      createElement(DiffViewer, {
        before: BEFORE_TEXT,
        after: AFTER_TEXT,
        contextLines: 10,
        mode: "split",
        onAddComment,
        testId: "diff",
      }),
    ),
  );
  try {
    return view.queryAll('[aria-hidden="true"]').filter((node) => {
      const hasNoContent = node.childElementCount === 0 && node.textContent === "";
      return hasNoContent && node.style.width !== "" && node.style.flexShrink === "0";
    }).length;
  } finally {
    view.unmount();
  }
}

/** Whether a viewer of this width offers two columns, and whether it shows them. */
function readColumns(width: number): { readonly offers: boolean; readonly shows: boolean } {
  const view = DomTestController.renderWeb(createElement(VolouxProvider, null));
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => ({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: 0, width, height: 0 }),
  });
  try {
    view.rerender(
      createElement(
        VolouxProvider,
        null,
        createElement(DiffViewer, {
          before: BEFORE_TEXT,
          after: AFTER_TEXT,
          defaultMode: "split",
          testId: "diff",
        }),
      ),
    );
    return {
      offers: view.query('[data-testid="diff-mode-split"]') !== null,
      shows: view.query('[data-testid="diff-split-divider"]') !== null,
    };
  } finally {
    Reflect.deleteProperty(HTMLElement.prototype, "getBoundingClientRect");
    view.unmount();
  }
}

await describe("DiffViewer", async () => {
  await it("shows two columns only where there is room for them", () => {
    assert.deepEqual(readColumns(480), { offers: true, shows: true });
    assert.deepEqual(readColumns(479), { offers: false, shows: false });
  });

  await it("folds unchanged lines, expands them on click, toggles unified/split mode, and triggers inline comments", () => {
    const comments: Array<{ readonly side: string; readonly lineNumber: number }> = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(DiffViewer, {
          before: BEFORE_TEXT,
          after: AFTER_TEXT,
          contextLines: 1,
          title: "config.ts",
          onAddComment: (target) => {
            comments.push({ side: target.side, lineNumber: target.lineNumber });
          },
          testId: "diff",
        }),
      ),
    );

    try {
      assert.ok(view.getByTestId("diff-stats").textContent.includes("+1"));
      assert.ok(view.getByTestId("diff-stats").textContent.includes("-1"));

      const foldButton = view.getByTestId("diff-fold-0");
      assert.ok(foldButton.textContent.includes("Expand 5 lines"));

      act(() => {
        foldButton.click();
      });

      assert.equal(view.container.querySelector('[data-testid="diff-fold-0"]'), null);
      assert.ok(view.container.textContent.includes("line 1"));

      act(() => {
        view.getByTestId("diff-comment-new-7").click();
      });
      assert.deepEqual(comments, [{ side: "new", lineNumber: 7 }]);

      act(() => {
        view.getByTestId("diff-mode-split").click();
      });
      assert.equal(view.getByTestId("diff-mode-split").getAttribute("aria-checked"), "true");
    } finally {
      view.unmount();
    }
  });

  await it("leaves modified n/p shortcuts to the browser, labels removed-line comments, and keeps code left-to-right", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "rtl" } }, scheme: "light" },
        createElement(DiffViewer, {
          before: BEFORE_TEXT,
          after: AFTER_TEXT,
          contextLines: 1,
          onAddComment: () => undefined,
          testId: "keys",
        }),
      ),
    );

    try {
      const region = view.container.querySelector('[role="region"]');
      assert.ok(region !== null);

      const printShortcut = new KeyboardEvent("keydown", {
        key: "p",
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        region.dispatchEvent(printShortcut);
      });
      assert.equal(printShortcut.defaultPrevented, false);

      const nextHunk = new KeyboardEvent("keydown", { key: "n", bubbles: true, cancelable: true });
      act(() => {
        region.dispatchEvent(nextHunk);
      });
      assert.equal(nextHunk.defaultPrevented, true);

      assert.equal(
        view.getByTestId("keys-comment-old-7").getAttribute("aria-label"),
        "Add comment on removed line 7",
      );
      assert.equal(
        view.getByTestId("keys-comment-new-7").getAttribute("aria-label"),
        "Add comment on line 7",
      );

      const codeCells = [...view.container.querySelectorAll('[dir="ltr"]')];
      assert.ok(codeCells.some((cell) => cell.textContent === "new value"));
      assert.ok(codeCells.some((cell) => cell.textContent === "old value"));
    } finally {
      view.unmount();
    }
  });

  await it("wraps long lines inside their row instead of running into the other side", () => {
    const longLine = `const endpoint = "https://example.com/${"path/".repeat(40)}";`;
    for (const mode of ["unified", "split"] as const) {
      const view = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { scheme: "light" },
          createElement(DiffViewer, { before: longLine, after: `${longLine} // new`, mode }),
        ),
      );
      try {
        const code = [...view.container.querySelectorAll("*")].filter(
          (node): node is HTMLElement =>
            node instanceof HTMLElement &&
            node.childElementCount === 0 &&
            node.textContent.startsWith("const endpoint"),
        );
        assert.equal(code.length, 2, mode);
        for (const text of code) {
          assert.equal(text.style.whiteSpace, "pre-wrap", mode);
          assert.equal(text.style.overflowWrap, "anywhere", mode);
          assert.equal(text.parentElement?.style.minWidth, "0", mode);
        }
      } finally {
        view.unmount();
      }
    }
  });

  await it("manages diff rows, folding, split mode, and hunk navigation through DiffViewerModel and DiffViewerController", () => {
    const model = new DiffViewerModel({ defaultMode: "unified" });
    const controller = new DiffViewerController(model);
    const initial = controller.buildDiffData(BEFORE_TEXT, AFTER_TEXT, 1);
    assert.equal(initial.additions, 1);
    assert.equal(initial.deletions, 1);
    assert.equal(initial.rows[0]?.kind, "folded");

    controller.expandFold("fold-0");
    const expanded = controller.buildDiffData(BEFORE_TEXT, AFTER_TEXT, 1);
    assert.equal(expanded.rows[0]?.kind, "line");

    controller.selectMode("split", {});
    assert.equal(controller.getActiveMode(), "split");
    assert.equal(controller.formatSplitHud(240), "40% / 60%");

    // The handle moves as far as the mouse, however wide the viewer is.
    controller.setSplitSpan(1000);
    controller.setSplitSpan(0);
    assert.equal(controller.formatSplitHud(300), "30% / 70%");
    assert.equal(controller.formatSplitHud(990), "75% / 25%");
  });

  await it("keeps the line numbers of both kinds of lines in one column next to comment buttons", () => {
    assert.ok(countSpacers(noop) >= countSpacers() + 6, "one for each unchanged line");
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(DiffViewer, {
          before: "const a = 1;",
          after: "const a = 2;",
          mode: "unified",
        }),
      ),
    );
    assert.ok(html.includes("const a = 2;"));
    assert.ok(html.includes('translate="no"'));
  });
});
