import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  VideoPrimitive,
  VideoPrimitiveController,
} from "../../../../../dist/primitives/components/video-primitive/index.web.js";

await describe("VideoPrimitive", async () => {
  await it("renders video element with src, poster, captions track, and ARIA attributes", () => {
    const tree = DomTestController.renderWeb(
      createElement(VideoPrimitive, {
        src: "https://example.com/video.mp4",
        poster: "https://example.com/poster.jpg",
        captionsSrc: "https://example.com/captions.vtt",
        captionsLabel: "English",
        captionsLang: "en",
        ariaLabel: "Product demo",
        loop: true,
        testId: "video-el",
      }),
    );

    try {
      const video = tree.getByTestId("video-el");
      assert.equal(video.tagName, "VIDEO");
      assert.equal(video.getAttribute("src"), "https://example.com/video.mp4");
      assert.equal(video.getAttribute("poster"), "https://example.com/poster.jpg");
      assert.equal(video.getAttribute("aria-label"), "Product demo");
      assert.equal(video.hasAttribute("loop"), true);

      const tracks = video.querySelectorAll("track");
      assert.equal(tracks.length, 1);
      assert.equal(tracks.item(0).getAttribute("src"), "https://example.com/captions.vtt");
      assert.equal(tracks.item(0).getAttribute("label"), "English");
      assert.equal(tracks.item(0).getAttribute("srclang"), "en");
    } finally {
      tree.unmount();
    }
  });

  await it("clamps volume and evaluates seek threshold via VideoPrimitiveController", () => {
    assert.equal(VideoPrimitiveController.clampVolume(-1), 0);
    assert.equal(VideoPrimitiveController.clampVolume(2), 1);
    assert.equal(VideoPrimitiveController.shouldSeek(4, 4.1), false);
    assert.equal(VideoPrimitiveController.shouldSeek(4, 8), true);
  });
});
