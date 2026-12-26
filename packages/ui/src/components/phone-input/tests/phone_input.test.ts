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

/** Types or pastes one text after the other, and tells what an app hears of it. */
function enter(
  countryCode: string,
  texts: readonly string[],
  options: { readonly isCountryFixed?: boolean; readonly value?: string } = {},
): { readonly heard: readonly string[]; readonly shown: string; readonly country: string } {
  const heard: string[] = [];
  const controller = new PhoneInputController(options.value ?? "", countryCode);
  const isFixed = options.isCountryFixed === true;
  controller.syncOptions({
    controlledValue: false,
    controlledCountryCode: isFixed,
    countryCode,
    disabled: false,
    readOnly: false,
    invalid: false,
    onChange: (_formatted, e164, details) => {
      heard.push(`${details.countryCode} ${String(e164)}`);
    },
    ...(isFixed ? {} : { onCountryChange: ({ code }) => heard.push(code) }),
  });
  for (const text of texts) {
    const { countryCode: code } = controller.getState();
    const selected = PhoneInputController.resolveSelectedCountry(defaultPhoneCountries, code);
    controller.handleInputChange(text, selected, defaultPhoneCountries);
  }
  const { value: shown, countryCode: country } = controller.getState();
  return { heard, shown, country };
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

  await it("takes the calling code off a number that is pasted with it", () => {
    for (const text of [
      "+1 415 555 2671",
      "0014155552671",
      "1 (415) 555-2671",
      "tel:+14155552671",
    ]) {
      assert.deepEqual(
        enter("US", [text]),
        { heard: ["US +14155552671"], shown: "(415) 555-2671", country: "US" },
        text,
      );
    }
    for (const text of [
      "+44 20 7946 0958",
      "+44 (0)20 7946 0958",
      "\uFF0B４４ ２０ ７９４６ ０９５８",
    ]) {
      assert.equal(enter("GB", [text]).shown, "207 946 095 8", text);
      assert.deepEqual(enter("GB", [text]).heard, ["GB +442079460958"], text);
      // Another country of the list takes over.
      assert.deepEqual(
        enter("US", [text]),
        { heard: ["GB", "GB +442079460958"], shown: "207 946 095 8", country: "GB" },
        text,
      );
    }
    // Canada shares its calling code with the United States, and stays.
    assert.equal(enter("CA", ["+1 416 555 0100"]).country, "CA");
  });

  await it("keeps the calling code in the number where its country cannot be shown", () => {
    assert.deepEqual(enter("US", ["+358 40 123 4567"]), {
      heard: ["US +358401234567"],
      shown: "+358401234567",
      country: "US",
    });
    assert.deepEqual(enter("US", ["+44 (0)20 7946 0958"], { isCountryFixed: true }), {
      heard: ["US +442079460958"],
      shown: "+442079460958",
      country: "US",
    });
  });

  await it("reads a calling code while it is typed, also in front of a number", () => {
    assert.deepEqual(enter("US", ["+", "+4", "+44", "2", "20"]), {
      heard: ["US null", "US null", "GB", "GB null", "GB null", "GB null"],
      shown: "20",
      country: "GB",
    });
    // The number would start with the code of Australia as soon as the plus is typed.
    const value = "(613) 555-0100";
    assert.equal(enter("CA", [`+${value}`], { value }).shown, "+6135550100");
    assert.equal(enter("CA", [`+${value}`], { value }).country, "CA");
    assert.deepEqual(enter("CA", ["+16135550100"], { value: "+6135550100" }), {
      heard: ["CA +16135550100"],
      shown: value,
      country: "CA",
    });
  });

  await it("reports the number that it shows when too many digits are typed", () => {
    assert.deepEqual(enter("US", ["415555267199"]), {
      heard: ["US +14155552671"],
      shown: "(415) 555-2671",
      country: "US",
    });
    assert.equal(formatPhoneDisplay("02079460958", "+1"), "(207) 946-0958");
  });

  await it("announces the country that takes over, and leaves Enter to an input method", () => {
    const changes: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(PhoneInput, {
          testId: "phone",
          onCountryChange: ({ code }) => {
            changes.push(code);
          },
        }),
      ),
    );
    try {
      const { body } = tree.container.ownerDocument;
      setInputValue(tree.getByTestId("phone-input"), "+33 6 12 34 56 78");
      assert.deepEqual(changes, ["FR"]);
      assert.ok(tree.getByTestId("phone-country-trigger").textContent.includes("+33"));
      assert.ok(body.textContent.includes("France +33"), "the code has left the text");

      act(() => {
        tree.getByTestId("phone-country-trigger").click();
      });
      const search = tree.getByTestId("phone-country-search");
      setInputValue(search, "Japan");
      act(() => {
        const init = { key: "Enter", bubbles: true, cancelable: true, isComposing: true };
        search.dispatchEvent(new KeyboardEvent("keydown", init));
      });
      assert.deepEqual(changes, ["FR"], "this Enter only finishes the word");
      DomTestController.dispatchKey(search, "Enter");
      assert.deepEqual(changes, ["FR", "JP"]);
    } finally {
      tree.unmount();
    }
  });
});
