import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useLayoutEffect } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { MediaPlaybackController, MediaPlaybackModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  formatMediaProgress,
  VideoLayoutResolver,
  VideoPlayer,
  VideoPlayerController,
  VideoPlayerModel,
  VideoPlayerStyleResolver,
} from "../../../../dist/components/video-player/index.js";

import type { ReactElement } from "react";

import type { PartialVolouxConfig } from "@voloux/ui/config";
import type { VideoPlayerProps } from "@voloux/ui/media";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

function press(target: Element, init: KeyboardEventInit): void {
  act(() => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }),
    );
  });
}

/** Renders a player on which every element is as wide as given, since the test DOM has no sizes. */
function renderAtWidth(
  width: number,
  props: Partial<VideoPlayerProps>,
): ReturnType<typeof DomTestController.renderWeb> {
  const view = DomTestController.renderWeb(createElement("div"));
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => ({ x: 0, y: 0, left: 0, top: 0, width, height: 40 }),
  });
  view.rerender(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(VideoPlayer, {
        src: "https://example.com/demo.mp4",
        title: "Keynote",
        durationSec: 245,
        testId: "sized",
        ...props,
      }),
    ),
  );
  return view;
}

/** A player with the captions of a file, and with those of the app if they are given. */
function renderFilm(captionText?: string): ReturnType<typeof createElement> {
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated" } },
    createElement(VideoPlayer, {
      src: "https://example.com/demo.mp4",
      captionsEnabled: true,
      captionsSrc: "https://example.com/en.vtt",
      captionText,
      testId: "film",
    }),
  );
}

interface PlaylistProps {
  /** Safari does not report that another file is at its beginning. */
  readonly isSafari: boolean;
  readonly film: string;
  readonly player?: Partial<VideoPlayerProps>;
}

