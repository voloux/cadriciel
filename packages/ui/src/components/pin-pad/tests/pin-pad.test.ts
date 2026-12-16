import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { PinPad, buildPinPadDigits } from "../../../../dist/components/pin-pad/index.js";

await describe("PinPad", async () => {
  await it("enters digits, supports backspace and biometrics, and fires onComplete", () => {
    let lastValue = "";
    let completed = "";
    let biometricCalls = 0;

    const tree = renderWeb(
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

    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(PinPad, { length: 6, scrambled: true, scrambleSeed: 42 }),
      ),
    );
    assert.ok(html.includes("0 of 6 digits entered"));
  });
  await it("exposes entry progress as live-region text, not only as an aria-label", () => {
    const tree = renderWeb(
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
});
