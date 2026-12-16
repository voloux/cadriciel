import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { dispatchKey, dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Tooltip } from "../../../../dist/components/tooltip/index.js";

await describe("Tooltip", async () => {
  await it("renders tooltip in tooltip z-layer with role=tooltip on hover and closes on leave/Escape", () => {
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Tooltip,
          { content: "Copy link", placement: "top", delayMs: 0, testId: "copy-tip" },
          createElement("button", { type: "button" }, "Copy"),
        ),
      ),
    );

    try {
      const host = tree.getByTestId("copy-tip");
      assert.equal(document.body.querySelector('[data-testid="copy-tip-content"]'), null);

      dispatchPointer(host, "pointerover");
      const content = document.body.querySelector<HTMLElement>('[data-testid="copy-tip-content"]');
      assert.ok(content !== null);
      assert.equal(content.getAttribute("role"), "tooltip");
      assert.ok(content.textContent.includes("Copy link"));
      assert.equal(host.getAttribute("aria-describedby"), content.id);

      const layer = document.body.querySelector<HTMLElement>('[data-testid="copy-tip-layer"]');
      assert.ok(layer !== null);
      assert.equal(layer.style.zIndex, "700");

      dispatchKey(host, "Escape");
      assert.equal(document.body.querySelector('[data-testid="copy-tip-content"]'), null);

      dispatchPointer(host, "pointerover");
      assert.ok(document.body.querySelector('[data-testid="copy-tip-content"]') !== null);
      dispatchPointer(host, "pointerout");
      assert.equal(document.body.querySelector('[data-testid="copy-tip-content"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("supports controlled open state and SSR rendering", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Tooltip,
          { open: true, content: "Keyboard shortcut", placement: "bottom" },
          createElement("span", null, "Help"),
        ),
      ),
    );
    assert.ok(html.includes('role="tooltip"'));
    assert.ok(html.includes("Keyboard shortcut"));
  });

  await it("dismisses a pointer-opened tooltip on Escape when focus is outside it", () => {
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Tooltip,
          { content: "Archive", delayMs: 0, testId: "esc-tip" },
          createElement("button", { type: "button" }, "Archive"),
        ),
      ),
    );

    try {
      dispatchPointer(tree.getByTestId("esc-tip"), "pointerover");
      assert.ok(document.body.querySelector('[data-testid="esc-tip-content"]') !== null);

      dispatchKey(document.body, "Escape");
      assert.equal(document.body.querySelector('[data-testid="esc-tip-content"]'), null);
    } finally {
      tree.unmount();
    }
  });
});
