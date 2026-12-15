import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Spinner } from "../../../../dist/components/spinner/index.js";

await describe("Spinner", async () => {
  await it("renders ring and dots variants with status semantics", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          "div",
          null,
          createElement(Spinner, { testId: "ring-spinner", variant: "ring", ariaLabel: "Syncing" }),
          createElement(Spinner, { testId: "dots-spinner", variant: "dots", size: "lg" }),
        ),
      ),
    );

    try {
      const ring = view.getByTestId("ring-spinner");
      assert.equal(ring.getAttribute("role"), "status");
      assert.equal(ring.getAttribute("aria-label"), "Syncing");
      assert.equal(ring.querySelectorAll("svg").length, 1);

      const dots = view.getByTestId("dots-spinner");
      assert.equal(dots.getAttribute("role"), "status");
      assert.equal(dots.querySelectorAll("svg").length, 0);
    } finally {
      view.unmount();
    }
  });

  await it("renders cleanly in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Spinner, { tone: "info" }),
      ),
    );
    assert.ok(html.includes('role="status"'));
    assert.ok(html.includes('aria-label="Loading"'));
  });
});
