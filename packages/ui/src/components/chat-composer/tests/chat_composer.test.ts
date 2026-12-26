import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  ChatComposer,
  ChatComposerController,
  ChatComposerModel,
  ChatComposerStyleResolver,
} from "../../../../dist/components/chat-composer/index.js";

import type { TestContext } from "node:test";

const send = (target: Element, type: string, clientX: number): void => {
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
};

/** What the voice button reports while it is held, slid by `dx`, released, and then pressed. */
const recordAfterHold = (
  context: TestContext,
  dx: number,
  pressAgain: (button: HTMLElement) => void,
): readonly boolean[] => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const reported: boolean[] = [];
  const view = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      null,
      createElement(ChatComposer, {
        enableVoiceNote: true,
        onRecordingChange: (recording: boolean) => {
          reported.push(recording);
        },
        testId: "voice",
      }),
    ),
  );
  try {
    const button = view.getByTestId("voice-voice");
    send(button, "pointerdown", 200);
    for (let passed = 0; passed < 600; passed += 20) {
      act(() => {
        context.mock.timers.tick(20);
      });
    }
    assert.deepEqual(reported, [true]);
    if (dx !== 0) {
      send(button, "pointermove", 200 + dx);
    }
    send(button, "pointerup", 200 + dx);
    if (dx === 0) {
      send(button, "click", 200);
    }
    act(() => {
      context.mock.timers.tick(20);
    });
    pressAgain(button);
    return reported;
  } finally {
    view.unmount();
    context.mock.timers.reset();
  }
};

const tap = (button: HTMLElement): void => {
  for (const type of ["pointerdown", "pointerup", "click"]) {
    send(button, type, 200);
  }
};

const pressEnter = (button: HTMLElement): void => {
  DomTestController.dispatchKey(button, "Enter");
};