/** A page with one player for all films, whose browser reports the time before effects run. */
function usePlaylist({ isSafari, film, player }: PlaylistProps): ReactElement {
  useLayoutEffect(() => {
    if (!isSafari) {
      document.querySelector("video")?.dispatchEvent(new Event("timeupdate"));
    }
  }, [isSafari, film]);
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated" } },
    createElement(VideoPlayer, {
      src: `https://example.com/${film}.mp4`,
      testId: "list",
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

function hasControl(view: ReturnType<typeof renderAtWidth>, name: string): boolean {
  return view.query(`[data-testid="sized-${name}"]`) !== null;
}

/** Which of its controls a player of this width shows. */
function readControls(width: number): readonly unknown[] {
  const view = renderAtWidth(width, {});
  try {
    return [
      hasControl(view, "skip-back") && hasControl(view, "skip-forward"),
      hasControl(view, "volume"),
      view.getByTestId("sized-time").textContent,
      hasControl(view, "rate-toggle"),
      ["play-toggle", "mute-toggle", "captions-toggle", "fullscreen-toggle"].every((name) =>
        hasControl(view, name),
      ),
    ];
  } finally {
    Reflect.deleteProperty(HTMLElement.prototype, "getBoundingClientRect");
    view.unmount();
  }
}

/** Whether a player of this width shows its title, and the size of its caption. */
function readTexts(width: number, props: Partial<VideoPlayerProps>): readonly unknown[] {
  const view = renderAtWidth(width, props);
  try {
    const caption = view.query('[data-testid="sized-captions"] > *');
    assert.ok(caption === null || caption instanceof HTMLElement);
    return [hasControl(view, "title"), caption?.style.fontSize];
  } finally {
    Reflect.deleteProperty(HTMLElement.prototype, "getBoundingClientRect");
    view.unmount();
  }
}

function compile(config: PartialVolouxConfig): CompiledTokenSet {
  return TokenCompilerController.compile(
    ConfigController.resolve({ preset: "elevated", ...config }),
  );
}

function hasRoomForAll(tokens: CompiledTokenSet, width: number, durationSec: number): boolean {
  return VideoLayoutResolver.resolve({ tokens, width, durationSec }).hasSkipAndVolume;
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

  await it("starts another file at its beginning, or at the time that comes with it", () => {
    for (const isSafari of [true, false]) {
      const reports: unknown[] = [];
      const report = (value: unknown): void => {
        reports.push(value);
      };
      const draw = (film: string, player: Partial<VideoPlayerProps>): ReactElement =>
        createElement(usePlaylist, {
          isSafari,
          film,
          player: { onPlayChange: report, onTimeChange: report, ...player },
        });
      const view = DomTestController.renderWeb(draw("first", { initialTimeSec: 90 }));
      try {
        const video = view.getByTestId("list-video");
        rewindWithFiles(video);
        const readTimes = (): readonly unknown[] => [
          Reflect.get(video, "currentTime"),
          view.getByTestId("list-time").textContent,
        ];
        press(view.getByTestId("list"), { key: " " });
        assert.deepEqual(readTimes(), [90, "1:30 / 2:00"]);

        view.rerender(draw("short", { durationSec: 70, initialTimeSec: 90 }));
        assert.deepEqual(readTimes(), [0, "0:00 / 1:10"]);
        view.rerender(draw("resumed", { initialTimeSec: 40 }));
        assert.deepEqual(readTimes(), [40, "0:40 / 2:00"]);
        view.rerender(draw("last", { initialTimeSec: 40 }));
        assert.deepEqual(readTimes(), [0, "0:00 / 2:00"]);
        view.rerender(draw("really last", { initialTimeSec: 40 }));

        assert.equal(Reflect.get(video, "paused"), false, "it goes on playing");
        assert.deepEqual(reports, [true, 0, 40, 0]);
      } finally {
        view.unmount();
      }
    }
  });

  await it("starts a long file late, also while its length is not known", () => {
    const view = DomTestController.renderWeb(
      createElement(usePlaylist, {
        isSafari: false,
        film: "first",
        player: { initialTimeSec: 300 },
      }),
    );
    try {
      const video = view.getByTestId("list-video");
      const time = view.getByTestId("list-time");
      rewindWithFiles(video);
      assert.equal(Reflect.get(video, "currentTime"), 300);
      assert.equal(time.textContent, "5:00 / 5:00");

      Object.defineProperty(video, "duration", { configurable: true, value: 400 });
      act(() => {
        video.dispatchEvent(new Event("durationchange"));
      });
      assert.equal(time.textContent, "5:00 / 6:40");
      view.rerender(
        createElement(usePlaylist, {
          isSafari: false,
          film: "longer",
          player: { initialTimeSec: 500 },
        }),
      );
      assert.equal(Reflect.get(video, "currentTime"), 500);
      assert.equal(time.textContent, "8:20 / 8:20");
    } finally {
      view.unmount();
    }
  });

  await it("follows a playback that stops or starts without its button, and reports it once", async () => {
    const playChanges: boolean[] = [];
    const view = DomTestController.renderWeb(
      createElement(usePlaylist, {
        isSafari: false,
        film: "first",
        player: {
          onPlayChange: (next: boolean) => {
            playChanges.push(next);
          },
        },
      }),
    );
    try {
      const video = document.querySelector("video");
      const button = view.getByTestId("list-play-toggle");
      assert.ok(video !== null);
      act(() => {
        video.dispatchEvent(new Event("ended"));
      });
      assert.deepEqual(playChanges, [], "someone moved the paused file to its end");

      act(() => {
        button.click();
      });
      // A phone call.
      act(() => {
        video.pause();
      });
      assert.equal(button.getAttribute("aria-label"), "Play video");
      act(() => {
        button.click();
      });
      assert.equal(video.paused, false, "one press is enough to go on");

      // At its end, a file stops first.
      act(() => {
        video.pause();
        video.dispatchEvent(new Event("ended"));
      });
      assert.equal(button.getAttribute("aria-label"), "Play video");
      await act(async () => {
        await video.play();
      });
      assert.equal(button.getAttribute("aria-label"), "Pause video");
      assert.deepEqual(playChanges, [true, false, true, false, true]);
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

  await it("waits with the fullscreen until an iPhone knows the size of the video", () => {
    let entered = 0;
    let attempts = 0;
    const env = DomTestController.createDomEnv();
    try {
      const root = document.createElement("div");
      const video = document.createElement("video");
      root.append(video);
      let readyState = 0;
      Object.defineProperty(root, "requestFullscreen", { value: undefined });
      Object.defineProperty(video, "readyState", { get: () => readyState });
      Object.defineProperty(video, "webkitEnterFullscreen", {
        value: () => {
          attempts += 1;
          if (readyState === 0) {
            throw new DOMException("The object is in an invalid state.", "InvalidStateError");
          }
          entered += 1;
        },
      });
      const controller = new VideoPlayerController();
      controller.setRootNode(root);
      controller.toggleFullscreen();
      assert.deepEqual([attempts, entered], [1, 0]);

      readyState = 1;
      video.dispatchEvent(new Event("loadedmetadata"));
      assert.deepEqual([attempts, entered], [2, 1]);
      video.dispatchEvent(new Event("loadedmetadata"));
      assert.equal(entered, 1, "another file does not open it again");
    } finally {
      env.dispose();
    }
  });

  await it("draws the captions of a file itself, above its controls", () => {
    let showCaption: (() => void) | undefined;
    let cue = "";
    const track = {
      mode: "disabled",
      get activeCues(): readonly object[] {
        return cue === "" ? [] : [{ getCueAsHTML: () => ({ textContent: cue }) }];
      },
      addEventListener: (_type: string, listener: () => void): void => {
        showCaption = listener;
      },
      removeEventListener: (): void => undefined,
    };
    const tracks = Object.assign([track], {
      addEventListener: (): void => undefined,
      removeEventListener: (): void => undefined,
    });

    const view = DomTestController.renderWeb(createElement("div"));
    const prototype = Reflect.getPrototypeOf(document.createElement("video"));
    assert.ok(prototype !== null);
    Object.defineProperty(prototype, "textTracks", { configurable: true, value: tracks });
    try {
      view.rerender(renderFilm());
      const captions = '[data-testid="film-captions"]';
      assert.equal(view.query(captions), null);
      assert.equal(track.mode, "hidden");

      cue = "Welcome to the tour.";
      act(() => {
        showCaption?.();
      });
      const box = view.getByTestId("film-captions");
      assert.equal(box.textContent, "Welcome to the tour.");
      // It says what is heard, so nothing announces it.
      assert.equal(box.hasAttribute("role"), false);
      assert.equal(box.hasAttribute("aria-live"), false);
      // However high the controls are, the captions stand on top of them.
      const bar = view.getByTestId("film-scrub").parentElement;
      assert.equal(box.parentElement?.style.bottom, "100%");
      assert.ok(box.parentElement.parentElement === bar?.parentElement);

      act(() => {
        view.getByTestId("film-captions-toggle").click();
      });
      assert.equal(view.query(captions), null);
      act(() => {
        view.getByTestId("film-captions-toggle").click();
      });
      assert.ok(view.query(captions) !== null);

      view.rerender(renderFilm("From the app"));
      assert.equal(view.getByTestId("film-captions").textContent, "From the app");
      assert.equal(view.getByTestId("film-captions").getAttribute("role"), "status");
      view.rerender(renderFilm(""));
      assert.equal(view.query(captions), null);
    } finally {
      Reflect.deleteProperty(prototype, "textTracks");
      view.unmount();
    }
  });

  await it("shows the controls that fit into one row", () => {
    assert.deepEqual(readControls(560), [true, true, "0:00 / 4:05", true, true]);
    assert.deepEqual(readControls(343), [false, false, "0:00 / 4:05", true, true]);
    assert.deepEqual(readControls(290), [false, false, "0:00", true, true]);
    assert.deepEqual(readControls(240), [false, false, "0:00", false, true]);
    // Without a size, as on a server, nothing is left out.
    assert.deepEqual(readControls(0), [true, true, "0:00 / 4:05", true, true]);
  });

  await it("makes room for captions on a small picture, and enlarges them on a wide one", () => {
    const captioned = { captionsEnabled: true, captionText: "Hello" };
    assert.deepEqual(readTexts(343, {}), [true, undefined]);
    assert.deepEqual(readTexts(343, captioned), [false, "12px"]);
    assert.deepEqual(readTexts(560, captioned), [true, "16px"]);
    assert.deepEqual(readTexts(1000, captioned), [true, "22px"]);
  });

  await it("needs more room for a longer duration, larger text, and wider spacing", () => {
    const tokens = compile({});
    const large = compile({ typography: { baseSize: 22 } });
    const roomy = compile({ geometry: { spacingUnit: 8 } });
    assert.equal(hasRoomForAll(tokens, 480, 245), true);
    assert.equal(hasRoomForAll(tokens, 480, 7845), false);
    assert.equal(hasRoomForAll(large, 480, 245), false);
    assert.equal(hasRoomForAll(roomy, 480, 245), false);
    assert.equal(hasRoomForAll(large, 640, 245), true);
  });

  await it("keeps the minus sign of the remaining time in front of it, also from right to left", () => {
    const progress = { currentTime: 60, duration: 245, isRemaining: true };
    assert.equal(formatMediaProgress({ ...progress, isRtl: false }), "-3:05 / 4:05");
    assert.equal(formatMediaProgress({ ...progress, isRtl: true }), "\u2066-3:05\u2069 / 4:05");
    assert.equal(
      formatMediaProgress({ ...progress, isRemaining: false, isRtl: true, hasDuration: false }),
      "1:00",
    );
    assert.equal(
      formatMediaProgress({ ...progress, currentTime: 300, isRtl: false }),
      "-0:00 / 4:05",
    );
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
