import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { AnchorLayerPrimitive } from "../../../../../dist/primitives/components/anchor-layer-primitive/index.web.js";

import type { ReactElement } from "react";

const LAYER = '[data-vx-anchor-layer="true"]';

function anchored(topLayer = true): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated", layout: { topLayer } } },
    createElement(
      "div",
      { "data-testid": "anchor" },
      createElement(
        AnchorLayerPrimitive,
        null,
        createElement("div", { "data-testid": "panel" }, "Panel"),
      ),
    ),
  );
}

const TAUGHT_MEMBERS = ["showPopover", "hidePopover", "getBoundingClientRect"] as const;

/** Teaches the test DOM the popover methods of browsers, and records their use. */
function renderWithPopover(element: ReactElement): {
  readonly tree: ReturnType<typeof DomTestController.renderWeb>;
  readonly calls: readonly string[];
  readonly unmount: () => void;
} {
  const calls: string[] = [];
  // The methods have to exist before the first render, which creates the document.
  const tree = DomTestController.renderWeb(createElement("div"));
  for (const method of ["showPopover", "hidePopover"]) {
    Object.defineProperty(HTMLElement.prototype, method, {
      configurable: true,
      value: () => {
        calls.push(method);
      },
    });
  }
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => ({ x: 40, y: 60, left: 40, top: 60, width: 200, height: 36 }),
  });
  tree.rerender(element);
  return {
    tree,
    calls,
    unmount: (): void => {
      const prototype = HTMLElement.prototype;
      tree.unmount();
      for (const member of TAUGHT_MEMBERS) {
        Reflect.deleteProperty(prototype, member);
      }
    },
  };
}

/** The layer is only a mark then, by which containers recognize the events of the panel. */
function expectNoBox(tree: ReturnType<typeof DomTestController.renderWeb>, message: string): void {
  const layer = tree.query(LAYER);
  assert.ok(layer !== null, message);
  assert.equal(layer.hasAttribute("popover"), false, message);
  assert.equal(layer.style.display, "contents", message);
  assert.ok(tree.getByTestId("panel").parentElement === layer, message);
}

await describe("AnchorLayerPrimitive", async () => {
  await it("lays its children over the parent element in the top layer", () => {
    const { tree, calls, unmount } = renderWithPopover(anchored());
    try {
      const layer = tree.query(LAYER);
      assert.ok(layer !== null);
      assert.equal(layer.getAttribute("popover"), "manual");
      assert.equal(layer.style.left, "40px");
      assert.equal(layer.style.top, "60px");
      assert.equal(layer.style.width, "200px");
      assert.equal(layer.style.height, "36px");
      // Only the panel itself can be pressed, not the control below the layer.
      assert.equal(layer.style.pointerEvents, "none");
      assert.deepEqual(calls, ["showPopover"]);

      // The panel keeps its place in the document, and with it focus order and events.
      assert.ok(layer.contains(tree.getByTestId("panel")));
      assert.ok(tree.getByTestId("anchor").contains(layer));
    } finally {
      unmount();
    }
    assert.deepEqual(calls, ["showPopover", "hidePopover"]);
  });

  await it("follows the parent element while the page scrolls", () => {
    const { tree, unmount } = renderWithPopover(anchored());
    try {
      Object.defineProperty(tree.getByTestId("anchor"), "getBoundingClientRect", {
        value: () => ({ x: 40, y: 12, left: 40, top: 12, width: 200, height: 36 }),
      });
      act(() => {
        document.dispatchEvent(new Event("scroll"));
      });
      assert.equal(tree.query(LAYER)?.style.top, "12px");
    } finally {
      unmount();
    }
  });

  await it("leaves the children in place without `popover`, with `layout.topLayer` off, and on the server", () => {
    const inPlace = DomTestController.renderWeb(anchored());
    try {
      expectNoBox(inPlace, "a browser without popovers");
    } finally {
      inPlace.unmount();
    }

    const { tree, calls, unmount } = renderWithPopover(anchored(false));
    try {
      expectNoBox(tree, "`topLayer: false`");
      assert.deepEqual(calls, []);
    } finally {
      unmount();
    }

    const html = DomTestController.renderSsr(anchored());
    assert.ok(html.includes('data-testid="panel"'));
    assert.ok(html.includes('data-vx-anchor-layer="true"'));
    assert.ok(!html.includes("popover="));
  });
});
