import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { PanelContent } from "../../../../../dist/shared/components/panel-content/index.js";

import type { ReactElement, ReactNode } from "react";

const PANEL_STYLE = { padding: 24, gap: 16 } as const;

/** Content of a panel that has a header and no footer. */
function panelWith(children: ReactNode): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { preset: "flat" } },
    createElement(
      PanelContent,
      { ariaLabelledBy: "title", hasFooter: false, hasHeader: true, panelStyle: PANEL_STYLE },
      children,
    ),
  );
}

/** Runs `inspect` in a page where every element shows 100 of its 300 pixels. */
async function withScrollingBoxes(inspect: () => Promise<void>): Promise<void> {
  const heights = { clientHeight: 100, scrollHeight: 300 };
  for (const [name, value] of Object.entries(heights)) {
    Object.defineProperty(HTMLElement.prototype, name, { configurable: true, value });
  }
  try {
    await inspect();
  } finally {
    for (const name of Object.keys(heights)) {
      Reflect.deleteProperty(HTMLElement.prototype, name);
    }
  }
}

function scrollingBoxOf(container: Element): HTMLElement {
  const box = [...container.querySelectorAll("div")].find(
    (element) => element.style.overflowY === "auto",
  );
  assert.ok(box !== undefined);
  return box;
}

await describe("PanelContent", async () => {
  await it("reaches the edges of its panel and leaves its content in place", () => {
    const tree = DomTestController.renderWeb(panelWith("Text"));
    try {
      const { style } = scrollingBoxOf(tree.container);
      // The panel's padding at the sides and below, and a part of the gap to the header.
      assert.deepEqual(
        [style.marginTop, style.marginRight, style.marginBottom, style.marginLeft],
        ["-8px", "-24px", "-24px", "-24px"],
      );
      assert.deepEqual(
        [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
        ["8px", "24px", "24px", "24px"],
      );
      assert.equal(style.borderBottomLeftRadius, "inherit");
      assert.equal(Number.parseFloat(style.borderTopLeftRadius), 0);
    } finally {
      tree.unmount();
    }
  });

  await it("takes the focus while it scrolls and nothing in it does", async () => {
    // Sizes belong to a page, so it has to exist first.
    const tree = DomTestController.renderWeb(createElement("main"));
    try {
      await withScrollingBoxes(async () => {
        tree.rerender(panelWith("A long text"));
        const box = scrollingBoxOf(tree.container);
        assert.equal(box.getAttribute("tabindex"), "0");
        assert.equal(box.getAttribute("role"), "group");
        assert.equal(box.getAttribute("aria-labelledby"), "title");

        await act(async () => {
          tree.rerender(panelWith(createElement("button", { type: "button" }, "Save")));
          await Promise.resolve();
        });
        assert.equal(box.hasAttribute("tabindex"), false);
        assert.equal(box.hasAttribute("role"), false);

        await act(async () => {
          box.querySelector("button")?.setAttribute("disabled", "");
          await Promise.resolve();
        });
        assert.equal(box.getAttribute("tabindex"), "0");
      });
    } finally {
      tree.unmount();
    }
  });

  await it("is no stop of the keyboard while all of its content is visible", () => {
    const tree = DomTestController.renderWeb(panelWith("Text"));
    try {
      assert.equal(scrollingBoxOf(tree.container).hasAttribute("tabindex"), false);
    } finally {
      tree.unmount();
    }
    assert.equal(DomTestController.renderSsr(panelWith("Text")).includes("tabindex"), false);
  });
});
