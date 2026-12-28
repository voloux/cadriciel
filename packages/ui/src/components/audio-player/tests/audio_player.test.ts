import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useLayoutEffect } from "react";

import { DomTestController } from "@voloux/test-utils";
import { MediaPlaybackController, MediaPlaybackModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  AudioPlayer,
  AudioPlayerController,
  AudioPlayerModel,
  AudioPlayerStyleResolver,
} from "../../../../dist/components/audio-player/index.js";

import type { ReactElement } from "react";

import type { AudioPlayerProps } from "@voloux/ui/media";

function press(target: Element, init: KeyboardEventInit): void {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }),
    );
  });
}

interface PlaylistProps {
  /** Safari does not report that another file is at its beginning. */
  readonly isSafari: boolean;
  readonly track: string;
  readonly player?: Partial<AudioPlayerProps>;
}

/** A page with one player for all tracks, whose browser reports the time before effects run. */
function usePlaylist({ isSafari, track, player }: PlaylistProps): ReactElement {
  useLayoutEffect(() => {
    if (!isSafari) {
      document.querySelector("audio")?.dispatchEvent(new Event("timeupdate"));
    }
  }, [isSafari, track]);
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated" } },
    createElement(AudioPlayer, {
      durationSec: 200,
      src: `https://example.com/${track}.mp3`,
      testId: "list",
      title: track,
      ...player,
    }),
  );
}

/** Goes to the beginning with another file, as the media elements of browsers do. */
function rewindWithFiles(element: HTMLElement): void {
  const setAttribute = element.setAttribute.bind(element);
  Object.defineProperty(element, "setAttribute", {
    value: (name: string, value: string) => {
      setAttribute(name, value);
      if (name === "src") {
        Reflect.set(element, "currentTime", 0);
      }
    },
  });
}

