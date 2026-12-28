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

import type { ReactElement } from "react";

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
    assert.equal(parseCurrencyToMinorUnits("1.250", 2, true, "de-DE"), 125_000);
    assert.equal(parseCurrencyToMinorUnits("১২৫", 2, true, "bn-BD"), 12_500);
  });

  await it("edits amounts with the signs of the language", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CurrencyInput, {
          currency: "EUR",
          defaultMinorUnits: 123_450,
          locale: "de-DE",
          testId: "price",
        }),
      ),
    );
    try {
      const input = tree.getByTestId("price");
      assert.equal(Reflect.get(input, "value"), "1.234,50\u00A0€");
      act(() => {
        input.focus();
      });
      assert.equal(Reflect.get(input, "value"), "1234,50");
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
      });
      assert.equal(Reflect.get(input, "value"), "1235,50");
    } finally {
      tree.unmount();
    }
  });

  await it("makes room for the first digit when there is no amount yet", () => {
    const amounts: number[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CurrencyInput, {
          currency: "EUR",
          locale: "de-DE",
          testId: "price",
          onChangeMinorUnits: (minorUnits) => {
            amounts.push(minorUnits);
          },
        }),
      ),
    );
    try {
      const input = tree.getByTestId("price");
      assert.equal(Reflect.get(input, "value"), "0,00\u00A0€");
      act(() => {
        input.focus();
      });
      assert.equal(Reflect.get(input, "value"), "");
      assert.equal(input.getAttribute("placeholder"), "0,00");
      act(() => {
        input.blur();
      });
      assert.equal(Reflect.get(input, "value"), "0,00\u00A0€");
      assert.deepEqual(amounts, [], "Looking into the field is no change");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the amount in currencies with other smallest units", () => {
    const amounts: number[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CurrencyInput, {
          currencies: ["USD", "JPY", "EUR"],
          defaultMinorUnits: 125_000,
          testId: "price",
          onChangeMinorUnits: (minorUnits) => {
            amounts.push(minorUnits);
          },
        }),
      ),
    );
    try {
      const shown = (): string | null => tree.getByTestId("price").getAttribute("value");
      const choose = (code: string): void => {
        act(() => {
          tree.getByTestId(`price-currency-${code}`).click();
        });
      };
      assert.equal(shown(), "$1,250.00");
      choose("JPY");
      assert.equal(shown(), "¥1,250");
      choose("EUR");
      assert.equal(shown(), "€1,250.00");
      choose("USD");
      assert.deepEqual(amounts, [1250, 125_000], "euros and dollars both have cents");
    } finally {
      tree.unmount();
    }
  });

  await it("leaves the amount to the app when the app decides about the currency", () => {
    const amounts: number[] = [];
    const field = (currency: string, minorUnits: number): ReactElement =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(CurrencyInput, {
          currencies: ["USD", "JPY"],
          currency,
          minorUnits,
          testId: "price",
          onChangeMinorUnits: (next) => {
            amounts.push(next);
          },
        }),
      );
    const tree = DomTestController.renderWeb(field("USD", 125_000));
    try {
      const chooseYen = (): void => {
        act(() => {
          tree.getByTestId("price-currency-JPY").click();
        });
      };
      chooseYen();
      tree.rerender(field("USD", 125_000));
      assert.deepEqual(amounts, [], "the app has not accepted the currency yet");
      tree.rerender(field("JPY", 125_000));
      assert.deepEqual(amounts, [1250], "accepted, the amount stays the same");

      tree.rerender(field("USD", 125_000));
      chooseYen();
      tree.rerender(field("JPY", 196_250));
      assert.deepEqual(amounts, [1250], "converted by the app at its own rate");
    } finally {
      tree.unmount();
    }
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
