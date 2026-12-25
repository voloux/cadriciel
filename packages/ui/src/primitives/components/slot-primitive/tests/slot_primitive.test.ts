import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import { SlotPrimitive } from "../../../../../dist/primitives/components/slot-primitive/index.web.js";

import type { ReactElement } from "react";

function drawIn(render: ReactElement): string {
  return DomTestController.renderSsr(createElement(SlotPrimitive, { render }, "Read more"));
}

await describe("SlotPrimitive", async () => {
  await it("merges slotProps and ref onto a child element and composes event handlers", () => {
    const calls: string[] = [];
    let capturedNode: unknown = null;

    function useSlotHarness(): ReactElement {
      const ref = useRef<HTMLButtonElement | null>(null);
      return createElement(
        SlotPrimitive,
        {
          ref: (node: unknown) => {
            ref.current = node instanceof HTMLButtonElement ? node : null;
            capturedNode = node;
          },
          slotProps: {
            "data-slot": "merged",
            className: "slot-cls",
            onClick: () => {
              calls.push("slot");
            },
          },
        },
        createElement(
          "button",
          {
            "data-testid": "slotted-btn",
            className: "child-cls",
            type: "button",
            onClick: () => {
              calls.push("child");
            },
          },
          "Trigger",
        ),
      );
    }

    const tree = DomTestController.renderWeb(createElement(useSlotHarness));

    try {
      const btn = tree.getByTestId("slotted-btn");
      assert.equal(btn.getAttribute("data-slot"), "merged");
      assert.ok(btn.className.includes("slot-cls"));
      assert.ok(btn.className.includes("child-cls"));
      assert.equal(capturedNode, btn);

      act(() => {
        btn.click();
      });
      assert.deepEqual(calls, ["child", "slot"]);
    } finally {
      tree.unmount();
    }
  });

  await it("draws its children in the rendered element, unless that has its own", () => {
    const link = createElement("a", { href: "#docs" });
    const linkWithText = createElement("a", { href: "#docs" }, "Docs");
    assert.equal(drawIn(link), '<a href="#docs">Read more</a>');
    assert.equal(drawIn(linkWithText), '<a href="#docs">Docs</a>');
  });

  await it("supports render element, render function, and returns null without a valid element", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        { "data-testid": "slot-host" },
        createElement(SlotPrimitive, {
          slotProps: { "data-mode": "element" },
          render: createElement("a", { "data-testid": "render-el", href: "#docs" }, "Docs"),
        }),
        createElement(SlotPrimitive, {
          slotProps: { "data-mode": "fn" },
          render: (props: Record<string, unknown>) =>
            createElement("span", { ...props, "data-testid": "render-fn" }, "Fn"),
        }),
        createElement(SlotPrimitive, { slotProps: { "data-mode": "empty" } }, "plain text"),
      ),
    );

    try {
      const renderEl = tree.getByTestId("render-el");
      assert.equal(renderEl.tagName, "A");
      assert.equal(renderEl.getAttribute("data-mode"), "element");

      const renderFn = tree.getByTestId("render-fn");
      assert.equal(renderFn.tagName, "SPAN");
      assert.equal(renderFn.getAttribute("data-mode"), "fn");

      const host = tree.getByTestId("slot-host");
      assert.equal(host.children.length, 2);
    } finally {
      tree.unmount();
    }
  });
});
