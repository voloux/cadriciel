import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { CodeBlock } from "../../../../dist/components/code-block/index.js";

const SAMPLE_CODE = ["const a = 1;", "const b = 2;", "const c = a + b;", "console.log(c);"].join(
  "\n",
);

await describe("CodeBlock", async () => {
  await it("renders code lines, diff/highlight markers, wrap toggle, and maxLines collapse", () => {
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(CodeBlock, {
          code: SAMPLE_CODE,
          language: "ts",
          highlightLines: [1],
          addedLines: [2],
          removedLines: [3],
          maxLines: 2,
          testId: "code-viewer",
        }),
      ),
    );

    try {
      const lang = tree.getByTestId("code-viewer-language");
      assert.equal(lang.textContent, "ts");

      assert.ok(tree.getByTestId("code-viewer-line-1").textContent.length > 0);
      assert.ok(tree.getByTestId("code-viewer-line-2").textContent.length > 0);
      assert.equal(tree.container.querySelector('[data-testid="code-viewer-line-3"]'), null);

      const expandButton = tree.getByTestId("code-viewer-expand");
      assert.equal(expandButton.getAttribute("aria-expanded"), "false");

      act(() => {
        expandButton.click();
      });

      assert.equal(expandButton.getAttribute("aria-expanded"), "true");
      assert.ok(tree.getByTestId("code-viewer-line-4").textContent.length > 0);

      const wrapButton = tree.getByTestId("code-viewer-wrap");
      assert.equal(wrapButton.getAttribute("aria-pressed"), "false");

      act(() => {
        wrapButton.click();
      });
      assert.equal(wrapButton.getAttribute("aria-pressed"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(CodeBlock, { code: "return 42;", language: "ts" }),
      ),
    );
    assert.ok(html.includes("<pre"));
    assert.ok(html.includes("return"));
    assert.ok(html.includes("42"));
  });
});
