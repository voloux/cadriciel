import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, createRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { FocusScopePrimitive } from "../../../../../dist/primitives/components/focus-scope-primitive/index.web.js";
import { PressablePrimitive } from "../../../../../dist/primitives/components/pressable-primitive/index.web.js";

await describe("FocusScopePrimitive", async () => {
  await it("manages focus with autoFocus, Escape, and Tab trap", () => {
    let escaped = false;

    const tree = DomTestController.renderWeb(
      createElement(
        FocusScopePrimitive,
        {
          testId: "scope",
          trapped: true,
          autoFocus: true,
          onEscapeKeyDown: () => {
            escaped = true;
          },
        },
        createElement(PressablePrimitive, { testId: "first-btn" }, "First"),
        createElement(PressablePrimitive, { testId: "second-btn" }, "Second"),
      ),
    );

    try {
      const first = tree.getByTestId("first-btn");
      const second = tree.getByTestId("second-btn");
      assert.equal(document.activeElement, first);

      second.focus();
      assert.equal(document.activeElement, second);

      DomTestController.dispatchKey(second, "Tab");
      assert.equal(document.activeElement, first);

      DomTestController.dispatchKey(first, "Tab", { shiftKey: true });
      assert.equal(document.activeElement, second);

      DomTestController.dispatchKey(second, "Escape");
      assert.equal(escaped, true);
    } finally {
      tree.unmount();
    }
  });

  await it("handles document-level Escape when focus is outside container", () => {
    let escapeCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(PressablePrimitive, { testId: "outside-btn" }, "Outside"),
        createElement(
          FocusScopePrimitive,
          {
            testId: "doc-escape-scope",
            trapped: true,
            onEscapeKeyDown: () => {
              escapeCount += 1;
            },
          },
          createElement(PressablePrimitive, { testId: "inside-btn" }, "Inside"),
        ),
      ),
    );

    try {
      const outside = tree.getByTestId("outside-btn");
      outside.focus();
      DomTestController.dispatchKey(outside, "Escape");
      assert.equal(escapeCount, 1);

      const inside = tree.getByTestId("inside-btn");
      inside.focus();
      DomTestController.dispatchKey(inside, "Escape");
      assert.equal(escapeCount, 2);
    } finally {
      tree.unmount();
    }
  });

  await it("closes only top-most nested FocusScopePrimitive on Escape and pulls stray Tab focus", () => {
    let outerEscapes = 0;
    let innerEscapes = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(PressablePrimitive, { testId: "stray-outside" }, "Outside"),
        createElement(
          FocusScopePrimitive,
          {
            testId: "outer-scope",
            trapped: true,
            onEscapeKeyDown: () => {
              outerEscapes += 1;
            },
          },
          createElement(PressablePrimitive, { testId: "outer-btn" }, "Outer"),
          createElement(
            FocusScopePrimitive,
            {
              testId: "inner-scope",
              trapped: true,
              autoFocus: true,
              onEscapeKeyDown: () => {
                innerEscapes += 1;
              },
            },
            createElement("input", { type: "hidden", value: "secret" }),
            createElement(
              "div",
              { "aria-hidden": "true" },
              createElement("button", { type: "button" }, "Hidden btn"),
            ),
            createElement(PressablePrimitive, { testId: "inner-btn" }, "Inner"),
          ),
        ),
      ),
    );

    try {
      const innerBtn = tree.getByTestId("inner-btn");
      assert.equal(document.activeElement, innerBtn);

      DomTestController.dispatchKey(innerBtn, "Escape");
      assert.equal(innerEscapes, 1);
      assert.equal(outerEscapes, 0);

      const outsideBtn = tree.getByTestId("stray-outside");
      outsideBtn.focus();
      assert.equal(document.activeElement, outsideBtn);

      DomTestController.dispatchKey(outsideBtn, "Tab");
      assert.equal(document.activeElement, innerBtn);
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the focus trap closed when the scope starts or ends with roving tabindex=-1 items", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        FocusScopePrimitive,
        { testId: "roving-scope", trapped: true, autoFocus: true },
        createElement(PressablePrimitive, { testId: "roving-lead", tabIndex: -1 }, "Lead"),
        createElement(PressablePrimitive, { testId: "stop-a" }, "A"),
        createElement(PressablePrimitive, { testId: "stop-b", tabIndex: 0 }, "B"),
        createElement(PressablePrimitive, { testId: "roving-tail", tabIndex: -1 }, "Tail"),
      ),
    );

    try {
      const lead = tree.getByTestId("roving-lead");
      const stopA = tree.getByTestId("stop-a");
      const stopB = tree.getByTestId("stop-b");
      const rovingTail = tree.getByTestId("roving-tail");

      assert.equal(document.activeElement, stopA);

      stopB.focus();
      DomTestController.dispatchKey(stopB, "Tab");
      assert.equal(document.activeElement, stopA);

      DomTestController.dispatchKey(stopA, "Tab", { shiftKey: true });
      assert.equal(document.activeElement, stopB);

      rovingTail.focus();
      DomTestController.dispatchKey(rovingTail, "Tab");
      assert.equal(document.activeElement, stopA);
      lead.focus();
      DomTestController.dispatchKey(lead, "Tab", { shiftKey: true });
      assert.equal(document.activeElement, stopB);

      let midTabPrevented = true;
      act(() => {
        const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
        stopA.focus();
        stopA.dispatchEvent(event);
        midTabPrevented = event.defaultPrevented;
      });
      assert.equal(midTabPrevented, false);
      assert.equal(document.activeElement, stopA);
    } finally {
      tree.unmount();
    }
  });

  await it("marks body siblings inert and restores focus to finalFocusRef on unmount", () => {
    const fallbackRef = createRef<HTMLButtonElement>();

    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement("button", { ref: fallbackRef, "data-testid": "fallback-btn" }, "Fallback"),
        createElement(
          FocusScopePrimitive,
          { trapped: true, restoreFocus: true, finalFocusRef: fallbackRef },
          createElement("button", { "data-testid": "modal-first" }, "First"),
          createElement("button", { "data-testid": "modal-last" }, "Last"),
        ),
      ),
    );

    const bgSibling = tree.container.ownerDocument.createElement("div");
    bgSibling.setAttribute("data-testid", "bg-sibling");
    tree.container.ownerDocument.body.append(bgSibling);

    try {
      tree.rerender(
        createElement(
          "div",
          null,
          createElement("button", { ref: fallbackRef, "data-testid": "fallback-btn" }, "Fallback"),
          createElement(
            FocusScopePrimitive,
            { key: "trapped-scope", trapped: true, restoreFocus: true, finalFocusRef: fallbackRef },
            createElement("button", { "data-testid": "modal-first" }, "First"),
            createElement("button", { "data-testid": "modal-last" }, "Last"),
          ),
        ),
      );

      assert.equal(
        bgSibling.getAttribute("aria-hidden") === "true" || bgSibling.hasAttribute("inert"),
        true,
      );

      tree.rerender(
        createElement(
          "div",
          null,
          createElement("button", { ref: fallbackRef, "data-testid": "fallback-btn" }, "Fallback"),
        ),
      );
      assert.equal(tree.container.ownerDocument.activeElement, tree.getByTestId("fallback-btn"));
    } finally {
      bgSibling.remove();
      tree.unmount();
    }
  });
});
