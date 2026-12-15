import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { AspectRatio } from "../../../../dist/components/aspect-ratio/index.js";
import { Surface } from "../../../../dist/components/surface/index.js";

await describe("AspectRatio", async () => {
  await it("locks aspect ratio with safe overflow clipping and token radius", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          AspectRatio,
          { ratio: 4 / 3, radius: "md", testId: "media-frame" },
          createElement("div", null, "Media"),
        ),
      ),
    );

    try {
      const el = view.getByTestId("media-frame");
      assert.equal(el.style.overflow, "hidden");
      assert.ok(el.style.aspectRatio.length > 0);
      assert.ok(el.style.borderRadius.length > 0);
    } finally {
      view.unmount();
    }
  });

  await it("inherits concentric radius from a parent Surface", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Surface,
          { radius: 24, padding: 8 },
          createElement(
            AspectRatio,
            { ratio: 1, testId: "nested-frame" },
            createElement("div", null, "Square"),
          ),
        ),
      ),
    );

    try {
      const el = view.getByTestId("nested-frame");
      assert.equal(el.style.borderRadius, "16px");
    } finally {
      view.unmount();
    }
  });
});
