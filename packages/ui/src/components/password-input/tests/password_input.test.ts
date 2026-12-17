import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  evaluatePasswordStrength,
  PasswordInput,
  PasswordInputController,
  PasswordInputModel,
} from "../../../../dist/components/password-input/index.js";

await describe("PasswordInput", async () => {
  await it("toggles password visibility, displays caps lock pill, and renders strength meter", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(PasswordInput, {
          defaultValue: "Sup3r!StrongPass",
          showStrengthMeter: true,
          capsLockActive: true,
          testId: "pwd",
        }),
      ),
    );

    try {
      const input = tree.getByTestId("pwd");
      assert.equal(input.getAttribute("type"), "password");

      const toggle = tree.getByTestId("pwd-toggle");
      assert.equal(toggle.getAttribute("aria-pressed"), "false");
      act(() => {
        toggle.click();
      });
      assert.equal(input.getAttribute("type"), "text");
      assert.equal(toggle.getAttribute("aria-pressed"), "true");

      const caps = tree.getByTestId("pwd-caps-lock");
      assert.equal(caps.textContent, "CAPS");

      const meter = tree.getByTestId("pwd-strength");
      assert.equal(meter.getAttribute("aria-valuenow"), "4");
      assert.ok(meter.textContent.includes("Strong"));
    } finally {
      tree.unmount();
    }
  });

  await it("scores entropy tiers from weak to strong and renders SSR cleanly", () => {
    assert.equal(evaluatePasswordStrength("abc").level, "weak");
    assert.equal(evaluatePasswordStrength("abcdefgh").level, "weak");
    assert.equal(evaluatePasswordStrength("Abcdefgh").level, "fair");
    assert.equal(evaluatePasswordStrength("Abcdefg1").level, "good");
    assert.equal(evaluatePasswordStrength("Abcdefgh123!").level, "strong");

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(PasswordInput, { label: "Password", showStrengthMeter: true }),
      ),
    );
    assert.ok(html.includes('type="password"'));
    assert.ok(html.includes('role="meter"'));
  });

  await it("announces strength through a polite live region and keeps the toggle name stable", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(PasswordInput, {
          defaultValue: "Sup3r!StrongPass",
          showStrengthMeter: true,
          testId: "pwd-live",
        }),
      ),
    );

    try {
      const live = tree.getByTestId("pwd-live-strength-live");
      assert.equal(live.getAttribute("aria-live"), "polite");
      assert.equal(live.textContent, "Password strength: Strong");

      const toggle = tree.getByTestId("pwd-live-toggle");
      assert.equal(toggle.getAttribute("aria-label"), "Show password");
      act(() => {
        toggle.click();
      });
      assert.equal(toggle.getAttribute("aria-label"), "Show password");
      assert.equal(toggle.getAttribute("aria-pressed"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("manages reveal, caps lock, and strength via PasswordInputModel and PasswordInputController", () => {
    const model = new PasswordInputModel("Abcdefgh123!", false);
    const controller = new PasswordInputController(model);
    assert.equal(controller.getStrength().score, 4);
    assert.equal(controller.getState().revealed, false);
    controller.handleToggleReveal();
    assert.equal(controller.getState().revealed, true);
    controller.handleKeyDown({ key: "A", getModifierState: (mod) => mod === "CapsLock" });
    assert.equal(controller.getState().detectedCapsLock, true);
  });
});
