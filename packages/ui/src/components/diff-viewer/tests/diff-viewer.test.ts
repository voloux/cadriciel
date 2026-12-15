import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { DiffViewer } from "../../../../dist/components/diff-viewer/index.js";

const BEFORE_TEXT = ["line 1", "line 2", "line 3", "line 4", "line 5", "line 6", "old value"].join(
  "\n",
);

const AFTER_TEXT = ["line 1", "line 2", "line 3", "line 4", "line 5", "line 6", "new value"].join(
  "\n",
);

await describe("DiffViewer", async () => {
  await it("folds unchanged lines, expands them on click, toggles unified/split mode, and triggers inline comments", () => {
    const comments: Array<{ readonly side: string; readonly lineNumber: number }> = [];

    const view = renderWeb(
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

  await it("supports SSR rendering", () => {
    const html = renderSsr(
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
  });
});
