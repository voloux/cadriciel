import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Kbd } from "../../../../dist/components/kbd/index.js";

await describe("Kbd", async () => {
  await it("formats platform-aware modifiers for macOS vs Windows/Linux", () => {
    const tree = renderWeb(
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

  await it("applies pressed visual bevel state", () => {
    const tree = renderWeb(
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
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Kbd, { keys: ["mod", "shift", "P"], platform: "mac" }),
      ),
    );
    assert.ok(html.includes("<kbd"));
    assert.ok(html.includes("⌘"));
  });
});
