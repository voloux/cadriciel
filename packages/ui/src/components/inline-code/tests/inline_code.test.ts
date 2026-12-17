import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  InlineCode,
  InlineCodeController,
  InlineCodeModel,
  InlineCodeStyleResolver,
} from "../../../../dist/components/inline-code/index.js";

await describe("InlineCode", async () => {
  await it("renders recessed monospaced inline code chip", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(InlineCode, { testId: "token-chip", tone: "brand" }, "pnpm build"),
      ),
    );

    try {
      const chip = tree.getByTestId("token-chip");
      assert.equal(chip.tagName, "SPAN");
      assert.ok(chip.textContent.includes("pnpm build"));
      assert.ok(chip.querySelector("code") !== null);
    } finally {
      tree.unmount();
    }
  });

  await it("renders interactive button when copyable is true", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(InlineCode, { testId: "copy-chip", copyable: true }, "voloux.config.ts"),
      ),
    );

    try {
      const button = tree.getByTestId("copy-chip");
      assert.equal(button.tagName, "BUTTON");
      assert.equal(button.getAttribute("aria-label"), "Copy voloux.config.ts");

      // A polite status region sits next to the button so the copy confirmation is announced.
      const status = tree.container.querySelector('[role="status"]');
      assert.ok(status !== null);
      assert.equal(status.getAttribute("aria-live"), "polite");
      assert.equal(status.textContent, "");
      assert.equal(button.contains(status), false);
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(InlineCode, null, "npm test"),
      ),
    );
    assert.ok(html.includes("<code"));
    assert.ok(html.includes("npm test"));
    assert.ok(html.includes('translate="no"'));
  });

  await it("manages copyable interaction state via InlineCodeModel and InlineCodeController", () => {
    const model = new InlineCodeModel({
      tone: "brand",
      copyable: true,
      childrenText: "pnpm lint",
      systemReducedMotion: false,
      configReducedMotion: "system",
    });
    const controller = new InlineCodeController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().resolvedCopyValue, "pnpm lint");
    controller.setHovered(true);
    controller.setPressed(true);
    assert.equal(controller.getState().hovered, true);
    assert.equal(controller.getState().pressed, true);
    assert.equal(typeof InlineCodeStyleResolver.resolve, "function");
  });
});
