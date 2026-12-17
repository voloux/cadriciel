import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Kbd,
  KbdController,
  KbdModel,
  KbdStyleResolver,
  formatKbdSequence,
} from "../../../../dist/components/kbd/index.js";

await describe("Kbd", async () => {
  await it("formats platform-aware modifiers for macOS vs Windows/Linux", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Kbd, { keys: ["mod", "K"], platform: "mac", testId: "kbd-mac" }),
        createElement(Kbd, { keys: ["mod", "K"], platform: "windows", testId: "kbd-win" }),
      ),
    );

    try {
      const mac = tree.getByTestId("kbd-mac");
      assert.equal(mac.getAttribute("aria-label"), "Command + K");
      const macKeys = [...mac.querySelectorAll("kbd")].map((el) => el.textContent);
      assert.deepEqual(macKeys, ["⌘", "K"]);

      const win = tree.getByTestId("kbd-win");
      assert.equal(win.getAttribute("aria-label"), "Control + K");
      const winKeys = [...win.querySelectorAll("kbd")].map((el) => el.textContent);
      assert.deepEqual(winKeys, ["Ctrl", "K"]);
    } finally {
      tree.unmount();
    }
  });

  await it("exposes the shortcut as one labelled image and keeps Delete distinct from Backspace", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Kbd, { keys: ["ctrl", "delete"], platform: "windows", testId: "kbd-del" }),
        createElement(Kbd, { keys: ["backspace"], platform: "windows", testId: "kbd-back" }),
        createElement(Kbd, { keys: ["delete"], platform: "mac", testId: "kbd-mac-del" }),
      ),
    );

    try {
      const del = tree.getByTestId("kbd-del");
      assert.equal(del.getAttribute("role"), "img");
      assert.equal(del.getAttribute("aria-label"), "Control + Delete");
      assert.deepEqual(
        [...del.querySelectorAll("kbd")].map((el) => el.textContent),
        ["Ctrl", "Del"],
      );

      const back = tree.getByTestId("kbd-back");
      assert.equal(back.getAttribute("aria-label"), "Backspace");
      assert.equal(back.querySelector("kbd")?.textContent, "⌫");

      const macDel = tree.getByTestId("kbd-mac-del");
      assert.equal(macDel.getAttribute("aria-label"), "Delete");
      assert.equal(macDel.querySelector("kbd")?.textContent, "⌫");
    } finally {
      tree.unmount();
    }
  });

  await it("applies pressed visual bevel state", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(Kbd, { keys: ["enter"], pressed: true, testId: "kbd-pressed" }),
      ),
    );

    try {
      const pressed = tree.getByTestId("kbd-pressed");
      const frame = pressed.querySelector("[data-vx-state='press']");
      assert.ok(frame !== null);
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Kbd, { keys: ["mod", "shift", "P"], platform: "mac" }),
      ),
    );
    assert.ok(html.includes("<kbd"));
    assert.ok(html.includes("⌘"));
    assert.ok(html.includes('translate="no"'));
  });

  await it("resolves platform and sequence state via KbdModel and KbdController", () => {
    const model = new KbdModel({
      platform: "mac",
      detectedApple: false,
      size: "md",
      pressed: true,
    });
    const controller = new KbdController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().isApple, true);
    assert.equal(controller.getState().size, "md");
    assert.equal(controller.getState().pressed, true);

    const sequence = KbdController.formatSequence(["mod", "K"], true);
    assert.equal(sequence.ariaLabel, "Command + K");
    assert.equal(KbdController.getServerIsApple(), false);
    assert.equal(typeof formatKbdSequence, "function");
    assert.equal(typeof KbdStyleResolver.resolve, "function");
  });
});
