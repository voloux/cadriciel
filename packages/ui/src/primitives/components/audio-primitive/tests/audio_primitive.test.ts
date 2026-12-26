import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  AudioPrimitive,
  AudioPrimitiveController,
} from "../../../../../dist/primitives/components/audio-primitive/index.web.js";

await describe("AudioPrimitive", async () => {
  await it("renders audio element with src, loop, preload, ariaLabel, and captions track", () => {
    const tree = DomTestController.renderWeb(
      createElement(AudioPrimitive, {
        src: "https://example.com/audio.mp3",
        loop: true,
        muted: true,
        preload: "metadata",
        ariaLabel: "Podcast episode",
        testId: "audio-el",
      }),
    );

    try {
      const audio = tree.getByTestId("audio-el");
      assert.equal(audio.tagName, "AUDIO");
      assert.equal(audio.getAttribute("src"), "https://example.com/audio.mp3");
      assert.equal(audio.getAttribute("aria-label"), "Podcast episode");
      assert.equal(audio.getAttribute("preload"), "metadata");
      assert.equal(audio.hasAttribute("loop"), true);
      assert.equal(audio.querySelectorAll("track").length, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("reports a length that is known before it listens, and keeps its rate for other files", () => {
    const durations: number[] = [];
    const tree = DomTestController.renderWeb(createElement("div"));
    const prototype = Reflect.getPrototypeOf(document.createElement("audio"));
    assert.ok(prototype !== null);
    Object.defineProperty(prototype, "duration", { configurable: true, get: () => 5 });
    try {
      tree.rerender(
        createElement(AudioPrimitive, {
          src: "https://example.com/audio.mp4",
          playbackRate: 1.5,
          testId: "player",
          onDurationChange: (seconds: number) => {
            durations.push(seconds);
          },
        }),
      );
      assert.deepEqual(durations, [5]);
      const player = tree.getByTestId("player");
      assert.equal(Reflect.get(player, "defaultPlaybackRate"), 1.5, "the rate of the next file");
    } finally {
      Reflect.deleteProperty(prototype, "duration");
      tree.unmount();
    }
  });

  await it("clamps volume and evaluates seek threshold via AudioPrimitiveController", () => {
    assert.equal(AudioPrimitiveController.clampVolume(-0.5), 0);
    assert.equal(AudioPrimitiveController.clampVolume(1.5), 1);
    assert.equal(AudioPrimitiveController.clampVolume(0.6), 0.6);
    assert.equal(AudioPrimitiveController.shouldSeek(10, 10.1), false);
    assert.equal(AudioPrimitiveController.shouldSeek(10, 12), true);
  });
});
