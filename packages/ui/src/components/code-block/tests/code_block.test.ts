import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  CodeBlock,
  CodeBlockController,
  CodeBlockModel,
  CodeBlockStyleResolver,
  parseCodeLines,
} from "../../../../dist/components/code-block/index.js";

const SAMPLE_CODE = ["const a = 1;", "const b = 2;", "const c = a + b;", "console.log(c);"].join(
  "\n",
);

await describe("CodeBlock", async () => {
  await it("renders code lines, diff/highlight markers, wrap toggle, and maxLines collapse", () => {
    const tree = DomTestController.renderWeb(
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

  await it("makes the line-number gutter keyboard operable with a single roving tab stop", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "rtl" } }, scheme: "light" },
        createElement(CodeBlock, { code: SAMPLE_CODE, language: "ts", testId: "kb-code" }),
      ),
    );

    try {
      // Code stays left-to-right inside an RTL layout.
      assert.equal(tree.container.querySelector("pre")?.getAttribute("dir"), "ltr");

      const status = tree.getByTestId("kb-code-copy-status");
      assert.equal(status.getAttribute("role"), "status");
      assert.equal(status.getAttribute("aria-live"), "polite");

      const lineOne = tree.getByTestId("kb-code-line-number-1");
      const lineTwo = tree.getByTestId("kb-code-line-number-2");
      assert.equal(lineOne.getAttribute("tabindex"), "0");
      assert.equal(lineTwo.getAttribute("tabindex"), "-1");
      assert.equal(tree.container.querySelectorAll('[role="button"][tabindex="0"]').length, 1);

      act(() => {
        lineOne.focus();
      });
      DomTestController.dispatchKey(lineOne, "ArrowDown");
      assert.equal(tree.container.ownerDocument.activeElement, lineTwo);
      assert.equal(lineTwo.getAttribute("tabindex"), "0");
      assert.equal(lineOne.getAttribute("tabindex"), "-1");

      DomTestController.dispatchKey(lineTwo, "Enter");
      assert.equal(tree.getByTestId("kb-code-copy").getAttribute("aria-label"), "Copy L2");

      DomTestController.dispatchKey(tree.getByTestId("kb-code-line-number-4"), " ", {
        shiftKey: true,
      });
      assert.equal(tree.getByTestId("kb-code-copy").getAttribute("aria-label"), "Copy L2–L4");
    } finally {
      tree.unmount();
    }
  });

  await it("follows later changes of the wordWrap prop", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(CodeBlock, { code: SAMPLE_CODE, wordWrap: false, testId: "wrap-code" }),
      ),
    );

    try {
      assert.equal(tree.getByTestId("wrap-code-wrap").getAttribute("aria-pressed"), "false");
      tree.rerender(
        createElement(
          VolouxProvider,
          { scheme: "light" },
          createElement(CodeBlock, { code: SAMPLE_CODE, wordWrap: true, testId: "wrap-code" }),
        ),
      );
      assert.equal(tree.getByTestId("wrap-code-wrap").getAttribute("aria-pressed"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(CodeBlock, { code: "return 42;", language: "ts" }),
      ),
    );
    assert.ok(html.includes("<pre"));
    assert.ok(html.includes("return"));
    assert.ok(html.includes("42"));
    assert.ok(html.includes('translate="no"'));
  });

  await it("manages line selection, wrap toggle, and copy text via CodeBlockModel and CodeBlockController", () => {
    const model = new CodeBlockModel({
      addedLinesCount: 0,
      removedLinesCount: 0,
      systemReducedMotion: false,
      configReducedMotion: "system",
      durationScale: 1,
    });
    const controller = new CodeBlockController(model);
    const lines = parseCodeLines(SAMPLE_CODE);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().wrapped, false);

    controller.handleLineNumberClick(2, false, () => undefined);
    assert.deepEqual(controller.getState().selectedRange, { start: 2, end: 2 });
    assert.equal(controller.resolveCopyText(lines, SAMPLE_CODE), "const b = 2;");

    controller.handleLineNumberClick(4, true, () => undefined);
    assert.deepEqual(controller.getState().selectedRange, { start: 2, end: 4 });
    assert.equal(
      CodeBlockController.resolveActiveCopyLabel(
        false,
        "Copy",
        "Copied",
        controller.getState().selectedRange,
      ),
      "Copy L2–L4",
    );
    assert.equal(typeof CodeBlockStyleResolver.resolve, "function");
  });
});
