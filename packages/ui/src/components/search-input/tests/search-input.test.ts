import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { SearchInput } from "../../../../dist/components/search-input/index.js";

await describe("SearchInput", async () => {
  await it("shows shortcut badge when empty, supports keyboard selection of recentQueries, and clears", () => {
    let searched = "";
    let cleared = 0;
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SearchInput, {
          recentQueries: ["design tokens", "surface frame", "button"],
          testId: "global-search",
          onSearch: (q) => {
            searched = q;
          },
          onClear: () => {
            cleared += 1;
          },
        }),
      ),
    );

    try {
      const shortcut = tree.getByTestId("global-search-shortcut");
      assert.equal(shortcut.textContent, "/");

      const input = tree.getByTestId("global-search");
      assert.equal(input.getAttribute("role"), "combobox");

      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      assert.equal(input.getAttribute("aria-expanded"), "true");

      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      });
      assert.equal(searched, "surface frame");

      const clearBtn = tree.getByTestId("global-search-clear");
      act(() => {
        clearBtn.click();
      });
      assert.equal(cleared, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly on SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SearchInput, { placeholder: "Find components" }),
      ),
    );
    assert.ok(html.includes('placeholder="Find components"'));
    assert.ok(html.includes('role="combobox"'));
  });
  await it("keeps focus in the field after clearing and ignores Enter during IME composition", () => {
    const searched: string[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SearchInput, {
          defaultValue: "tokens",
          testId: "focus-search",
          onSearch: (query) => {
            searched.push(query);
          },
        }),
      ),
    );

    try {
      const input = tree.getByTestId("focus-search");
      act(() => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true, isComposing: true }),
        );
      });
      assert.deepEqual(searched, []);

      const clearBtn = tree.getByTestId("focus-search-clear");
      act(() => {
        clearBtn.focus();
        clearBtn.click();
      });
      assert.equal(tree.container.ownerDocument.activeElement, input);
    } finally {
      tree.unmount();
    }
  });
});
