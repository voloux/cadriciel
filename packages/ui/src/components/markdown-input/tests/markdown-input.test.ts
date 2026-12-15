import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  MarkdownInput,
  parseMarkdownBlocks,
} from "../../../../dist/components/markdown-input/index.js";

await describe("MarkdownInput", async () => {
  await it("switches write/preview/split modes, applies shortcuts, and tracks live character count", () => {
    let latestValue = "";
    let latestMode = "";

    const tree = renderWeb(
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

  await it("parses structured markdown blocks safely and renders in SSR", () => {
    const blocks = parseMarkdownBlocks("## Heading\n> Quote\n- Item\n```\ncode()\n```");
    assert.equal(blocks.length, 4);
    assert.equal(blocks[0]?.kind, "heading");
    assert.equal(blocks[1]?.kind, "blockquote");
    assert.equal(blocks[2]?.kind, "list-item");
    assert.equal(blocks[3]?.kind, "code-block");

    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(MarkdownInput, { defaultMode: "preview", defaultValue: "# Release Notes" }),
      ),
    );
    assert.ok(html.includes("Release Notes"));
  });
});
