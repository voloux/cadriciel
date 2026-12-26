import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  InlineCode,
  InlineCodeController,
  InlineCodeModel,
  InlineCodeStyleResolver,
} from "../../../../dist/components/inline-code/index.js";

import type { InlineCodeStyles } from "../../../../dist/components/inline-code/index.js";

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

  await it("styles its text, its chip, and its place in the layout separately", () => {
    const config = ConfigController.resolve({ preset: "elevated" });
    const resolve = (text: string, copyable = false): InlineCodeStyles =>
      InlineCodeStyleResolver.resolve({
        tokens: TokenCompilerController.compile(config),
        config,
        scheme: "light",
        state: new InlineCodeModel({
          copyable,
          childrenText: text,
          systemReducedMotion: false,
          configReducedMotion: "system",
        }).getState(),
        style: { color: "red", fontSize: 20, backgroundColor: "gold", marginTop: 4 },
        text,
      });

    const plain = resolve("npm i");
    assert.deepEqual([plain.codeStyle.color, plain.codeStyle.fontSize], ["red", 20]);
    assert.equal(plain.codeStyle.backgroundColor, undefined);
    assert.deepEqual([plain.chipStyle.backgroundColor, plain.chipStyle.marginTop], ["gold", 4]);
    const copyable = resolve("npm i", true);
    assert.deepEqual(
      [copyable.buttonStyle.marginTop, copyable.chipStyle.marginTop],
      [4, undefined],
    );

    // Short code stays in one piece beside long text, in a chip and in a button.
    assert.equal(plain.chipStyle.flexShrink, 0);
    assert.equal(copyable.buttonStyle.flexShrink, 0);
    assert.equal(resolve("pnpm --filter ui run build").chipStyle.flexShrink, undefined);

    // Short words stay in one piece. A path may break anywhere, but not after every letter.
    assert.equal(plain.codeStyle.overflowWrap, "break-word");
    assert.equal(plain.chipStyle.minWidth, undefined);
    const path = resolve("packages/ui/src/components/index.ts");
    assert.equal(path.codeStyle.overflowWrap, "anywhere");
    assert.ok(Number(path.chipStyle.minWidth) >= 96);
  });
});
