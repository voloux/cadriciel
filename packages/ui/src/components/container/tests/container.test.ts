import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Container } from "../../../../dist/components/container/index.js";

await describe("Container", async () => {
  await it("applies configured breakpoint maxWidth, centering, and token horizontal gutters", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Container,
          { maxWidth: "md", padding: "6", safeArea: false, testId: "page-container" },
          "Workspace",
        ),
      ),
    );

    try {
      const el = view.getByTestId("page-container");
      assert.equal(el.style.width, "100%");
      assert.equal(el.style.maxWidth, "768px");
      assert.equal(el.style.marginInline, "auto");
      assert.ok(el.style.paddingInline.length > 0);
      assert.equal(el.textContent, "Workspace");
    } finally {
      view.unmount();
    }
  });

  await it("supports full width, uncentered alignment, and safeArea wrapper", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Container,
          { maxWidth: "full", centered: false, safeArea: true, testId: "full-container" },
          "Full",
        ),
      ),
    );

    try {
      const safe = view.getByTestId("full-container-safe-area");
      const el = view.getByTestId("full-container");
      assert.equal(safe.tagName.length > 0, true);
      assert.equal(el.style.maxWidth, "100%");
      assert.equal(el.style.marginInline, "");
    } finally {
      view.unmount();
    }
  });
});
