import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  defaultPhoneCountries,
  formatPhoneDisplay,
  PhoneInput,
  PhoneInputController,
  PhoneInputModel,
} from "../../../../dist/components/phone-input/index.js";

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

await describe("PhoneInput", async () => {
  await it("normalizes phone numbers to E.164 and supports searchable country selection", () => {
    let lastFormatted = "";
    let lastE164: string | null = null;
    let lastCountry = "";

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(PhoneInput, {
          testId: "phone",
          defaultCountryCode: "US",
          onChange: (formatted, e164, details) => {
            lastFormatted = formatted;
            lastE164 = e164;
            lastCountry = details.countryCode;
          },
        }),
      ),
    );

    try {
      const input = tree.getByTestId("phone-input");
      setInputValue(input, "4155550199");
      assert.equal(lastFormatted, "(415) 555-0199");
      assert.equal(lastE164, "+14155550199");
      assert.equal(lastCountry, "US");

      const trigger = tree.getByTestId("phone-country-trigger");
      act(() => {
        trigger.click();
      });

      const search = tree.getByTestId("phone-country-search");
      setInputValue(search, "United Kingdom");

      const gbOption = tree.getByTestId("phone-country-GB");
      act(() => {
        gbOption.click();
      });

      assert.equal(lastCountry, "GB");
      assert.equal(lastE164, "+444155550199");
      assert.ok(trigger.textContent.includes("+44"));
    } finally {
      tree.unmount();
    }
  });

  await it("formats local display numbers and renders cleanly in SSR", () => {
    assert.equal(formatPhoneDisplay("4155550199", "+1"), "(415) 555-0199");
    assert.equal(formatPhoneDisplay("7911123456", "+44"), "791 112 345 6");

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(PhoneInput, { defaultCountryCode: "DE", defaultValue: "15123456789" }),
      ),
    );
    assert.ok(html.includes("+49"));
  });

  await it("emits a single id, focuses the country search on open, and moves one option per arrow key", () => {
    const countryChanges: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(PhoneInput, {
          id: "phone-field",
          testId: "kb-phone",
          defaultCountryCode: "US",
          onCountryChange: (country) => {
            countryChanges.push(country.code);
          },
        }),
      ),
    );

    try {
      const doc = tree.container.ownerDocument;
      assert.equal(tree.container.querySelectorAll("#phone-field").length, 1);

      const trigger = tree.getByTestId("kb-phone-country-trigger");
      act(() => {
        trigger.click();
      });
      const search = tree.getByTestId("kb-phone-country-search");
      assert.equal(doc.activeElement, search);
      assert.equal(search.getAttribute("role"), "combobox");
      assert.ok((search.getAttribute("aria-activedescendant") ?? "").endsWith("-US"));

      act(() => {
        search.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      assert.ok((search.getAttribute("aria-activedescendant") ?? "").endsWith("-CA"));

      act(() => {
        search.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      });
      assert.deepEqual(countryChanges, ["CA"]);
      assert.equal(tree.container.querySelector('[role="listbox"]'), null);
      assert.equal(doc.activeElement, trigger);
    } finally {
      tree.unmount();
    }
  });

  await it("normalizes and filters countries via PhoneInputModel and PhoneInputController", () => {
    const model = new PhoneInputModel("", "US");
    const controller = new PhoneInputController(model);
    let lastE164: string | null = null;
    controller.syncOptions({
      controlledValue: false,
      controlledCountryCode: false,
      disabled: false,
      readOnly: false,
      invalid: false,
      onChange: (_formatted, e164) => {
        lastE164 = e164;
      },
    });
    const us = PhoneInputController.resolveSelectedCountry(defaultPhoneCountries, "US");
    controller.handleInputChange("4155550199", us);
    assert.equal(controller.getState().value, "(415) 555-0199");
    assert.equal(lastE164, "+14155550199");
    assert.equal(
      PhoneInputController.filterCountries(defaultPhoneCountries, "Japan")[0]?.code,
      "JP",
    );
  });
});
