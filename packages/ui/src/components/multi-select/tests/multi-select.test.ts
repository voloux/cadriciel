import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { MultiSelect } from "../../../../dist/components/multi-select/index.js";

const TAG_OPTIONS = [
  { value: "react", label: "React" },
  { value: "ts", label: "TypeScript" },
  { value: "node", label: "Node.js" },
  { value: "css", label: "CSS" },
];

await describe("MultiSelect", async () => {
  await it("supports select all, overflow +N collapse, chip removal, and clear", () => {
    const snapshots: Array<readonly string[]> = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, {
          options: TAG_OPTIONS,
          maxVisibleChips: 2,
          testId: "tags-multi",
          onChange: (next: readonly string[]) => {
            snapshots.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("tags-multi-trigger");
      act(() => {
        trigger.click();
      });

      const selectAll = tree.getByTestId("tags-multi-select-all");
      act(() => {
        selectAll.click();
      });

      // 4 selected with maxVisibleChips=2 => "+2" overflow badge
      const overflow = tree.getByTestId("tags-multi-overflow");
      assert.equal(overflow.textContent, "+2");

      // Remove first visible chip ("react")
      const removeReact = tree.getByTestId("tags-multi-chip-remove-react");
      act(() => {
        removeReact.click();
      });
      assert.equal(tree.getByTestId("tags-multi-overflow").textContent, "+1");

      // Clear all
      const clear = tree.getByTestId("tags-multi-clear");
      act(() => {
        clear.click();
      });
      assert.deepEqual(snapshots.at(-1), []);
    } finally {
      tree.unmount();
    }
  });

  await it("renders inline chips and overflow in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(MultiSelect, {
          options: TAG_OPTIONS,
          value: ["react", "ts", "node"],
          maxVisibleChips: 2,
        }),
      ),
    );
    assert.ok(html.includes("React"));
    assert.ok(html.includes("TypeScript"));
    assert.ok(html.includes("+1"));
  });
});
