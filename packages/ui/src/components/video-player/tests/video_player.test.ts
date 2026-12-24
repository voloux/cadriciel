import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { MediaPlaybackController, MediaPlaybackModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  VideoPlayer,
  VideoPlayerController,
  VideoPlayerModel,
  VideoPlayerStyleResolver,
} from "../../../../dist/components/video-player/index.js";

function press(target: Element, init: KeyboardEventInit): void {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }),
    );
  });
}

await describe("VideoPlayer", async () => {
  await it("supports play/pause, 10s skip, mute, captions, rate cycle, and keyboard shortcuts", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(VideoPlayer, {
          src: "https://example.com/demo.mp4",
          poster: "https://example.com/poster.jpg",
          title: "Product Walkthrough",
          durationSec: 120,
          initialTimeSec: 20,
          testId: "player",
        }),
      ),
    );

    try {
      const root = view.getByTestId("player");
      const playBtn = view.getByTestId("player-play-toggle");
      const muteBtn = view.getByTestId("player-mute-toggle");

      assert.equal(playBtn.getAttribute("aria-pressed"), "false");
      assert.equal(view.getByTestId("player-time").textContent, "0:20 / 2:00");

      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
      });
      assert.equal(playBtn.getAttribute("aria-pressed"), "true");

      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(view.getByTestId("player-time").textContent, "0:30 / 2:00");

      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      });
      assert.equal(view.getByTestId("player-time").textContent, "0:20 / 2:00");

      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "m", bubbles: true }));
      });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "true");

      act(() => {
        view.getByTestId("player-captions-toggle").click();
      });
      assert.ok(view.getByTestId("player-captions").textContent.includes("Captions enabled"));

      act(() => {
        view.getByTestId("player-rate-toggle").click();
      });
      assert.equal(view.getByTestId("player-rate-toggle").textContent, "1.25x");
    } finally {
      view.unmount();
    }
  });

  await it("renders title and poster in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(VideoPlayer, {
          src: "https://example.com/clip.mp4",
          poster: "https://example.com/poster.jpg",
          title: "Launch Reel",
          durationSec: 90,
        }),
      ),
    );
    assert.ok(html.includes("Launch Reel"));
    assert.ok(html.includes("0:00 / 1:30"));
  });

  await it("supports volume slider keyboard adjustment, mute icon toggle, and elapsed/remaining time toggle", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(VideoPlayer, {
          src: "https://example.com/demo.mp4",
          durationSec: 120,
          initialTimeSec: 72,
          testId: "vid",
        }),
      ),
    );

    try {
      const timeBtn = view.getByTestId("vid-time");
      assert.equal(timeBtn.textContent, "1:12 / 2:00");
      act(() => {
        timeBtn.click();
      });
      assert.equal(timeBtn.textContent, "-0:48 / 2:00");
      act(() => {
        timeBtn.click();
      });
      assert.equal(timeBtn.textContent, "1:12 / 2:00");

      const muteBtn = view.getByTestId("vid-mute-toggle");
      const initialIconHtml = muteBtn.innerHTML;
      act(() => {
        muteBtn.click();
      });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "true");
      assert.notEqual(muteBtn.innerHTML, initialIconHtml);

      const volumeSlider = view.getByTestId("vid-volume");
      assert.equal(volumeSlider.getAttribute("role"), "slider");
      assert.equal(volumeSlider.getAttribute("aria-valuenow"), "0");

      act(() => {
        volumeSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
      });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "false");
      assert.equal(volumeSlider.getAttribute("aria-valuenow"), "0.1");

      const fsBtn = view.getByTestId("vid-fullscreen-toggle");
      assert.equal(fsBtn.getAttribute("aria-label"), "Enter fullscreen");
    } finally {
      view.unmount();
    }
  });

  await it("activates a focused control once per key press, ignores modifier chords, and resets on ended", () => {
    const playChanges: boolean[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(VideoPlayer, {
          src: "https://example.com/demo.mp4",
          durationSec: 120,
          onPlayChange: (next: boolean) => {
            playChanges.push(next);
          },
          testId: "keys",
        }),
      ),
    );

    try {
      const root = view.getByTestId("keys");
      const playBtn = view.getByTestId("keys-play-toggle");
      const muteBtn = view.getByTestId("keys-mute-toggle");

      press(playBtn, { key: " " });
      assert.equal(playBtn.getAttribute("aria-pressed"), "true");
      assert.deepEqual(playChanges, [true]);

      press(muteBtn, { key: " " });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "true");
      assert.equal(playBtn.getAttribute("aria-pressed"), "true");

      press(root, { key: "m", ctrlKey: true });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "true");
      press(root, { key: "k", metaKey: true });
      assert.equal(playBtn.getAttribute("aria-pressed"), "true");

      press(root, { key: "k" });
      assert.equal(playBtn.getAttribute("aria-pressed"), "false");
      press(root, { key: "k" });
      assert.equal(playBtn.getAttribute("aria-pressed"), "true");

      act(() => {
        view.getByTestId("keys-video").dispatchEvent(new Event("ended"));
      });
      assert.equal(playBtn.getAttribute("aria-pressed"), "false");
      assert.deepEqual(playChanges, [true, false, true, false]);
    } finally {
      view.unmount();
    }
  });

  await it("reports playback progress, adopts the media duration, follows prop changes, and wires a captions track", () => {
    const times: number[] = [];
    const renderPlayer = (muted: boolean): ReturnType<typeof createElement> =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(VideoPlayer, {
          src: "https://example.com/long.mp4",
          muted,
          captionsEnabled: true,
          captionsSrc: "https://example.com/long.vtt",
          captionsLang: "de",
          onTimeChange: (seconds: number) => {
            times.push(seconds);
          },
          testId: "media",
        }),
      );

    const view = DomTestController.renderWeb(renderPlayer(false));

    try {
      const video = view.getByTestId("media-video");
      const timeBtn = view.getByTestId("media-time");
      assert.equal(timeBtn.textContent, "0:00 / 2:00");

      Object.defineProperty(video, "duration", { configurable: true, value: 600 });
      act(() => {
        video.dispatchEvent(new Event("durationchange"));
      });
      assert.equal(timeBtn.textContent, "0:00 / 10:00");

      Object.defineProperty(video, "currentTime", {
        configurable: true,
        value: 301.2,
        writable: true,
      });
      act(() => {
        video.dispatchEvent(new Event("timeupdate"));
      });
      act(() => {
        video.dispatchEvent(new Event("timeupdate"));
      });
      assert.equal(timeBtn.textContent, "5:01 / 10:00");
      assert.deepEqual(times, [301]);

      const track = video.querySelector("track");
      assert.equal(track?.getAttribute("src"), "https://example.com/long.vtt");
      assert.equal(track.getAttribute("srclang"), "de");
      assert.equal(view.container.querySelector('[data-testid="media-captions"]'), null);

      const muteBtn = view.getByTestId("media-mute-toggle");
      assert.equal(muteBtn.getAttribute("aria-pressed"), "false");
      view.rerender(renderPlayer(true));
      assert.equal(muteBtn.getAttribute("aria-pressed"), "true");
      view.rerender(renderPlayer(false));
      assert.equal(muteBtn.getAttribute("aria-pressed"), "false");
    } finally {
      view.unmount();
    }
  });

  await it("mirrors scrubbing in RTL, reports one seek per click, and draws the configured focus ring", () => {
    const times: number[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            layout: { direction: "rtl" },
            interaction: {
              focusRing: { width: 3, offset: 0, style: "solid", visibility: "always" },
            },
          },
        },
        createElement(VideoPlayer, {
          src: "https://example.com/demo.mp4",
          durationSec: 100,
          onTimeChange: (seconds: number) => {
            times.push(seconds);
          },
          testId: "rtl",
        }),
      ),
    );

    try {
      const scrub = view.getByTestId("rtl-scrub");
      const volume = view.getByTestId("rtl-volume");
      const rect = { left: 0, top: 0, right: 200, bottom: 16, width: 200, height: 16, x: 0, y: 0 };
      for (const el of [scrub, volume]) {
        Object.defineProperty(el, "getBoundingClientRect", {
          configurable: true,
          value: () => ({ ...rect, toJSON: () => rect }),
        });
      }

      act(() => {
        scrub.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 50 }));
        scrub.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, clientX: 50 }));
        scrub.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 50 }));
      });
      assert.equal(scrub.getAttribute("aria-valuenow"), "75");
      assert.deepEqual(times, [75]);

      act(() => {
        volume.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 150 }));
        volume.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, clientX: 150 }));
      });
      assert.equal(volume.getAttribute("aria-valuenow"), "0.25");

      act(() => {
        scrub.focus();
      });
      assert.ok(scrub.style.boxShadow.startsWith("0 0 0 3px"));
      act(() => {
        volume.focus();
      });
      assert.ok(volume.style.boxShadow.startsWith("0 0 0 3px"));
      assert.equal(scrub.style.boxShadow, "");
    } finally {
      view.unmount();
    }
  });

  await it("fills the screen in fullscreen, whatever size it has on the page", async () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(VideoPlayer, {
          src: "https://example.com/demo.mp4",
          style: { maxWidth: 480, borderRadius: 24 },
          testId: "screen",
        }),
      ),
    );

    try {
      const root = view.getByTestId("screen");
      const viewport = view.getByTestId("screen-viewport");
      const frame = viewport.parentElement;
      assert.ok(frame !== null);
      assert.equal(viewport.style.aspectRatio, "16 / 9");
      assert.equal(frame.style.maxWidth, "480px");

      let fullscreenElement: Element | null = null;
      Object.defineProperty(document, "fullscreenElement", {
        configurable: true,
        get: () => fullscreenElement,
      });
      Object.defineProperty(root, "requestFullscreen", {
        value: () => {
          fullscreenElement = root;
        },
      });
      const toggle = view.getByTestId("screen-fullscreen-toggle");
      await act(async () => {
        toggle.click();
        await Promise.resolve();
      });
      assert.equal(toggle.getAttribute("aria-label"), "Exit fullscreen");
      assert.equal(viewport.style.aspectRatio, "");
      assert.equal(frame.style.height, "100%");
      assert.equal(frame.style.maxWidth, "none");
      assert.equal(frame.style.borderRadius, "0px");
      assert.equal(view.getByTestId("screen-video").style.objectFit, "contain");

      // Escape leaves fullscreen without going through the button.
      fullscreenElement = null;
      act(() => {
        document.dispatchEvent(new Event("fullscreenchange"));
      });
      assert.equal(toggle.getAttribute("aria-label"), "Enter fullscreen");
      assert.equal(frame.style.maxWidth, "480px");
    } finally {
      view.unmount();
    }
  });

  await it("opens the video itself in fullscreen where only videos support it", () => {
    let entered = 0;
    const controller = new VideoPlayerController();
    const env = DomTestController.createDomEnv();
    try {
      const root = document.createElement("div");
      const video = document.createElement("video");
      root.append(video);
      Object.defineProperty(root, "requestFullscreen", { value: undefined });
      Object.defineProperty(video, "webkitEnterFullscreen", {
        value: () => {
          entered += 1;
        },
      });
      controller.setRootNode(root);
      controller.toggleFullscreen();
      assert.equal(entered, 1);
      assert.equal(controller.getState().isFullscreen, false);
    } finally {
      env.dispose();
    }
  });

  await it("extends MediaPlaybackModel and MediaPlaybackController", () => {
    const model = new VideoPlayerModel({
      durationSec: 180,
      initialTimeSec: 15,
      captionsEnabled: false,
      playbackRate: 1,
      muted: false,
      reducedMotion: false,
      isRtl: false,
    });
    const controller = new VideoPlayerController(model);
    assert.ok(model instanceof MediaPlaybackModel);
    assert.ok(controller instanceof MediaPlaybackController);
    controller.togglePlayWithCallback();
    assert.equal(controller.getState().playing, true);
    controller.seekTo(45);
    assert.equal(controller.getState().currentTime, 45);
    controller.cycleRate();
    assert.equal(controller.getState().playbackRate, 1.25);
    assert.equal(typeof VideoPlayerStyleResolver.resolve, "function");
  });
});