await describe("AudioPlayer", async () => {
  await it("toggles playback, cycles 1x/1.5x/2x rate, renders waveform SVG, and formats tabular time", () => {
    const rates: number[] = [];

    const view = DomTestController.renderWeb(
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
    const html = DomTestController.renderSsr(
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
    const view = DomTestController.renderWeb(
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

  await it("activates a focused control once per key press and resets when the track ends", () => {
    const playChanges: boolean[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(AudioPlayer, {
          src: "https://example.com/track.mp3",
          title: "Keys",
          durationSec: 100,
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
      const rateBtn = view.getByTestId("keys-rate");
      const muteBtn = view.getByTestId("keys-mute-toggle");

      press(playBtn, { key: " " });
      assert.equal(playBtn.getAttribute("aria-pressed"), "true");
      assert.deepEqual(playChanges, [true]);

      press(rateBtn, { key: " " });
      assert.equal(rateBtn.textContent, "1.5x");
      assert.equal(playBtn.getAttribute("aria-pressed"), "true");

      press(root, { key: "k" });
      assert.equal(playBtn.getAttribute("aria-pressed"), "false");
      press(root, { key: " " });
      assert.equal(playBtn.getAttribute("aria-pressed"), "true");

      press(root, { key: "m", ctrlKey: true });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "false");
      press(root, { key: "m" });
      assert.equal(muteBtn.getAttribute("aria-pressed"), "true");

      act(() => {
        view.getByTestId("keys-audio").dispatchEvent(new Event("ended"));
      });
      assert.equal(playBtn.getAttribute("aria-pressed"), "false");
      assert.deepEqual(playChanges, [true, false, true, false]);
    } finally {
      view.unmount();
    }
  });

  await it("keeps the clock running from a currentTimeSec starting point and follows later prop changes", () => {
    const seeks: number[] = [];
    const renderPlayer = (currentTimeSec: number): ReturnType<typeof createElement> =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(AudioPlayer, {
          src: "https://example.com/track.mp3",
          title: "Resume",
          durationSec: 200,
          currentTimeSec,
          onSeek: (seconds: number) => {
            seeks.push(seconds);
          },
          testId: "resume",
        }),
      );

    const view = DomTestController.renderWeb(renderPlayer(50));

    try {
      const timeBtn = view.getByTestId("resume-time");
      const waveform = view.getByTestId("resume-waveform");
      assert.equal(timeBtn.textContent, "0:50 / 3:20");

      const audio = view.getByTestId("resume-audio");
      Object.defineProperty(audio, "currentTime", {
        configurable: true,
        value: 61,
        writable: true,
      });
      act(() => {
        audio.dispatchEvent(new Event("timeupdate"));
      });
      assert.equal(timeBtn.textContent, "1:01 / 3:20");

      act(() => {
        waveform.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(timeBtn.textContent, "1:06 / 3:20");
      assert.equal(waveform.getAttribute("aria-valuenow"), "66");
      assert.deepEqual(seeks, [66]);

      view.rerender(renderPlayer(120));
      assert.equal(timeBtn.textContent, "2:00 / 3:20");
    } finally {
      view.unmount();
    }
  });

  await it("starts another file at its beginning, or at the time that comes with it", () => {
    for (const isSafari of [true, false]) {
      const playChanges: boolean[] = [];
      const draw = (track: string, player?: Partial<AudioPlayerProps>): ReactElement =>
        createElement(usePlaylist, {
          isSafari,
          track,
          player: {
            onPlayChange: (next: boolean) => {
              playChanges.push(next);
            },
            ...player,
          },
        });
      const view = DomTestController.renderWeb(draw("first", { currentTimeSec: 150 }));
      try {
        const audio = view.getByTestId("list-audio");
        rewindWithFiles(audio);
        const readTimes = (): readonly unknown[] => [
          Reflect.get(audio, "currentTime"),
          view.getByTestId("list-time").textContent,
        ];
        press(view.getByTestId("list"), { key: " " });
        assert.deepEqual(readTimes(), [150, "2:30 / 3:20"]);

        view.rerender(draw("short", { currentTimeSec: 150, durationSec: 70 }));
        assert.deepEqual(readTimes(), [0, "0:00 / 1:10"]);
        view.rerender(draw("resumed", { currentTimeSec: 40 }));
        assert.deepEqual(readTimes(), [40, "0:40 / 3:20"]);
        view.rerender(draw("last", { currentTimeSec: 40 }));
        assert.deepEqual(readTimes(), [0, "0:00 / 3:20"]);

        assert.equal(Reflect.get(audio, "paused"), false, "it goes on playing");
        assert.deepEqual(playChanges, [true]);
      } finally {
        view.unmount();
      }
    }
  });

  await it("follows a playback that stops or starts without its button, and reports it once", async () => {
    const playChanges: boolean[] = [];
    const view = DomTestController.renderWeb(
      createElement(usePlaylist, {
        isSafari: false,
        track: "first",
        player: {
          onPlayChange: (next: boolean) => {
            playChanges.push(next);
          },
        },
      }),
    );
    try {
      const audio = document.querySelector("audio");
      const button = view.getByTestId("list-play-toggle");
      assert.ok(audio !== null);
      act(() => {
        audio.dispatchEvent(new Event("ended"));
      });
      assert.deepEqual(playChanges, [], "someone moved the paused file to its end");

      act(() => {
        button.click();
      });
      // A phone call.
      act(() => {
        audio.pause();
      });
      assert.equal(button.getAttribute("aria-label"), "Play first");
      act(() => {
        button.click();
      });
      assert.equal(audio.paused, false, "one press is enough to go on");

      // At its end, a file stops first.
      act(() => {
        audio.pause();
        audio.dispatchEvent(new Event("ended"));
      });
      assert.equal(button.getAttribute("aria-label"), "Play first");
      await act(async () => {
        await audio.play();
      });
      assert.equal(button.getAttribute("aria-label"), "Pause first");
      assert.deepEqual(playChanges, [true, false, true, false, true]);
    } finally {
      view.unmount();
    }
  });

  await it("mirrors scrubbing, volume and the waveform in RTL and draws the configured focus ring", () => {
    const seeks: number[] = [];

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
        createElement(AudioPlayer, {
          src: "https://example.com/track.mp3",
          title: "RTL",
          durationSec: 100,
          waveform: [0.2, 0.8, 0.5, 0.9],
          onSeek: (seconds: number) => {
            seeks.push(seconds);
          },
          testId: "rtl",
        }),
      ),
    );

    try {
      const waveform = view.getByTestId("rtl-waveform");
      const volume = view.getByTestId("rtl-volume");
      const rect = { left: 0, top: 0, right: 200, bottom: 20, width: 200, height: 20, x: 0, y: 0 };
      for (const el of [waveform, volume]) {
        Object.defineProperty(el, "getBoundingClientRect", {
          configurable: true,
          value: () => ({ ...rect, toJSON: () => rect }),
        });
      }

      act(() => {
        waveform.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 50 }));
        waveform.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, clientX: 50 }));
        waveform.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: 50 }));
      });
      assert.equal(waveform.getAttribute("aria-valuenow"), "75");
      assert.deepEqual(seeks, [75]);

      act(() => {
        volume.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, clientX: 150 }));
        volume.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, clientX: 150 }));
      });
      assert.equal(volume.getAttribute("aria-valuenow"), "0.25");

      const bars = view.getByTestId("rtl-waveform-svg").querySelectorAll("path");
      const firstX = Number((bars[0]?.getAttribute("d") ?? "").split(" ")[1]);
      const lastX = Number((bars[3]?.getAttribute("d") ?? "").split(" ")[1]);
      assert.ok(firstX > lastX);

      act(() => {
        view.getByTestId("rtl-time").click();
      });
      assert.match(view.getByTestId("rtl-time").textContent, /^\u2066-\d:\d\d\u2069 \/ 1:40$/u);

      act(() => {
        waveform.focus();
      });
      assert.ok(waveform.style.boxShadow.startsWith("0 0 0 3px"));
      act(() => {
        volume.focus();
      });
      assert.ok(volume.style.boxShadow.startsWith("0 0 0 3px"));
      assert.equal(waveform.style.boxShadow, "");
    } finally {
      view.unmount();
    }
  });

  await it("extends MediaPlaybackModel and MediaPlaybackController", () => {
    const model = new AudioPlayerModel({
      durationSec: 120,
      currentTimeSec: 10,
      variant: "expanded",
      playbackRate: 1,
      reducedMotion: false,
      isRtl: false,
    });
    const controller = new AudioPlayerController(model);
    assert.ok(model instanceof MediaPlaybackModel);
    assert.ok(controller instanceof MediaPlaybackController);
    controller.togglePlayWithCallback();
    assert.equal(controller.getState().playing, true);
    controller.seekTo(30);
    assert.equal(controller.getState().currentTime, 30);
    controller.cycleRate();
    assert.equal(controller.getState().playbackRate, 1.5);
    assert.equal(typeof AudioPlayerStyleResolver.resolve, "function");
  });
});
