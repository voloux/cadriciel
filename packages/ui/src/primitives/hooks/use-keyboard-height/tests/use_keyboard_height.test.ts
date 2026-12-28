import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { KeyboardHeightController } from "../../../../../dist/primitives/controllers/keyboard_height_controller.js";
import { useKeyboardHeight } from "../../../../../dist/primitives/hooks/use-keyboard-height/index.web.js";

import type { ReactElement } from "react";

function useKeyboardHeightHarness(): ReactElement {
  const keyboardHeight = useKeyboardHeight();
  return createElement(Box, { testId: "kb-height" }, `kb:${String(keyboardHeight)}`);
}

function useFieldAndHeight(): ReactElement {
  const keyboardHeight = useKeyboardHeight();
  return createElement(
    "div",
    null,
    createElement("input", { "data-testid": "field" }),
    createElement("button", { "data-testid": "save" }),
    createElement("x-field", { "data-testid": "custom", tabIndex: 0 }),
    createElement("output", { "data-testid": "height" }, String(keyboardHeight)),
  );
}

await describe("useKeyboardHeight", async () => {
  await it("returns 0 by default on web and SSR and computes visualViewport delta", () => {
    const tree = DomTestController.renderWeb(createElement(useKeyboardHeightHarness));
    try {
      assert.equal(tree.getByTestId("kb-height").textContent, "kb:0");
    } finally {
      tree.unmount();
    }

    const ssrHtml = DomTestController.renderSsr(createElement(useKeyboardHeightHarness));
    assert.ok(ssrHtml.includes("kb:0"));

    assert.equal(KeyboardHeightController.computeVisualViewportHeight(800, 500, 0), 300);
    assert.equal(KeyboardHeightController.computeVisualViewportHeight(800, 780, 0), 0);
  });

  await it("lets a closing keyboard go in one step", () => {
    const page = DomTestController.renderWeb(createElement("main"));
    const view = page.container.ownerDocument.defaultView;
    assert.ok(view !== null);
    const viewport = Object.assign(new view.EventTarget(), { height: 678, offsetTop: 0, scale: 1 });
    Object.defineProperties(view, {
      innerHeight: { value: 678 },
      visualViewport: { value: viewport },
    });
    const show = (type: string, height: number, offsetTop: number): string | null => {
      act(() => {
        Object.assign(viewport, { height, offsetTop });
        viewport.dispatchEvent(new Event(type));
      });
      return page.getByTestId("height").textContent;
    };
    try {
      page.rerender(createElement(useFieldAndHeight));
      for (const target of ["field", "custom"]) {
        page.getByTestId(target).focus();
        assert.equal(show("resize", 410, 0), "268");
        // Safari moves the visible part down to a field at the bottom.
        assert.equal(show("scroll", 410, 268), "0");
        assert.equal(show("scroll", 410, 0), "268");
        assert.equal(show("scroll", 410, 268), "0");

        // It moves back first, and grows when the keyboard is gone.
        page.getByTestId("save").focus();
        assert.equal(show("scroll", 410, 0), "0");
        assert.equal(show("resize", 678, 0), "0");
      }
    } finally {
      page.unmount();
    }
  });

  await it("knows the height of a window that Safari tells wrong while it moves the page", () => {
    const page = DomTestController.renderWeb(createElement("main"));
    const { defaultView: view, documentElement } = page.container.ownerDocument;
    assert.ok(view !== null);
    const viewport = Object.assign(new view.EventTarget(), { height: 678, offsetTop: 0, scale: 1 });
    Object.defineProperties(view, {
      innerHeight: { value: 577 },
      visualViewport: { value: viewport },
    });
    Object.defineProperty(view.document, "scrollingElement", { value: documentElement });
    Object.defineProperty(documentElement, "clientHeight", { value: 678 });
    try {
      page.rerender(createElement(useFieldAndHeight));
      page.getByTestId("field").focus();
      act(() => {
        Object.assign(viewport, { height: 410, offsetTop: 183 });
        viewport.dispatchEvent(new Event("scroll"));
      });
      assert.equal(page.getByTestId("height").textContent, "85");
    } finally {
      page.unmount();
    }
  });

  await it("does not take a page that is zoomed with two fingers for an open keyboard", () => {
    assert.equal(KeyboardHeightController.computeVisualViewportHeight(800, 400, 0, 2), 0);
    assert.equal(KeyboardHeightController.computeVisualViewportHeight(800, 400, 250, 2), 0);
    // A keyboard of 300 pixels over a page of twice the size leaves half of the other 500.
    assert.equal(KeyboardHeightController.computeVisualViewportHeight(800, 250, 100, 2), 300);
  });
});
