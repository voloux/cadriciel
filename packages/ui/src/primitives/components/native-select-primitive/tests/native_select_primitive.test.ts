import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { NativeSelectPrimitive } from "../../../../../dist/primitives/components/native-select-primitive/index.web.js";

await describe("NativeSelectPrimitive", async () => {
  await it("renders select with placeholder, ungrouped and grouped options, and ARIA attributes", () => {
    let focused = 0;
    let blurred = 0;

    const tree = DomTestController.renderWeb(
      createElement(NativeSelectPrimitive, {
        testId: "country-select",
        name: "country",
        value: "us",
        placeholder: "Choose a country",
        ariaLabel: "Country",
        ariaInvalid: true,
        required: true,
        options: [
          { value: "us", label: "United States" },
          { value: "ca", label: "Canada", disabled: true },
          { value: "de", label: "Germany", group: "Europe" },
          { value: "fr", label: "France", group: "Europe" },
        ],
        onFocus: () => {
          focused += 1;
        },
        onBlur: () => {
          blurred += 1;
        },
      }),
    );

    try {
      const select = tree.getByTestId("country-select");
      assert.equal(select.tagName, "SELECT");
      assert.equal(select.getAttribute("data-vx-native-select"), "true");
      assert.equal(select.getAttribute("aria-label"), "Country");
      assert.equal(select.getAttribute("aria-invalid"), "true");
      assert.equal(select.hasAttribute("required"), true);

      const optgroups = select.querySelectorAll("optgroup");
      assert.equal(optgroups.length, 1);
      assert.equal(optgroups.item(0).getAttribute("label"), "Europe");

      const options = select.querySelectorAll("option");
      assert.equal(options.length, 5);
      assert.equal(options.item(0).textContent, "Choose a country");
      assert.equal(options.item(0).hasAttribute("disabled"), true);
      assert.equal(options.item(0).hasAttribute("hidden"), true);
      assert.equal(options.item(2).hasAttribute("disabled"), true);

      act(() => {
        select.focus();
        select.blur();
      });
      assert.equal(focused, 1);
      assert.equal(blurred, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders hidden input in hiddenOnly mode when name is set and null otherwise", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        { testId: "hidden-host" },
        createElement(NativeSelectPrimitive, { hiddenOnly: true, name: "plan", value: "pro" }),
        createElement(NativeSelectPrimitive, { hiddenOnly: true, value: "ignored" }),
      ),
    );

    try {
      const host = tree.getByTestId("hidden-host");
      const inputs = host.querySelectorAll('input[type="hidden"]');
      assert.equal(inputs.length, 1);
      assert.equal(inputs.item(0).getAttribute("name"), "plan");
      assert.equal(inputs.item(0).getAttribute("value"), "pro");
    } finally {
      tree.unmount();
    }
  });
});
