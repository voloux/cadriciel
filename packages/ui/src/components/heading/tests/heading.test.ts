import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Heading,
  HeadingController,
  HeadingModel,
  HeadingStyleResolver,
} from "../../../../dist/components/heading/index.js";

await describe("Heading", async () => {
  await it("maps semantic levels 1 through 6 to h1 through h6", () => {
    const levels = [1, 2, 3, 4, 5, 6] as const;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        ...levels.map((level) =>
          createElement(
            Heading,
            { key: `heading-${String(level)}`, level, testId: `h-${String(level)}` },
            `Level ${String(level)}`,
          ),
        ),
      ),
    );

    try {
      for (const level of levels) {
        const element = tree.getByTestId(`h-${String(level)}`);
        assert.equal(element.tagName, `H${String(level)}`);
        assert.equal(element.textContent, `Level ${String(level)}`);
      }
    } finally {
      tree.unmount();
    }
  });

  await it("renders anchor id and copy-link button when anchorId is provided", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(
          Heading,
          { level: 2, anchorId: "architecture", testId: "anchored-heading" },
          "Architecture",
        ),
      ),
    );

    try {
      const heading = tree.getByTestId("anchored-heading");
      assert.equal(heading.getAttribute("id"), "architecture");

      const anchorButton = tree.getByTestId("anchored-heading-anchor");
      assert.equal(anchorButton.tagName, "BUTTON");
      assert.equal(anchorButton.getAttribute("aria-label"), "Copy section link");
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Heading, { level: 1 }, "SSR Title"),
      ),
    );
    assert.ok(html.includes("<h1"));
    assert.ok(html.includes("SSR Title"));
  });

  await it("honors config.typography headingLetterSpacing and headingTransform while explicit style wins", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            typographyScale: { headingLetterSpacing: -0.04, headingTransform: "uppercase" },
          },
          scheme: "light",
        },
        createElement(Heading, { level: 1, testId: "styled-heading" }, "Display Title"),
        createElement(
          Heading,
          {
            level: 1,
            style: { letterSpacing: "0.02em", textTransform: "none" },
            testId: "override-heading",
          },
          "Override Title",
        ),
      ),
    );

    try {
      const styled = tree.getByTestId("styled-heading");
      assert.equal(styled.style.letterSpacing, "-0.04em");
      assert.equal(styled.style.textTransform, "uppercase");

      const override = tree.getByTestId("override-heading");
      assert.equal(override.style.letterSpacing, "0.02em");
      assert.equal(override.style.textTransform, "none");
    } finally {
      tree.unmount();
    }
  });

  await it("applies config.typography.weights to headings without clamping light or black weights", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            typographyScale: { weights: { bold: 300, semibold: 900 } },
          },
          scheme: "light",
        },
        createElement(Heading, { level: 1, testId: "light-heading" }, "Light display"),
        createElement(Heading, { level: 3, testId: "black-heading" }, "Black section"),
      ),
    );

    try {
      assert.equal(tree.getByTestId("light-heading").style.fontWeight, "300");
      assert.equal(tree.getByTestId("black-heading").style.fontWeight, "900");
    } finally {
      tree.unmount();
    }
  });

  await it("resolves heading tags and anchor interaction state via HeadingModel and HeadingController", () => {
    const model = new HeadingModel({
      level: 3,
      anchorId: "overview",
      systemReducedMotion: false,
      configReducedMotion: "system",
      durationScale: 1,
    });
    const controller = new HeadingController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().tag, "h3");
    assert.equal(controller.getState().hasAnchor, true);
    assert.equal(controller.getState().targetHref, "#overview");

    controller.setHeadingHovered(true);
    controller.setAnchorFocused(true);
    assert.equal(controller.getState().headingHovered, true);
    assert.equal(controller.getState().anchorFocused, true);
    assert.equal(typeof HeadingStyleResolver.resolve, "function");
  });
});
