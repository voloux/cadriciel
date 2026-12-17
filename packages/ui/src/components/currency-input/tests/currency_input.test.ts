import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  CurrencyInput,
  CurrencyInputController,
  CurrencyInputModel,
  parseCurrencyToMinorUnits,
} from "../../../../dist/components/currency-input/index.js";

await describe("CurrencyInput", async () => {
  await it("formats minor units, supports inline currency switching, and tints negative amounts", () => {
    let selectedCurrency = "USD";
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CurrencyInput, {
          defaultMinorUnits: -12_550,
          currencies: ["USD", "EUR", "GBP"],
          testId: "price",
          onCurrencyChange: (code) => {
            selectedCurrency = code;
          },
        }),
      ),
    );

    try {
      const input = tree.getByTestId("price");
      assert.equal(input.getAttribute("value"), "-$125.50");

      const eurBtn = tree.getByTestId("price-currency-EUR");
      assert.equal(eurBtn.getAttribute("aria-pressed"), "false");
      act(() => {
        eurBtn.click();
      });
      assert.equal(selectedCurrency, "EUR");
      assert.equal(eurBtn.getAttribute("aria-pressed"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("parses currency strings to integer minor units and renders SSR cleanly", () => {
    assert.equal(parseCurrencyToMinorUnits("$19.99", 2, true), 1999);
    assert.equal(parseCurrencyToMinorUnits("-$42.50", 2, true), -4250);
    assert.equal(parseCurrencyToMinorUnits("($10.00)", 2, true), -1000);
    assert.equal(parseCurrencyToMinorUnits("-10.00", 2, false), 1000);

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CurrencyInput, { minorUnits: 250_000, currency: "USD", locale: "en-US" }),
      ),
    );
    assert.ok(html.includes("$2,500.00"));
    assert.ok(html.includes("tabular-nums"));
  });

  await it("treats a comma as the decimal separator unless it is clearly grouping", () => {
    assert.equal(parseCurrencyToMinorUnits("12,50", 2, true), 1250);
    assert.equal(parseCurrencyToMinorUnits("0,5", 2, true), 50);
    assert.equal(parseCurrencyToMinorUnits("1.234,56", 2, true), 123_456);
    assert.equal(parseCurrencyToMinorUnits("1,234.56", 2, true), 123_456);
    assert.equal(parseCurrencyToMinorUnits("1,250", 2, true), 125_000);
    assert.equal(parseCurrencyToMinorUnits("1,234,567", 2, true), 123_456_700);
    assert.equal(parseCurrencyToMinorUnits(",", 2, true), undefined);
  });

  await it("manages minor units, focus draft, and currency switching through CurrencyInputModel and CurrencyInputController", () => {
    const model = new CurrencyInputModel(1500, "USD", 2, false);
    const controller = new CurrencyInputController(model);
    let lastMinorUnits = 0;
    let lastCurrency = "";
    controller.syncOptions({
      controlledMinorUnits: false,
      controlledCurrency: false,
      exponent: 2,
      allowNegative: false,
      disabled: false,
      readOnly: false,
      invalid: false,
      onChangeMinorUnits: (value) => {
        lastMinorUnits = value;
      },
      onCurrencyChange: (currency) => {
        lastCurrency = currency;
      },
    });

    controller.handleFocus();
    assert.equal(controller.getState().draftText, "15.00");
    controller.handleChangeText("24.50");
    assert.equal(controller.getState().minorUnits, 2450);
    assert.equal(lastMinorUnits, 2450);
    controller.handleBlur();
    assert.equal(controller.getState().draftText, undefined);
    controller.handleSelectCurrency("EUR");
    assert.equal(controller.getState().currency, "EUR");
    assert.equal(lastCurrency, "EUR");
    assert.equal(controller.formatDisplay("en-US").includes("24.50"), true);
  });
});
