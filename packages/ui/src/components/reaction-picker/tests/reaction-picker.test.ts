import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { ReactionPicker } from "../../../../dist/components/reaction-picker/index.js";

const SAMPLE_REACTIONS = [
  { id: "thumbs-up", emoji: "👍", label: "Like", count: 4 },
  { id: "heart", emoji: "❤️", label: "Love", count: 2 },
  { id: "rocket", emoji: "🚀", label: "Launch", count: 1 },
];

await describe("ReactionPicker", async () => {
  await it("toggles reactions, updates pill counts, and opens expandable grid", () => {
    const toggled: Array<readonly [string, boolean]> = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ReactionPicker, {
          reactions: SAMPLE_REACTIONS,
          defaultSelectedIds: ["heart"],
          expandable: true,
          testId: "msg-reactions",
          onToggleReaction: (reactionId: string, selected: boolean) => {
            toggled.push([reactionId, selected]);
          },
        }),
      ),
    );

    try {
      const thumbsPill = view.getByTestId("msg-reactions-pill-thumbs-up");
      assert.equal(thumbsPill.getAttribute("aria-pressed"), "false");
      assert.ok(thumbsPill.textContent.includes("4"));

      act(() => {
        thumbsPill.click();
      });
      assert.equal(thumbsPill.getAttribute("aria-pressed"), "true");
      assert.ok(thumbsPill.textContent.includes("5"));
      assert.deepEqual(toggled, [["thumbs-up", true]]);

      const expandBtn = view.getByTestId("msg-reactions-expand");
      assert.equal(expandBtn.getAttribute("aria-expanded"), "false");

      act(() => {
        expandBtn.click();
      });
      assert.equal(expandBtn.getAttribute("aria-expanded"), "true");

      const gridItem = document.body.querySelector<HTMLElement>(
        '[data-testid="msg-reactions-grid-item-rocket"]',
      );
      assert.ok(gridItem !== null);
      act(() => {
        gridItem.click();
      });
      assert.deepEqual(toggled, [
        ["thumbs-up", true],
        ["rocket", true],
      ]);
    } finally {
      view.unmount();
    }
  });

  await it("renders reaction pills in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(ReactionPicker, { reactions: SAMPLE_REACTIONS, selectedIds: ["thumbs-up"] }),
      ),
    );
    assert.ok(html.includes('aria-pressed="true"'));
    assert.ok(html.includes("👍"));
  });
});
