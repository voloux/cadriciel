import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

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

  await it("tells the app when the file plays or stands still without being asked to", async () => {
    const reports: boolean[] = [];
    const draw = (playing: boolean | undefined): ReturnType<typeof createElement> =>
      createElement(AudioPrimitive, {
        playing,
        src: "https://example.com/a.mp4",
        testId: "player",
        onPlayChange: (next: boolean) => {
          reports.push(next);
        },
      });

    const tree = DomTestController.renderWeb(draw(false));
    try {
      const player = document.querySelector("audio");
      assert.ok(player !== null);
      tree.rerender(draw(true));
      tree.rerender(draw(false));
      tree.rerender(draw(true));
      assert.deepEqual(reports, [], "it does as the app says");

      // A key of a headset, while the app does not follow.
      player.pause();
      await player.play();
      player.pause();
      assert.deepEqual(reports, [false, true, false]);
      tree.rerender(draw(false));
      assert.equal(reports.length, 3, "the app has followed");

      const failWith = async (name: string): Promise<void> => {
        Object.defineProperty(player, "play", {
          configurable: true,
          value: async () => {
            await Promise.reject(new DOMException("", name));
          },
        });
        await act(async () => {
          tree.rerender(draw(true));
          await Promise.resolve();
        });
        tree.rerender(draw(false));
      };
      await failWith("AbortError");
      assert.equal(reports.length, 3, "another file or a pause came first");
      await failWith("NotAllowedError");
      await failWith("NotSupportedError");
      assert.deepEqual(reports.splice(3), [false, false], "it needs a press first, or has no file");
      Reflect.deleteProperty(player, "play");

      tree.rerender(draw(true));
      act(() => {
        player.dispatchEvent(new Event("error"));
      });
      assert.equal(player.paused, true, "nothing is left to play");
      assert.deepEqual(reports.splice(3), [false], "the file breaks off");
      tree.rerender(draw(false));

      tree.rerender(draw(undefined));
      await player.play();
      player.pause();
      assert.deepEqual(reports.splice(3), [true, false], "the app leaves it to the file");
    } finally {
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
