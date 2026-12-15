import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { StructuralIcon } from "@voloux/primitives";
import { VolouxProvider } from "@voloux/surface";
import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";

import { FloatingActionButton } from "../../../../dist/components/floating-action-button/index.js";

await describe("FloatingActionButton", async () => {
  await it("expands speed-dial actions with scrim, fires action, and closes on Escape", () => {
    let createdNote = 0;
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FloatingActionButton, {
          icon: createElement(StructuralIcon, { name: "plus" }),
          label: "Create",
          extended: true,
          testId: "main-fab",
          actions: [
            {
              id: "note",
              label: "New note",
              icon: createElement(StructuralIcon, { name: "star" }),
              onPress: () => {
                createdNote += 1;
              },
            },
          ],
        }),
      ),
    );

    try {
      const fab = tree.getByTestId("main-fab");
      assert.equal(fab.getAttribute("aria-expanded"), "false");
      assert.ok(fab.textContent.includes("Create"));

      act(() => {
        fab.click();
      });
      assert.equal(fab.getAttribute("aria-expanded"), "true");
      assert.equal(tree.getByTestId("main-fab-scrim").getAttribute("aria-hidden"), "true");
      assert.equal(tree.getByTestId("main-fab-actions").getAttribute("role"), "menu");

      dispatchKey(fab, "Escape");
      assert.equal(fab.getAttribute("aria-expanded"), "false");

      act(() => {
        fab.click();
      });
      const noteAction = tree.getByTestId("main-fab-action-note");
      act(() => {
        noteAction.click();
      });
      assert.equal(createdNote, 1);
      assert.equal(fab.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("hides extended label when collapsed and supports SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(FloatingActionButton, {
          icon: createElement(StructuralIcon, { name: "plus" }),
          label: "Compose",
          extended: true,
          collapsed: true,
        }),
      ),
    );
    assert.ok(html.includes('aria-label="Compose"'));
    assert.equal(html.includes(">Compose<"), false);
  });
});
