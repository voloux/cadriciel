import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  buildPinPadDigits,
  PinPad,
  PinPadController,
  PinPadModel,
} from "../../../../dist/components/pin-pad/index.js";

await describe("PinPad", async () => {
  await it("enters digits, supports backspace and biometrics, and fires onComplete", () => {
    let lastValue = "";
    let completed = "";
    let biometricCalls = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(PinPad, {
          length: 4,
          showBiometric: true,
          biometricLabel: "Face ID",
          testId: "pin",
          onChange: (val) => {
            lastValue = val;
          },
          onComplete: (val) => {
            completed = val;
          },
          onBiometric: () => {
            biometricCalls += 1;
          },
        }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("pin-key-1").click();
      });
      act(() => {
        tree.getByTestId("pin-key-2").click();
      });
      assert.equal(lastValue, "12");

      act(() => {
        tree.getByTestId("pin-backspace").click();
      });
      assert.equal(lastValue, "1");

      act(() => {
        tree.getByTestId("pin-key-9").click();
      });
      act(() => {
        tree.getByTestId("pin-key-0").click();
      });
      act(() => {
        tree.getByTestId("pin-key-5").click();
      });
      assert.equal(lastValue, "1905");
      assert.equal(completed, "1905");

      act(() => {
        tree.getByTestId("pin-biometric").click();
      });
      assert.equal(biometricCalls, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("scrambles digits deterministically and renders in SSR", () => {
    const standard = buildPinPadDigits(false);
    const scrambled = buildPinPadDigits(true, 42);
    assert.equal(standard.length, 10);
    assert.equal(scrambled.length, 10);
    assert.notDeepEqual(scrambled, standard);
    assert.deepEqual(scrambled.toSorted(), standard.toSorted());

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(PinPad, { length: 6, scrambled: true, scrambleSeed: 42 }),
      ),
    );
    assert.ok(html.includes("0 of 6 digits entered"));
  });

  await it("exposes entry progress as live-region text, not only as an aria-label", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(PinPad, { length: 4, testId: "pin-live" }),
      ),
    );

    try {
      const status = tree.getByTestId("pin-live-dots");
      assert.equal(status.getAttribute("role"), "status");
      assert.equal(status.textContent, "0 of 4 digits entered");
      act(() => {
        tree.getByTestId("pin-live-key-7").click();
      });
      assert.equal(status.textContent, "1 of 4 digits entered");
    } finally {
      tree.unmount();
    }
  });

  await it("manages pin digits, backspace, and clear via PinPadModel and PinPadController", () => {
    const model = new PinPadModel("", 4, false);
    const controller = new PinPadController(model);
    let completed = "";
    controller.syncOptions({
      controlled: false,
      length: 4,
      disabled: false,
      invalid: false,
      onComplete: (val) => {
        completed = val;
      },
    });
    assert.equal(controller.handleDigitPress("1"), "step");
    assert.equal(controller.handleDigitPress("2"), "step");
    assert.equal(controller.handleBackspace(), true);
    assert.equal(controller.getState().value, "1");
    controller.handleDigitPress("3");
    controller.handleDigitPress("4");
    assert.equal(controller.handleDigitPress("5"), "complete");
    assert.equal(completed, "1345");
    assert.equal(controller.handleClearAll(), true);
    assert.equal(controller.getState().value, "");
  });
});
