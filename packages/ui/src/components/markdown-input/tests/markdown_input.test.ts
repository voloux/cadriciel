import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  MarkdownInput,
  MarkdownInputController,
  MarkdownInputModel,
  parseMarkdownBlocks,
} from "../../../../dist/components/markdown-input/index.js";

await describe("MarkdownInput", async () => {
  await it("switches write/preview/split modes, applies shortcuts, and tracks live character count", () => {
    let latestValue = "";
    let latestMode = "";

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MarkdownInput, {
          defaultValue: "# Title\n\nHello **world**",
          maxLength: 200,
          testId: "md",
          onChange: (next) => {
            latestValue = next;
          },
          onModeChange: (nextMode) => {
            latestMode = nextMode;
          },
        }),
      ),
    );

    try {
      const count = tree.getByTestId("md-count");
      assert.equal(count.textContent, "24 / 200 characters");

      act(() => {
        tree.getByTestId("md-shortcut-italic").click();
      });
      assert.ok(latestValue.includes("*italic*"));

      act(() => {
        tree.getByTestId("md-mode-split").click();
      });
      assert.equal(latestMode, "split");

      const preview = tree.getByTestId("md-preview");
      assert.ok(preview.textContent.includes("Title"));
      assert.ok(preview.textContent.includes("world"));
      assert.equal(preview.querySelector("h1")?.textContent, "Title");
      assert.equal(preview.querySelector("strong")?.textContent, "world");

      act(() => {
        tree.getByTestId("md-mode-preview").click();
      });
      assert.equal(latestMode, "preview");
      assert.equal(tree.query('[data-testid="md-input"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("shows the preview below the editor where the two do not fit side by side", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", surface: { border: { width: 2 } } } },
        createElement(MarkdownInput, { defaultMode: "split", testId: "md" }),
      ),
    );
    try {
      const grid = [...tree.container.querySelectorAll("div")].find((node) =>
        node.style.gridTemplateColumns.includes("auto-fit"),
      );
      assert.equal(
        grid?.style.gridTemplateColumns,
        "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
      );
      // Only the line between the two is in sight, wherever the preview is.
      const preview = grid.lastElementChild;
      assert.ok(preview instanceof HTMLElement);
      assert.equal(grid.style.overflow, "hidden");
      assert.deepEqual(
        [preview.style.borderTopWidth, preview.style.marginTop, preview.style.marginInlineStart],
        ["2px", "-2px", "-2px"],
      );
      // `borderLeftWidth: 0` would be the same side again, and take the line away.
      assert.deepEqual(
        [preview.style.borderInlineStartWidth, preview.style.borderLeftWidth],
        ["2px", ""],
      );
    } finally {
      tree.unmount();
    }
  });

  await it("parses structured markdown blocks safely and renders in SSR", () => {
    const blocks = parseMarkdownBlocks("## Heading\n> Quote\n- Item\n```\ncode()\n```");
    assert.equal(blocks.length, 4);
    assert.equal(blocks[0]?.kind, "heading");
    assert.equal(blocks[1]?.kind, "blockquote");
    assert.equal(blocks[2]?.kind, "list-item");
    assert.equal(blocks[3]?.kind, "code-block");

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(MarkdownInput, { defaultMode: "preview", defaultValue: "# Release Notes" }),
      ),
    );
    assert.ok(html.includes("Release Notes"));
  });

  await it("supports arrow-key tab navigation with a roving tabindex and emits a single id", () => {
    let latestMode = "";
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MarkdownInput, {
          id: "md-field",
          testId: "md-kb",
          onModeChange: (nextMode) => {
            latestMode = nextMode;
          },
        }),
      ),
    );

    try {
      assert.equal(tree.container.querySelectorAll("#md-field").length, 1);
      const writeTab = tree.getByTestId("md-kb-mode-write");
      assert.equal(writeTab.getAttribute("tabindex"), "0");
      assert.equal(tree.getByTestId("md-kb-mode-preview").getAttribute("tabindex"), "-1");

      DomTestController.dispatchKey(writeTab, "ArrowRight");
      assert.equal(latestMode, "preview");
      const previewTab = tree.getByTestId("md-kb-mode-preview");
      assert.equal(tree.container.ownerDocument.activeElement, previewTab);
      assert.equal(previewTab.getAttribute("tabindex"), "0");

      DomTestController.dispatchKey(previewTab, "End");
      assert.equal(latestMode, "split");
    } finally {
      tree.unmount();
    }
  });

  await it("shows text that is bold and italic in the preview", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(MarkdownInput, {
          defaultMode: "preview",
          defaultValue: "***one* two** `*three*` 2 * 3 * 4",
        }),
      ),
    );
    const text = html
      .replaceAll(/<(?!\/?(?:strong|em|code)\b)[^>]*>/gu, "")
      .replaceAll(/ [a-z]+="[^"]*"/gu, "");
    assert.ok(
      text.includes(
        "<strong><em>one</em></strong><strong> two</strong> <code>*three*</code> 2 * 3 * 4",
      ),
      text,
    );
  });

  await it("wraps selections and manages modes via MarkdownInputModel and MarkdownInputController", () => {
    const model = new MarkdownInputModel("hello world", "write", false, false);
    const controller = new MarkdownInputController(model);
    const bold = MarkdownInputController.SHORTCUTS[0];
    assert.ok(bold !== undefined);
    controller.handleShortcut(bold, { selectionStart: 6, selectionEnd: 11 });
    assert.equal(controller.getState().value, "hello **world**");
    controller.handleModeChange("split");
    assert.equal(controller.getState().mode, "split");
  });
});
