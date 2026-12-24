import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import {
  MediaPrimitive,
  MediaPrimitiveController,
} from "../../../../../dist/primitives/components/media-primitive/index.web.js";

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

  await it("takes the size of the file on React Native, where images have none of their own", () => {
    const photo = { width: 1200, height: 800 };
    const resolve = MediaPrimitiveController.resolveNaturalSizeStyle;
    assert.equal(MediaPrimitiveController.needsNaturalSize({}), true);
    assert.equal(MediaPrimitiveController.needsNaturalSize({ width: "100%" }), true);
    assert.equal(MediaPrimitiveController.needsNaturalSize({ width: 40, height: 40 }), false);
    assert.equal(MediaPrimitiveController.needsNaturalSize({ width: 40, aspectRatio: 1 }), false);
    assert.equal(MediaPrimitiveController.needsNaturalSize({ flex: 1 }), false);
    assert.deepEqual(resolve(photo, {}), { width: 1200, aspectRatio: 1.5 });
    assert.deepEqual(resolve(photo, { height: 200 }), { aspectRatio: 1.5 });
    assert.deepEqual(resolve(photo, { maxWidth: 300 }), { width: 300, aspectRatio: 1.5 });
    assert.deepEqual(resolve(photo, { maxWidth: 900, maxHeight: 400 }), {
      width: 600,
      aspectRatio: 1.5,
    });
    assert.deepEqual(resolve({ width: 0, height: 0 }, {}), {});
  });
});
