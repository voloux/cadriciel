import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { VideoPlayer } from "../../../../dist/components/video-player/index.js";

await describe("VideoPlayer", async () => {
  await it("supports play/pause, 10s skip, mute, captions, rate cycle, and keyboard shortcuts", () => {
    const view = renderWeb(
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

      // Space toggles play
      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
      });
      assert.equal(playBtn.getAttribute("aria-pressed"), "true");

      // ArrowRight skips forward 10s
      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(view.getByTestId("player-time").textContent, "0:30 / 2:00");

      // ArrowLeft skips back 10s
      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      });
      assert.equal(view.getByTestId("player-time").textContent, "0:20 / 2:00");

      // M toggles mute
      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "m", bubbles: true }));
      });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "true");

      // Captions toggle
      act(() => {
        view.getByTestId("player-captions-toggle").click();
      });
      assert.ok(view.getByTestId("player-captions").textContent.includes("Captions enabled"));

      // Rate toggle cycles 1x -> 1.25x
      act(() => {
        view.getByTestId("player-rate-toggle").click();
      });
      assert.equal(view.getByTestId("player-rate-toggle").textContent, "1.25x");
    } finally {
      view.unmount();
    }
  });

  await it("renders title and poster in SSR", () => {
    const html = renderSsr(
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
    const view = renderWeb(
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

      // ArrowUp auto-unmutes and raises volume to 0.1
      act(() => {
        volumeSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
      });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "false");
      assert.equal(volumeSlider.getAttribute("aria-valuenow"), "0.1");

      // Fullscreen button is present
      const fsBtn = view.getByTestId("vid-fullscreen-toggle");
      assert.equal(fsBtn.getAttribute("aria-label"), "Enter fullscreen");
    } finally {
      view.unmount();
    }
  });
});
