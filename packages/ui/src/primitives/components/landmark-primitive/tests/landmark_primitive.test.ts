import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { LandmarkPrimitive } from "../../../../../dist/primitives/components/landmark-primitive/index.web.js";

await describe("LandmarkPrimitive", async () => {
  await it("renders default main landmark and custom semantic landmark tags with ARIA labels", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(LandmarkPrimitive, { testId: "default-landmark", id: "primary" }, "Content"),
        createElement(
          LandmarkPrimitive,
          { as: "nav", ariaLabel: "Main navigation", testId: "nav-landmark" },
          "Links",
        ),
        createElement(
          LandmarkPrimitive,
          { as: "aside", ariaLabelledBy: "sidebar-title", testId: "aside-landmark" },
          "Sidebar",
        ),
      ),
    );

    try {
      const main = tree.getByTestId("default-landmark");
      assert.equal(main.tagName, "MAIN");
      assert.equal(main.id, "primary");
      assert.equal(main.textContent, "Content");

      const nav = tree.getByTestId("nav-landmark");
      assert.equal(nav.tagName, "NAV");
      assert.equal(nav.getAttribute("aria-label"), "Main navigation");

      const aside = tree.getByTestId("aside-landmark");
      assert.equal(aside.tagName, "ASIDE");
      assert.equal(aside.getAttribute("aria-labelledby"), "sidebar-title");
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(LandmarkPrimitive, { as: "header", ariaLabel: "Top banner" }, "Header"),
    );
    assert.ok(html.includes("<header"));
    assert.ok(html.includes('aria-label="Top banner"'));
    assert.ok(html.includes("Header"));
  });
});
