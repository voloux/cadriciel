import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  VideoPrimitive,
  VideoPrimitiveController,
} from "../../../../../dist/primitives/components/video-primitive/index.web.js";

import type { VideoPrimitiveProps } from "@voloux/ui/primitives";

/** Tells its listeners about events, as the tracks of a video do. */
class Emitter {
  readonly #listeners = new Map<string, Set<() => void>>();

  addEventListener(type: string, listener: () => void): void {
    const listeners = this.#listeners.get(type) ?? new Set();
    this.#listeners.set(type, listeners.add(listener));
  }

  removeEventListener(type: string, listener: () => void): void {
    this.#listeners.get(type)?.delete(listener);
  }

  emit(type: string): void {
    for (const listener of this.#listeners.get(type) ?? []) {
      listener();
    }
  }

  countListeners(): number {
    return [...this.#listeners.values()].reduce((sum, listeners) => sum + listeners.size, 0);
  }
}

/** A track of captions, since the test DOM loads no files and plays nothing. */
class CaptionTrack extends Emitter {
  mode = "disabled";
  activeCues: readonly object[] = [];

  show(...texts: readonly string[]): void {
    this.activeCues = texts.map((text) => ({
      getCueAsHTML: (): DocumentFragment => {
        const fragment = document.createDocumentFragment();
        const voice = document.createElement("span");
        voice.textContent = text;
        fragment.append(voice);
        return fragment;
      },
    }));
    this.emit("cuechange");
  }
}

class CaptionTrackList extends Emitter {
  readonly #tracks: readonly CaptionTrack[];

  constructor(tracks: readonly CaptionTrack[]) {
    super();
    this.#tracks = tracks;
  }

  [Symbol.iterator](): Iterator<CaptionTrack> {
    return this.#tracks[Symbol.iterator]();
  }
}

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

  await it("reports a length that is known before it listens, and keeps its rate for other files", () => {
    const durations: number[] = [];
    const tree = DomTestController.renderWeb(createElement("div"));
    const prototype = Reflect.getPrototypeOf(document.createElement("video"));
    assert.ok(prototype !== null);
    Object.defineProperty(prototype, "duration", { configurable: true, get: () => 5 });
    try {
      tree.rerender(
        createElement(VideoPrimitive, {
          src: "https://example.com/video.mp4",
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
      assert.equal(player.getAttribute("tabindex"), "-1", "Firefox would stop at it with Tab");
    } finally {
      Reflect.deleteProperty(prototype, "duration");
      tree.unmount();
    }
  });

  await it("hands its captions to an app that asks for them, instead of drawing them", () => {
    const track = new CaptionTrack();
    const tracks = new CaptionTrackList([track]);
    const captions: string[] = [];
    const renderVideo = (props: VideoPrimitiveProps): ReturnType<typeof createElement> =>
      createElement(VideoPrimitive, {
        captionsEnabled: true,
        captionsSrc: "https://example.com/en.vtt",
        onCaptionChange: (text: string) => {
          captions.push(text);
        },
        testId: "video",
        ...props,
      });

    const tree = DomTestController.renderWeb(createElement("div"));
    const prototype = Reflect.getPrototypeOf(document.createElement("video"));
    assert.ok(prototype !== null);
    Object.defineProperty(prototype, "textTracks", { configurable: true, get: () => tracks });
    try {
      tree.rerender(renderVideo({}));
      const video = tree.getByTestId("video");
      assert.equal(video.querySelector("track")?.hasAttribute("default"), false);
      assert.equal(track.mode, "hidden");
      assert.deepEqual(captions, []);

      track.show("Welcome to the tour.\nIt takes a minute.");
      track.show("Welcome to the tour.\nIt takes a minute.");
      track.show(" Two voices ", "at once");
      track.show();
      assert.deepEqual(captions, [
        "Welcome to the tour.\nIt takes a minute.",
        "Two voices\nat once",
        "",
      ]);

      // Another file has other captions, also while the video stands still.
      track.show("Hello");
      track.activeCues = [];
      tree.rerender(renderVideo({ captionsSrc: "https://example.com/de.vtt" }));
      assert.deepEqual(captions.slice(3), ["Hello", ""]);

      // A browser may be set to always show captions.
      track.mode = "showing";
      tracks.emit("change");
      assert.equal(track.mode, "hidden");

      // The fullscreen of an iPhone shows nothing but the video.
      video.dispatchEvent(new Event("webkitbeginfullscreen"));
      tracks.emit("change");
      assert.equal(track.mode, "showing");
      video.dispatchEvent(new Event("webkitendfullscreen"));
      assert.equal(track.mode, "hidden");
      tree.rerender(renderVideo({ captionsEnabled: false }));
      video.dispatchEvent(new Event("webkitbeginfullscreen"));
      assert.equal(track.mode, "hidden");

      // Without the callback, the browser draws the captions.
      tree.rerender(renderVideo({ onCaptionChange: undefined }));
      assert.equal(track.mode, "showing");
      assert.equal(video.querySelector("track")?.hasAttribute("default"), true);
      assert.equal(track.countListeners() + tracks.countListeners(), 0);
    } finally {
      Reflect.deleteProperty(prototype, "textTracks");
      tree.unmount();
    }
  });

  await it("tells the app when the file plays or stands still without being asked to", async () => {
    const reports: boolean[] = [];
    const draw = (playing: boolean | undefined): ReturnType<typeof createElement> =>
      createElement(VideoPrimitive, {
        playing,
        src: "https://example.com/a.mp4",
        testId: "player",
        onPlayChange: (next: boolean) => {
          reports.push(next);
        },
      });

    const tree = DomTestController.renderWeb(draw(false));
    try {
      const player = document.querySelector("video");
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

  await it("clamps volume and evaluates seek threshold via VideoPrimitiveController", () => {
    assert.equal(VideoPrimitiveController.clampVolume(-1), 0);
    assert.equal(VideoPrimitiveController.clampVolume(2), 1);
    assert.equal(VideoPrimitiveController.shouldSeek(4, 4.1), false);
    assert.equal(VideoPrimitiveController.shouldSeek(4, 8), true);
  });
});
