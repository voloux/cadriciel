import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { InputModalityController } from "../dist/core/index.js";
import {
  AudioPlayer,
  BottomTabBar,
  Card,
  ChatComposer,
  VideoPlayer,
  VolouxProvider,
} from "../dist/index.js";

import type { TestContext } from "node:test";

import type { ReactElement } from "react";

interface Example {
  /** Shows the component, which reports each use of its control. */
  readonly render: (onUse: () => void) => ReactElement;
  /** The test id of the part that is held or dragged. */
  readonly pressed: string;
  /** The test id of the part that a screen reader clicks, if that is another one. */
  readonly clicked?: string;
  readonly isHeld: boolean;
}

type RenderedPage = ReturnType<typeof DomTestController.renderWeb>;

const noop = (): void => {};

const EXAMPLES: Readonly<Record<string, Example>> = {
  "AudioPlayer, waveform": {
    pressed: "control-waveform",
    isHeld: false,
    render: (onUse) =>
      createElement(AudioPlayer, {
        durationSec: 100,
        src: "https://example.com/track.mp3",
        testId: "control",
        title: "Track",
        waveform: [0.2, 0.8, 0.5, 0.9],
        onSeek: onUse,
      }),
  },
  BottomTabBar: {
    pressed: "control-tab-home",
    isHeld: true,
    render: (onUse) =>
      createElement(BottomTabBar, {
        activeId: "inbox",
        items: ["home", "inbox"].map((id) => ({ id, icon: id, label: id })),
        testId: "control",
        onLongPress: noop,
        onSelect: onUse,
      }),
  },
  Card: {
    pressed: "control-body",
    clicked: "control-interactive",
    isHeld: true,
    render: (onUse) =>
      createElement(
        Card,
        { ariaLabel: "Open", testId: "control", onLongPress: noop, onPress: onUse },
        "Text",
      ),
  },
  "ChatComposer, voice note": {
    pressed: "control-voice",
    isHeld: true,
    render: (onUse) =>
      createElement(ChatComposer, {
        enableVoiceNote: true,
        testId: "control",
        onRecordingChange: onUse,
      }),
  },
  "VideoPlayer, picture": {
    pressed: "control-gesture-layer",
    isHeld: true,
    render: (onUse) =>
      createElement(VideoPlayer, {
        durationSec: 100,
        src: "https://example.com/film.mp4",
        testId: "control",
        onPlayChange: onUse,
      }),
  },
  "VideoPlayer, scrub bar": {
    pressed: "control-scrub",
    isHeld: false,
    render: (onUse) =>
      createElement(VideoPlayer, {
        durationSec: 100,
        src: "https://example.com/film.mp4",
        testId: "control",
        onTimeChange: onUse,
      }),
  },
};

/** Sends an event as browsers do for a finger. */
function send(target: Element, type: string, clientX: number): void {
  act(() => {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX,
        detail: type === "click" ? 1 : 0,
        pointerId: 1,
        pointerType: "touch",
      }),
    );
  });
}

function passTime(context: TestContext, ms: number): void {
  for (let passed = 0; passed < ms; passed += 20) {
    act(() => {
      context.mock.timers.tick(20);
    });
  }
}

function renderExample({ render }: Example, onUse: () => void): RenderedPage {
  return DomTestController.renderWeb(createElement(VolouxProvider, null, render(onUse)));
}

/** Gives the control a width, so that a pointer has a place on it. */
function giveWidth(control: HTMLElement): void {
  Object.defineProperty(control, "getBoundingClientRect", {
    value: () => ({ left: 0, top: 0, right: 200, bottom: 40, width: 200, height: 40 }),
  });
}

/**
 * How often a control is used by the click of a screen reader after a long press or a drag that
 * ended without a click, by the click that ends the next one, and by a tap after that.
 */
function countUses(example: Example, context: TestContext): readonly number[] {
  let uses = 0;
  const view = renderExample(example, () => {
    uses += 1;
  });
  try {
    const control = view.getByTestId(example.pressed);
    giveWidth(control);
    const holdOrDrag = (): void => {
      send(control, "pointerdown", 40);
      if (example.isHeld) {
        passTime(context, 600);
      } else {
        send(control, "pointermove", 120);
      }
    };
    const count = (click: () => void): number => {
      uses = 0;
      click();
      passTime(context, 600);
      return uses;
    };

    holdOrDrag();
    // A finger that is dragged stays with its control, and one that is held may slide off it.
    send(example.isHeld ? document.body : control, "pointerup", 120);
    passTime(context, 600);
    const byScreenReader = count(() => {
      act(() => {
        view.getByTestId(example.clicked ?? example.pressed).click();
      });
    });

    holdOrDrag();
    send(control, "pointerup", 120);
    const byRelease = count(() => {
      send(control, "click", 60);
    });
    const byTap = count(() => {
      for (const type of ["pointerdown", "pointerup", "click"]) {
        send(control, type, 80);
      }
    });
    return [byScreenReader, byRelease, byTap];
  } finally {
    view.unmount();
    InputModalityController.resetForTests();
  }
}

await describe("clicks after a long press or a drag", async () => {
  await it("ignores the one that ends it, and counts every other one", (context) => {
    context.mock.timers.enable({ apis: ["Date", "setTimeout"] });
    const names = Object.keys(EXAMPLES);
    assert.deepEqual(
      Object.fromEntries(
        Object.entries(EXAMPLES).map(([name, example]) => [name, countUses(example, context)]),
      ),
      Object.fromEntries(names.map((name) => [name, [1, 0, 1]])),
    );
  });

  await it("moves a player ahead with the click of a screen reader, which has no place", () => {
    for (const name of ["AudioPlayer, waveform", "VideoPlayer, scrub bar"]) {
      const example = EXAMPLES[name];
      assert.ok(example !== undefined);
      const view = renderExample(example, noop);
      try {
        const control = view.getByTestId(example.pressed);
        giveWidth(control);
        act(() => {
          control.click();
        });
        assert.equal(control.getAttribute("aria-valuenow"), "10", name);
      } finally {
        view.unmount();
      }
    }
  });
});
