import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { usePanelEscape } from "../../../../dist/hooks/use-panel-escape/index.js";

import type { ReactElement } from "react";

function usePanelEscapeProbe(props: {
  readonly isOpen: boolean;
  readonly onEscape?: (event: KeyboardEvent) => void;
}): null {
  usePanelEscape(props.isOpen, props.onEscape);
  return null;
}

function press(init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  act(() => {
    document.body.dispatchEvent(event);
  });
  return event;
}

function takeKey(event: Event): void {
  event.preventDefault();
}

await describe("usePanelEscape", async () => {
  await it("asks the panel that was opened last, and one per press", () => {
    const asked: string[] = [];
    const page = (...open: readonly string[]): ReactElement =>
      createElement(
        "div",
        null,
        ["first", "second"].map((name) =>
          createElement(usePanelEscapeProbe, {
            key: name,
            isOpen: open.includes(name),
            onEscape: () => {
              asked.push(name);
            },
          }),
        ),
      );
    const tree = DomTestController.renderWeb(page("second"));
    try {
      tree.rerender(page("first", "second"));
      press({ key: "Enter" });
      press({ key: "Escape" });
      assert.deepEqual(asked.splice(0), ["first"]);
      tree.rerender(page("second"));
      press({ key: "Escape" });
      assert.deepEqual(asked.splice(0), ["second"]);
      tree.rerender(page());
      press({ key: "Escape" });
      assert.deepEqual(asked, []);
    } finally {
      tree.unmount();
    }
  });

  await it("leaves a key alone that a control or an input method has used", () => {
    let asked = 0;
    const tree = DomTestController.renderWeb(
      createElement(usePanelEscapeProbe, {
        isOpen: true,
        onEscape: () => {
          asked += 1;
        },
      }),
    );
    try {
      press({ key: "Escape", isComposing: true });
      document.body.addEventListener("keydown", takeKey);
      press({ key: "Escape" });
      document.body.removeEventListener("keydown", takeKey);
      assert.equal(asked, 0);
      assert.equal(press({ key: "Escape" }).defaultPrevented, true, "nothing else gets the key");
      assert.equal(asked, 1);
    } finally {
      document.body.removeEventListener("keydown", takeKey);
      tree.unmount();
    }
  });
});
