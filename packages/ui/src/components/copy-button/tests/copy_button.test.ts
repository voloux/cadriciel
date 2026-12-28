import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  CopyButton,
  CopyButtonController,
  CopyButtonModel,
} from "../../../../dist/components/copy-button/index.js";

await describe("CopyButton", async () => {
  await it("copies value, announces in polite live region, and invokes onCopy", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    let copiedText = "";
    let callbackValue = "";
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CopyButton, {
          value: async () => {
            await Promise.resolve();
            return "vx_token_123";
          },
          label: "Copy key",
          cooldownMs: 200,
          testId: "copy-btn",
          onCopy: (val: string) => {
            callbackValue = val;
          },
        }),
      ),
    );

    const originalClipboard = navigator.clipboard;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string): Promise<void> => {
          await Promise.resolve();
          copiedText = text;
        },
      },
    });

    try {
      const btn = tree.getByTestId("copy-btn");
      await act(async () => {
        btn.click();
        await Promise.resolve();
        await Promise.resolve();
      });

      assert.equal(copiedText, "vx_token_123");
      assert.equal(callbackValue, "vx_token_123");
      const live = tree.getByTestId("copy-btn-live");
      assert.equal(live.getAttribute("aria-live"), "polite");
      assert.equal(live.textContent, "Copied to clipboard");
    } finally {
      tree.unmount();
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: originalClipboard,
      });
    }
  });

  await it("renders SSR markup without browser globals", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(CopyButton, { value: "hello", label: "Copy" }),
      ),
    );
    assert.ok(html.includes('aria-live="polite"'));
    assert.ok(html.includes("Copy"));
  });

  await it("names icon-only buttons generically but keeps a visible label as the accessible name", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { button: { textTransform: "uppercase" } } } },
        createElement(CopyButton, { value: "a", label: "Copy key", testId: "labelled" }),
        createElement(CopyButton, { value: "b", testId: "icon-only" }),
      ),
    );
    try {
      assert.equal(tree.getByTestId("labelled").getAttribute("aria-label"), null);
      assert.equal(tree.getByTestId("icon-only").getAttribute("aria-label"), "Copy to clipboard");
      assert.ok(tree.getByTestId("labelled").innerHTML.includes("text-transform: uppercase"));
    } finally {
      tree.unmount();
    }
  });

  await it("manages copy failure, tone, icon, and surface states via CopyButtonModel and CopyButtonController", () => {
    const model = new CopyButtonModel({ disabled: false });
    const controller = new CopyButtonController(model);
    controller.syncExternal(false, 5000);

    assert.equal(controller.canTriggerCopy(), true);
    assert.equal(controller.resolveSurfaceState(), "rest");
    assert.equal(controller.resolveIconName(false), "copy");
    assert.equal(controller.resolveTone("neutral", true), "success");
    assert.equal(controller.resolveIconName(true), "check-lg");
    assert.equal(controller.resolveLiveAnnouncement(true), "Copied to clipboard");

    controller.markCopyFailure();
    assert.equal(controller.resolveSurfaceState(), "invalid");
    assert.equal(controller.resolveTone("neutral", false), "danger");
    assert.equal(controller.resolveIconName(false), "exclamation-circle");
    assert.equal(controller.resolveLiveAnnouncement(false), "Failed to copy to clipboard");

    controller.markCopySuccess();
    assert.equal(controller.resolveSurfaceState(), "rest");

    controller.syncExternal(true, 5000);
    assert.equal(controller.canTriggerCopy(), false);
    assert.equal(controller.resolveSurfaceState(), "disabled");
    controller.unmount();
  });
});
