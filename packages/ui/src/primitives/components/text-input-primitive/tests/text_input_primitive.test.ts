import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { TextInputPrimitive } from "../../../../../dist/primitives/components/text-input-primitive/index.web.js";

await describe("TextInputPrimitive", async () => {
  await it("handles single-line, secureTextEntry, multiline, ARIA attributes, and onSubmit", () => {
    let submittedValue = "";
    let changedValue = "";

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(TextInputPrimitive, {
          testId: "input-single",
          value: "hello",
          ariaLabel: "Greeting",
          ariaInvalid: true,
          ariaRequired: true,
          onChangeText: (val: string) => {
            changedValue = val;
          },
          onSubmit: (val: string) => {
            submittedValue = val;
          },
        }),
        createElement(TextInputPrimitive, { testId: "input-password", secureTextEntry: true }),
        createElement(TextInputPrimitive, { testId: "input-multi", multiline: true, rows: 4 }),
      ),
    );

    try {
      const input = tree.getByTestId("input-single");
      assert.equal(input.tagName, "INPUT");
      assert.equal(input.getAttribute("aria-invalid"), "true");
      assert.equal(input.getAttribute("aria-required"), "true");

      DomTestController.dispatchKey(input, "Enter");
      assert.equal(submittedValue, "hello");
      assert.equal(changedValue, "");

      const password = tree.getByTestId("input-password");
      assert.equal(password.getAttribute("type"), "password");

      const multi = tree.getByTestId("input-multi");
      assert.equal(multi.tagName, "TEXTAREA");
      assert.equal(multi.getAttribute("rows"), "4");
    } finally {
      tree.unmount();
    }
  });

  await it("guards onSubmit when readOnly, forwards ariaLabelledBy, and ignores IME-confirm Enter", () => {
    let readOnlySubmits = 0;
    let imeSubmits = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(TextInputPrimitive, {
          testId: "ti-readonly",
          value: "abc",
          readOnly: true,
          ariaLabelledBy: "lbl-1",
          onSubmit: () => {
            readOnlySubmits += 1;
          },
        }),
        createElement(TextInputPrimitive, {
          testId: "ime-input",
          defaultValue: "kana",
          onSubmit: () => {
            imeSubmits += 1;
          },
        }),
      ),
    );

    try {
      const readOnlyInput = tree.getByTestId("ti-readonly");
      assert.equal(readOnlyInput.getAttribute("aria-labelledby"), "lbl-1");
      DomTestController.dispatchKey(readOnlyInput, "Enter");
      assert.equal(readOnlySubmits, 0);

      const imeInput = tree.getByTestId("ime-input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        });
        Object.defineProperty(event, "keyCode", { value: 229 });
        imeInput.dispatchEvent(event);
      });
      assert.equal(imeSubmits, 0);

      DomTestController.dispatchKey(imeInput, "Enter");
      assert.equal(imeSubmits, 1);
    } finally {
      tree.unmount();
    }
  });
});
