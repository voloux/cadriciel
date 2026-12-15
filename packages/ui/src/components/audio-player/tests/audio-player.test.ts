import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { AudioPlayer } from "../../../../dist/components/audio-player/index.js";

await describe("AudioPlayer", async () => {
  await it("toggles playback, cycles 1x/1.5x/2x rate, renders waveform SVG, and formats tabular time", () => {
    const rates: number[] = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(AudioPlayer, {
          src: "https://example.com/episode.mp3",
          title: "Design Systems Ep. 4",
          artist: "Voloux Studio",
          durationSec: 185,
          currentTimeSec: 45,
          waveform: [0.2, 0.8, 0.5, 0.9, 0.4, 0.6],
          onPlaybackRateChange: (r: number) => {
            rates.push(r);
          },
          testId: "podcast",
        }),
      ),
    );

    try {
      assert.equal(view.getByTestId("podcast-title").textContent, "Design Systems Ep. 4");
      assert.equal(view.getByTestId("podcast-artist").textContent, "Voloux Studio");
      assert.equal(view.getByTestId("podcast-time").textContent, "0:45 / 3:05");

      const svg = view.getByTestId("podcast-waveform-svg");
      assert.equal(svg.querySelectorAll("path").length, 6);

      const playBtn = view.getByTestId("podcast-play-toggle");
      assert.equal(playBtn.getAttribute("aria-pressed"), "false");
      act(() => {
        playBtn.click();
      });
      assert.equal(playBtn.getAttribute("aria-pressed"), "true");

      const rateBtn = view.getByTestId("podcast-rate");
      assert.equal(rateBtn.textContent, "1x");
      act(() => {
        rateBtn.click();
      });
      assert.equal(rateBtn.textContent, "1.5x");
      act(() => {
        rateBtn.click();
      });
      assert.equal(rateBtn.textContent, "2x");
      act(() => {
        rateBtn.click();
      });
      assert.equal(rateBtn.textContent, "1x");
      assert.deepEqual(rates, [1.5, 2, 1]);
    } finally {
      view.unmount();
    }
  });

  await it("renders compact variant in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(AudioPlayer, {
          src: "https://example.com/note.mp3",
          title: "Voice Memo",
          durationSec: 60,
          variant: "compact",
        }),
      ),
    );
    assert.ok(html.includes("Voice Memo"));
    assert.ok(html.includes("0:00 / 1:00"));
  });

  await it("supports volume slider, mute icon toggle, and elapsed/remaining time toggle", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(AudioPlayer, {
          src: "https://example.com/track.mp3",
          title: "Ambient Study",
          durationSec: 185,
          currentTimeSec: 45,
          testId: "aud",
        }),
      ),
    );

    try {
      const timeBtn = view.getByTestId("aud-time");
      assert.equal(timeBtn.textContent, "0:45 / 3:05");
      act(() => {
        timeBtn.click();
      });
      assert.equal(timeBtn.textContent, "-2:20 / 3:05");
      act(() => {
        timeBtn.click();
      });
      assert.equal(timeBtn.textContent, "0:45 / 3:05");

      const muteBtn = view.getByTestId("aud-mute-toggle");
      const initialIconHtml = muteBtn.innerHTML;
      act(() => {
        muteBtn.click();
      });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "true");
      assert.notEqual(muteBtn.innerHTML, initialIconHtml);

      const volumeSlider = view.getByTestId("aud-volume");
      assert.equal(volumeSlider.getAttribute("role"), "slider");
      assert.equal(volumeSlider.getAttribute("aria-valuenow"), "0");

      act(() => {
        volumeSlider.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
        );
      });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "false");
      assert.equal(volumeSlider.getAttribute("aria-valuenow"), "0.1");
    } finally {
      view.unmount();
    }
  });
});