await describe("ChatComposer", async () => {
  await it("supports send, streaming stop morph, attachments removal, suggestions, and voice toggle", () => {
    const sent: string[] = [];
    const removed: string[] = [];
    const selected: string[] = [];
    const recordingStates: boolean[] = [];
    let stopCount = 0;

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(ChatComposer, {
          defaultValue: "Hello @al",
          attachments: [{ id: "att-1", name: "spec.pdf", sizeLabel: "2 MB" }],
          mentions: [{ id: "u-alice", label: "alice", description: "Design", trigger: "@" }],
          commands: [{ id: "cmd-sum", label: "summarize", trigger: "/" }],
          enableVoiceNote: true,
          onSend: (text) => {
            sent.push(text);
          },
          onRemoveAttachment: (id) => {
            removed.push(id);
          },
          onSelectSuggestion: (suggestion) => {
            selected.push(suggestion.id);
          },
          onRecordingChange: (recording) => {
            recordingStates.push(recording);
          },
          testId: "composer",
        }),
      ),
    );

    try {
      assert.ok(view.getByTestId("composer-attachment-att-1").textContent.includes("spec.pdf"));
      assert.ok(view.getByTestId("composer-suggestion-u-alice").textContent.includes("@alice"));

      act(() => {
        view.getByTestId("composer-suggestion-u-alice").click();
      });
      assert.deepEqual(selected, ["u-alice"]);

      act(() => {
        view.getByTestId("composer-remove-attachment-att-1").click();
      });
      assert.deepEqual(removed, ["att-1"]);

      const voiceButton = view.getByTestId("composer-voice");
      assert.equal(voiceButton.getAttribute("aria-pressed"), "false");
      act(() => {
        voiceButton.click();
      });
      assert.equal(voiceButton.getAttribute("aria-pressed"), "true");
      assert.deepEqual(recordingStates, [true]);

      act(() => {
        view.getByTestId("composer-submit").click();
      });
      assert.equal(sent.length, 1);
      assert.ok((sent[0] ?? "").includes("@alice"));
    } finally {
      view.unmount();
    }

    const streamingView = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(ChatComposer, {
          value: "",
          streaming: true,
          onStop: () => {
            stopCount += 1;
          },
          testId: "streaming-composer",
        }),
      ),
    );

    try {
      const stopButton = streamingView.getByTestId("streaming-composer-submit");
      assert.equal(stopButton.getAttribute("aria-label"), "Stop generating");
      act(() => {
        stopButton.click();
      });
      assert.equal(stopCount, 1);
    } finally {
      streamingView.unmount();
    }
  });

  await it("does not send on Enter during IME composition and exposes the highlighted suggestion", () => {
    const sent: string[] = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(ChatComposer, {
          defaultValue: "konnichiwa",
          onSend: (text) => {
            sent.push(text);
          },
          testId: "ime",
        }),
      ),
    );

    try {
      const input = view.getByTestId("ime-input");
      act(() => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            bubbles: true,
            cancelable: true,
            isComposing: true,
          }),
        );
      });
      assert.deepEqual(sent, []);

      act(() => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
        );
      });
      assert.deepEqual(sent, ["konnichiwa"]);
      assert.equal(input.getAttribute("aria-activedescendant"), null);
    } finally {
      view.unmount();
    }

    const suggestView = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(ChatComposer, {
          defaultValue: "ping @a",
          mentions: [
            { id: "u-alice", label: "alice", trigger: "@" },
            { id: "u-avery", label: "avery", trigger: "@" },
          ],
          testId: "suggest",
        }),
      ),
    );

    try {
      const input = suggestView.getByTestId("suggest-input");
      const list = suggestView.getByTestId("suggest-suggestions");
      assert.equal(input.getAttribute("aria-controls"), list.id);

      const firstOption = suggestView.getByTestId("suggest-suggestion-u-alice");
      const secondOption = suggestView.getByTestId("suggest-suggestion-u-avery");
      assert.notEqual(firstOption.id, "");
      assert.equal(input.getAttribute("aria-activedescendant"), firstOption.id);
      act(() => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
        );
      });
      assert.equal(input.getAttribute("aria-activedescendant"), secondOption.id);
      assert.equal(secondOption.getAttribute("aria-selected"), "true");
    } finally {
      suggestView.unmount();
    }
  });

  await it("records with the next press after a voice note, wherever that was released", (context) => {
    for (const dx of [0, -30, -90]) {
      for (const pressAgain of [tap, pressEnter]) {
        assert.deepEqual(
          recordAfterHold(context, dx, pressAgain),
          [true, false, true],
          `${pressAgain.name} after a slide of ${String(dx)}px`,
        );
      }
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(ChatComposer, { placeholder: "Ask anything..." }),
      ),
    );
    assert.ok(html.includes("Ask anything..."));
  });

  await it("manages input, suggestions, and recording via ChatComposerModel and ChatComposerController", () => {
    const model = new ChatComposerModel({
      defaultValue: "Hi @al",
      disabled: false,
      streaming: false,
      attachments: [],
      mentions: [{ id: "u1", label: "alice", trigger: "@" }],
      commands: [],
      defaultRecording: false,
      maxRows: 5,
      canReorderAttachments: false,
      reducedMotion: false,
      isRtl: false,
    });
    const controller = new ChatComposerController(model);
    assert.equal(controller.getState().visibleSuggestions.length, 1);
    controller.toggleRecording();
    assert.equal(controller.getState().isRecording, true);
    let sentValue = "";
    controller.handleSend((v) => {
      sentValue = v;
    });
    assert.equal(sentValue, "Hi @al");
    assert.equal(controller.getState().currentValue, "");
    assert.equal(typeof ChatComposerStyleResolver.resolve, "function");
  });

  await it("is as tall as its buttons with one line, and grows with the text up to `maxRows`", () => {
    for (const baseSize of [12, 16, 22]) {
      const config = ConfigController.resolve({ typography: { baseSize } });
      const tokens = TokenCompilerController.compile(config);
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { typography: { baseSize } } },
          createElement(ChatComposer, { maxRows: 4, testId: "composer" }),
        ),
      );
      try {
        const input = tree.query("textarea");
        assert.ok(input !== null);
        const read = (key: "lineHeight" | "maxHeight" | "minHeight" | "paddingBlock"): number =>
          Number.parseFloat(input.style[key]);
        assert.ok(
          Math.abs(read("minHeight") - tokens.controlHeights.sm) <= 1,
          `${String(baseSize)}: ${String(read("minHeight"))}`,
        );
        assert.equal(read("minHeight"), read("lineHeight") + 2 * read("paddingBlock"));
        assert.equal(read("maxHeight") - read("minHeight"), 3 * read("lineHeight"));
        assert.equal(input.style.resize, "none");
      } finally {
        tree.unmount();
      }
    }
  });
});
