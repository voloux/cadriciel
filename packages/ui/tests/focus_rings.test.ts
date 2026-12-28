import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InputModalityController } from "@voloux/ui/core";

import {
  AudioPlayer,
  ColorPicker,
  ImageCropper,
  MapSurface,
  RangeSlider,
  Rating,
  Slider,
  VideoPlayer,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

const slider = createElement(Slider, { defaultValue: 40, testId: "control" });
const rangeSlider = createElement(RangeSlider, { defaultValue: [30, 70], testId: "control" });
const rating = createElement(Rating, { defaultValue: 1, testId: "control" });
const colorPicker = createElement(ColorPicker, {
  defaultValue: "#2563eb",
  showAlpha: true,
  testId: "control",
});
const map = createElement(MapSurface, {
  center: { lat: 50, lng: 8 },
  markers: [],
  testId: "control",
});
const cropper = createElement(ImageCropper, {
  alt: "Portrait",
  src: "https://example.com/portrait.jpg",
  testId: "control",
});
const audio = createElement(AudioPlayer, {
  durationSec: 100,
  src: "https://example.com/track.mp3",
  testId: "control",
  title: "Track",
});
const video = createElement(VideoPlayer, {
  durationSec: 100,
  src: "https://example.com/film.mp4",
  testId: "control",
});

/** Controls whose keys change a value while the focus stays, and which part has the ring. */
const EXAMPLES: ReadonlyArray<{
  readonly element: ReactElement;
  readonly pressed: string;
  readonly ringed: string;
}> = [
  { element: slider, pressed: "control-thumb", ringed: "control-thumb" },
  { element: rangeSlider, pressed: "control-thumb-start", ringed: "control-thumb-start" },
  { element: rangeSlider, pressed: "control-thumb-end", ringed: "control-thumb-end" },
  { element: rating, pressed: "control-star-3", ringed: "control" },
  { element: colorPicker, pressed: "control-plane", ringed: "control-plane" },
  { element: colorPicker, pressed: "control-hue", ringed: "control-hue" },
  { element: colorPicker, pressed: "control-lightness", ringed: "control-lightness" },
  { element: colorPicker, pressed: "control-chroma", ringed: "control-chroma" },
  { element: colorPicker, pressed: "control-alpha", ringed: "control-alpha" },
  { element: map, pressed: "control-viewport", ringed: "control-focus-ring" },
  { element: cropper, pressed: "control-viewport", ringed: "control-focus-ring" },
  { element: cropper, pressed: "control-handle-se", ringed: "control-handle-se" },
  { element: audio, pressed: "control-waveform", ringed: "control-waveform" },
  { element: audio, pressed: "control-volume", ringed: "control-volume" },
  { element: video, pressed: "control-scrub", ringed: "control-scrub" },
  { element: video, pressed: "control-volume", ringed: "control-volume" },
];

function render(element: ReactElement): ReturnType<typeof DomTestController.renderWeb> {
  return DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      {
        config: {
          preset: "elevated",
          interaction: {
            focusRing: { width: 3, offset: 0, style: "solid", visibility: "keyboard-only" },
          },
        },
      },
      element,
    ),
  );
}

function press(node: HTMLElement): void {
  act(() => {
    node.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true }));
    node.focus();
    node.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, cancelable: true }));
  });
}

function pressKey(node: HTMLElement, key: string, metaKey = false): void {
  act(() => {
    node.dispatchEvent(
      new KeyboardEvent("keydown", { key, metaKey, bubbles: true, cancelable: true }),
    );
  });
}

/** The test ids of the parts that have a ring. */
function findRings(container: Element): string[] {
  return [...container.querySelectorAll<HTMLElement>("*")]
    .filter((node) => node.style.boxShadow.includes("0 0 0 3px"))
    .map((node) => node.closest("[data-testid]")?.getAttribute("data-testid") ?? "");
}

await describe("Focus rings", async () => {
  await it("appear with the first key after a press on a control that keeps the focus", () => {
    for (const { element, pressed, ringed } of EXAMPLES) {
      InputModalityController.resetForTests();
      const view = render(element);
      try {
        const node = view.getByTestId(pressed);
        press(node);
        assert.deepEqual(findRings(view.container), [], `${pressed}: after a press`);

        pressKey(node, "c", true);
        assert.deepEqual(findRings(view.container), [], `${pressed}: after a shortcut`);

        pressKey(node, "ArrowRight");
        assert.deepEqual(findRings(view.container), [ringed], `${pressed}: after a key`);

        // A press that leaves the focus where it is, and a key that means nothing by itself.
        act(() => {
          document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
        });
        pressKey(node, "Shift");
        assert.deepEqual(findRings(view.container), [ringed], `${pressed}: after another press`);

        act(() => {
          node.blur();
        });
        assert.deepEqual(findRings(view.container), [], `${pressed}: without the focus`);
      } finally {
        view.unmount();
        InputModalityController.resetForTests();
      }
    }
  });

  await it("do not appear on controls that keys cannot change", () => {
    for (const [element, pressed] of [
      [createElement(Slider, { disabled: true, testId: "control" }), "control-thumb"],
      [createElement(RangeSlider, { disabled: true, testId: "control" }), "control-thumb-end"],
      [createElement(Rating, { readOnly: true, testId: "control" }), "control"],
      [createElement(ColorPicker, { disabled: true, testId: "control" }), "control-hue"],
    ] as const) {
      InputModalityController.resetForTests();
      const view = render(element);
      try {
        const node = view.getByTestId(pressed);
        press(node);
        pressKey(node, "ArrowRight");
        assert.deepEqual(findRings(view.container), []);
      } finally {
        view.unmount();
        InputModalityController.resetForTests();
      }
    }
  });
});
