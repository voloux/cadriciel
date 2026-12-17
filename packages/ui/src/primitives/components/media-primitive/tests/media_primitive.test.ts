import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { MediaPrimitive } from "../../../../../dist/primitives/components/media-primitive/index.web.js";

await describe("MediaPrimitive", async () => {
  await it("renders semantic alt with objectFit and decorative mode with aria-hidden", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(MediaPrimitive, {
          src: "https://example.com/photo.jpg",
          alt: "Mountain landscape",
          width: 320,
          height: 180,
          objectFit: "cover",
          testId: "media-semantic",
        }),
        createElement(MediaPrimitive, {
          src: "https://example.com/pattern.png",
          alt: "Ignored",
          decorative: true,
          testId: "media-decorative",
        }),
      ),
    );

    try {
      const semantic = tree.getByTestId("media-semantic");
      assert.equal(semantic.tagName, "IMG");
      assert.equal(semantic.getAttribute("alt"), "Mountain landscape");
      assert.equal(semantic.style.objectFit, "cover");

      const decorative = tree.getByTestId("media-decorative");
      assert.equal(decorative.getAttribute("alt"), "");
      assert.equal(decorative.getAttribute("aria-hidden"), "true");
    } finally {
      tree.unmount();
    }
  });
});
