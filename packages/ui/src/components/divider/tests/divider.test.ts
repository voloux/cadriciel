import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Divider } from "../../../../dist/components/divider/index.js";

await describe("Divider", async () => {
  await it("renders a decorative horizontal hairline divider by default", () => {
    const view = renderWeb(
      createElement(VolouxProvider, null, createElement(Divider, { testId: "h-divider" })),
    );

    try {
      const el = view.getByTestId("h-divider");
      assert.equal(el.getAttribute("aria-hidden"), "true");
      assert.equal(el.getAttribute("role"), "none");
      assert.equal(el.style.borderTopWidth, "1px");
      assert.equal(el.style.borderStyle, "solid");
    } finally {
      view.unmount();
    }
  });

  await it("renders vertical dashed and labeled semantic separator variants", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          "div",
          null,
          createElement(Divider, {
            orientation: "vertical",
            variant: "dashed",
            decorative: false,
            ariaLabel: "Section break",
            testId: "v-divider",
          }),
          createElement(Divider, { label: "OR", testId: "labeled-divider" }),
          createElement(Divider, { testId: "plain-divider" }),
        ),
      ),
    );

    try {
      const vertical = view.getByTestId("v-divider");
      assert.equal(vertical.getAttribute("role"), "separator");
      assert.equal(vertical.getAttribute("aria-label"), "Section break");
      assert.equal(vertical.style.borderInlineStartWidth, "1px");
      assert.equal(vertical.style.borderStyle, "dashed");

      assert.equal(vertical.getAttribute("aria-orientation"), "vertical");

      const labeled = view.getByTestId("labeled-divider");
      assert.equal(labeled.getAttribute("role"), "separator");
      assert.equal(labeled.textContent, "OR");
      // Separator children are presentational: the visible label has to be the name.
      assert.equal(labeled.getAttribute("aria-label"), "OR");
      assert.equal(labeled.getAttribute("aria-orientation"), "horizontal");
      assert.equal(view.getByTestId("plain-divider").getAttribute("aria-orientation"), null);
    } finally {
      view.unmount();
    }
  });
});
