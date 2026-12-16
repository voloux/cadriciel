import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { EmptyState } from "../../../../dist/components/empty-state/index.js";

await describe("EmptyState", async () => {
  await it("renders title, description, icon, and primary/secondary actions", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(EmptyState, {
          testId: "zero-projects",
          title: "No projects yet",
          description: "Create your first workspace to get started.",
          icon: createElement("span", null, "+"),
          primaryAction: createElement("button", { type: "button" }, "New project"),
          secondaryAction: createElement("button", { type: "button" }, "Import"),
        }),
      ),
    );

    try {
      const node = view.getByTestId("zero-projects");
      assert.equal(node.getAttribute("role"), "region");
      // The region is named by its visible title unless an explicit label is passed.
      const labelledBy = node.getAttribute("aria-labelledby") ?? "";
      assert.notEqual(labelledBy, "");
      assert.equal(
        view.container.ownerDocument.getElementById(labelledBy)?.textContent,
        "No projects yet",
      );
      assert.ok(node.textContent.includes("No projects yet"));
      assert.ok(node.textContent.includes("New project"));
      assert.ok(node.textContent.includes("Import"));
    } finally {
      view.unmount();
    }
  });

  await it("renders compact layout cleanly in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(EmptyState, { title: "No matches", compact: true }),
      ),
    );
    assert.ok(html.includes("No matches"));
  });
});
