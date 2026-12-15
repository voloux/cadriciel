import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { List } from "../../../../dist/components/list/index.js";

await describe("List", async () => {
  await it("virtualizes large collections via createVirtualWindow and triggers onRefresh", () => {
    const items = Array.from({ length: 120 }, (_unused, i) => ({
      id: `row-${i}`,
      label: `Row ${i}`,
    }));
    let refreshCount = 0;

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(List<{ readonly id: string; readonly label: string }>, {
          items,
          itemHeight: 40,
          viewportHeight: 160,
          overscan: 2,
          inset: true,
          ariaLabel: "Virtualized items",
          testId: "v-list",
          getItemKey: (item) => item.id,
          onRefresh: () => {
            refreshCount += 1;
          },
          renderItem: (item) => createElement("span", null, item.label),
        }),
      ),
    );

    try {
      const listEl = tree.getByTestId("v-list-list");
      assert.equal(listEl.getAttribute("role"), "list");
      const renderedRows = listEl.querySelectorAll('[role="listitem"]');
      // viewport 160 / 40 = 4 visible + 2 overscan = 6 rows (far fewer than 120)
      assert.ok(renderedRows.length > 0 && renderedRows.length < 15);
      assert.ok(tree.getByTestId("v-list-item-0").textContent.includes("Row 0"));

      const refreshBtn = tree.getByTestId("v-list-refresh");
      act(() => {
        refreshBtn.click();
      });
      assert.equal(refreshCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders sticky section headers in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(List<string>, {
          sections: [
            { id: "pinned", title: "Pinned", items: ["Roadmap", "Design spec"] },
            { id: "recent", title: "Recent", items: ["Sprint notes"] },
          ],
          renderItem: (item) => createElement("span", null, item),
          testId: "sec-list",
        }),
      ),
    );

    assert.ok(html.includes('role="list"'));
    assert.ok(html.includes('role="listitem"'));
    assert.ok(html.includes("Pinned"));
    assert.ok(html.includes("Roadmap"));
    assert.ok(html.includes("Recent"));
  });
});
