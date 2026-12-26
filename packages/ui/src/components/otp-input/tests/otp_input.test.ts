import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  OtpInput,
  OtpInputController,
  OtpInputModel,
} from "../../../../dist/components/otp-input/index.js";

function setInputValue(element: HTMLElement, nextValue: string): void {
  if (!(element instanceof HTMLInputElement)) {
    throw new TypeError("Expected HTMLInputElement");
  }
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(element, nextValue);
  const propsKey = Object.keys(element).find((key) => key.startsWith("__reactProps$"));
  if (propsKey === undefined) {
    throw new Error("React props not found on element");
  }
  const reactProps: unknown = Reflect.get(element, propsKey);
  if (typeof reactProps === "object" && reactProps !== null && "onChange" in reactProps) {
    const handler: unknown = Reflect.get(reactProps, "onChange");
    if (typeof handler === "function") {
      act(() => {
        Reflect.apply(handler, undefined, [{ target: element, currentTarget: element }]);
      });
    }
  }
}

await describe("OtpInput", async () => {
  await it("distributes pasted codes, supports backspace stepping, and fires onComplete", () => {
    let lastValue = "";
    let completedValue = "";

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(OtpInput, {
          length: 4,
          invalid: true,
          testId: "otp",
          onChange: (val) => {
            lastValue = val;
          },
          onComplete: (val) => {
            completedValue = val;
          },
        }),
      ),
    );

    try {
      const cell0 = tree.getByTestId("otp-cell-0");
      const cell3 = tree.getByTestId("otp-cell-3");
      assert.equal(cell0.getAttribute("aria-invalid"), "true");

      setInputValue(cell0, "4829");
      assert.equal(lastValue, "4829");
      assert.equal(completedValue, "4829");

      DomTestController.dispatchKey(cell3, "Backspace");
      assert.equal(lastValue, "482");

      DomTestController.dispatchKey(cell3, "Backspace");
      assert.equal(lastValue, "48");
    } finally {
      tree.unmount();
    }
  });

  await it("renders segmented cells in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(OtpInput, { length: 6, defaultValue: "123" }),
      ),
    );
    assert.ok(html.includes("Digit 1 of 6"));
    assert.ok(html.includes("Digit 6 of 6"));
    assert.ok(html.toLowerCase().includes('autocomplete="one-time-code"'));
    // The cells get narrower in a narrow container.
    assert.match(html, /grid-template-columns:repeat\(6, minmax\(0, \d+px\)\)/u);
  });

  await it("keeps the cells left-to-right in RTL layouts and labels alphanumeric cells as characters", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat", layout: { direction: "rtl" } } },
        createElement(OtpInput, { length: 4, alphanumeric: true }),
      ),
    );
    assert.ok(html.includes('dir="ltr"'));
    assert.ok(html.includes("Character 1 of 4"));
  });

  await it("distributes codes and handles backspace via OtpInputModel and OtpInputController", () => {
    const model = new OtpInputModel("", 4, false, false);
    const controller = new OtpInputController(model);
    let completed = "";
    controller.syncOptions({
      controlled: false,
      length: 4,
      alphanumeric: false,
      disabled: false,
      invalid: false,
      onComplete: (val) => {
        completed = val;
      },
    });
    controller.handleCellChange(0, "1234");
    assert.equal(controller.getState().value, "1234");
    assert.equal(completed, "1234");
    controller.handleCellKeyDown(3, { key: "Backspace", preventDefault: () => undefined });
    assert.equal(controller.getState().value, "123");
  });

  await it("reports every full code once, also when a digit of it is replaced", () => {
    const completed: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(OtpInput, {
          length: 4,
          testId: "otp",
          onComplete: (code) => {
            completed.push(code);
          },
        }),
      ),
    );
    try {
      setInputValue(tree.getByTestId("otp-cell-0"), "4829");
      // The app says that the code is wrong, and people type over a digit.
      setInputValue(tree.getByTestId("otp-cell-2"), "27");
      setInputValue(tree.getByTestId("otp-cell-3"), "99");
      assert.deepEqual(completed, ["4829", "4879"], "the last digit stays the same");
      DomTestController.dispatchKey(tree.getByTestId("otp-cell-3"), "Backspace");
      setInputValue(tree.getByTestId("otp-cell-3"), "9");
      assert.deepEqual(completed, ["4829", "4879", "4879"]);
    } finally {
      tree.unmount();
    }
  });

  await it("reads the digits of other keyboards", () => {
    const controller = new OtpInputController("", 4);
    for (const [index, digit] of ["\uFF14", "٨", "२", "9"].entries()) {
      controller.handleCellChange(index, digit);
    }
    assert.equal(controller.getState().value, "4829");
  });
});
