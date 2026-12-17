import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Highlight,
  HighlightController,
  HighlightModel,
  HighlightStyleResolver,
  segmentHighlightText,
} from "../../../../dist/components/highlight/index.js";

await describe("Highlight", async () => {
  await it("renders multi-term mark runs and distinguishes activeMatchIndex", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Highlight, {
          text: "Voloux surface tokens power Voloux typography.",
          queries: ["voloux", "tokens"],
          activeMatchIndex: 1,
          tone: "brand",
          testId: "search-highlight",
        }),
      ),
    );

    try {
      const root = tree.getByTestId("search-highlight");
      const marks = root.querySelectorAll("mark");
      assert.equal(marks.length, 3);
      assert.equal(marks[0]?.textContent, "Voloux");
      assert.equal(marks[1]?.textContent, "tokens");
      assert.equal(marks[2]?.textContent, "Voloux");

      const activeMark = tree.getByTestId("search-highlight-match-1");
      const inactiveMark = tree.getByTestId("search-highlight-match-0");
      assert.equal(activeMark.style.fontWeight, "600");
      assert.notEqual(activeMark.style.backgroundColor, inactiveMark.style.backgroundColor);
    } finally {
      tree.unmount();
    }
  });

  await it("respects caseSensitive option", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(Highlight, {
          text: "Alpha alpha ALPHA",
          queries: ["alpha"],
          caseSensitive: true,
          testId: "case-highlight",
        }),
      ),
    );

    try {
      const root = tree.getByTestId("case-highlight");
      const marks = root.querySelectorAll("mark");
      assert.equal(marks.length, 1);
      assert.equal(marks[0]?.textContent, "alpha");
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Highlight, { text: "Search match test", queries: ["match"] }),
      ),
    );
    assert.ok(html.includes("<mark"));
    assert.ok(html.includes("match"));
  });

  await it("manages highlight options and segmentation via HighlightModel and HighlightController", () => {
    const model = new HighlightModel({
      tone: "brand",
      caseSensitive: true,
      systemReducedMotion: false,
      configReducedMotion: "system",
    });
    const controller = new HighlightController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().tone, "brand");
    assert.equal(controller.getState().caseSensitive, true);

    const segments = HighlightController.segmentText("Alpha alpha", ["alpha"], true);
    assert.equal(segments.filter((segment) => segment.isMatch).length, 1);
    assert.equal(typeof segmentHighlightText, "function");
    assert.equal(typeof HighlightStyleResolver.resolve, "function");
  });
});
