import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useFocusVisibleModality } from "../../../../dist/hooks/use-focus-visible-modality/index.js";

function defaultFalse(): boolean {
  return false;
}

function useModalityProbe(props: {
  readonly visibility: "keyboard-only" | "always";
  readonly onCapture: (fn: () => boolean) => void;
}): null {
  const { shouldShowFocusRing } = useFocusVisibleModality(props.visibility);
  props.onCapture(shouldShowFocusRing);
  return null;
}

await describe("useFocusVisibleModality", async () => {
  await it("tracks keyboard vs pointer and respects always", () => {
    let checkKeyboardOnly: () => boolean = defaultFalse;
    let checkAlways: () => boolean = defaultFalse;

    const view = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement(useModalityProbe, {
          visibility: "keyboard-only",
          onCapture: (fn) => {
            checkKeyboardOnly = fn;
          },
        }),
        createElement(useModalityProbe, {
          visibility: "always",
          onCapture: (fn) => {
            checkAlways = fn;
          },
        }),
      ),
    );

    try {
      document.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      assert.equal(checkKeyboardOnly(), false);
      assert.equal(checkAlways(), true);

      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
      assert.equal(checkKeyboardOnly(), true);
      assert.equal(checkAlways(), true);
    } finally {
      view.unmount();
    }
  });
});
