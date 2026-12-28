import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { FilterBar } from "../../../dist/components/filter-bar/index.js";
import { ProgressBar } from "../../../dist/components/progress-bar/index.js";
import { Select } from "../../../dist/components/select/index.js";
import { Skeleton } from "../../../dist/components/skeleton/index.js";
import { Spinner } from "../../../dist/components/spinner/index.js";
import { arMessages } from "../../../dist/i18n/constants/ar_messages.js";
import { deMessages } from "../../../dist/i18n/constants/de_messages.js";
import { enMessages } from "../../../dist/i18n/constants/en_messages.js";
import { esMessages } from "../../../dist/i18n/constants/es_messages.js";
import { frMessages } from "../../../dist/i18n/constants/fr_messages.js";
import { heMessages } from "../../../dist/i18n/constants/he_messages.js";
import { jaMessages } from "../../../dist/i18n/constants/ja_messages.js";
import { koMessages } from "../../../dist/i18n/constants/ko_messages.js";
import { ptMessages } from "../../../dist/i18n/constants/pt_messages.js";
import { zhMessages } from "../../../dist/i18n/constants/zh_messages.js";
import { formatMessage } from "../../../dist/i18n/index.js";

import type { VolouxMessages } from "../../../dist/i18n/index.js";

const ALL_LOCALES: ReadonlyArray<readonly [string, VolouxMessages]> = [
  ["en", enMessages],
  ["es", esMessages],
  ["fr", frMessages],
  ["de", deMessages],
  ["ja", jaMessages],
  ["zh", zhMessages],
  ["ar", arMessages],
  ["he", heMessages],
  ["pt", ptMessages],
  ["ko", koMessages],
];

function extractPlaceholders(template: string): readonly string[] {
  return [...template.matchAll(/\{(\w+)\}/gu)].map((match) => match[1] ?? "").toSorted();
}

await describe("@voloux/ui/i18n", async () => {
  await it("maintains 100% key parity, non-empty strings, and placeholder parity across all 10 locales", () => {
    assert.equal(ALL_LOCALES.length, 10);
    const enKeys = Object.keys(enMessages).toSorted();
    assert.ok(enKeys.length > 0);

    for (const [localeCode, bundle] of ALL_LOCALES) {
      const localeKeys = Object.keys(bundle).toSorted();
      assert.deepEqual(localeKeys, enKeys, `Key mismatch for locale: ${localeCode}`);

      for (const [key, rawValue] of Object.entries(bundle)) {
        const value: unknown = rawValue;
        assert.equal(typeof value, "string", `${localeCode}.${key} must be a string`);
        if (typeof value === "string") {
          assert.ok(value.trim().length > 0, `${localeCode}.${key} must be non-empty`);
        }

        const enValue: unknown = Reflect.get(enMessages, key);
        assert.equal(typeof enValue, "string");
        if (typeof value === "string" && typeof enValue === "string") {
          assert.deepEqual(
            extractPlaceholders(value),
            extractPlaceholders(enValue),
            `Placeholder mismatch in ${localeCode}.${key}`,
          );
        }
      }
    }
  });

  await it("interpolates named placeholders and preserves missing keys or passthrough templates", () => {
    assert.equal(formatMessage("Close"), "Close");
    assert.equal(formatMessage("Remove {label}", { label: "Draft" }), "Remove Draft");
    assert.equal(
      formatMessage(enMessages.showingRange, { start: 1, end: 25, total: 100 }),
      "Showing 1\u201325 of 100",
    );
    assert.equal(formatMessage("Row {id} of {total}", { id: 3 }), "Row 3 of {total}");
  });

  await it("gives components without a text of their own the one of the language", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light", locale: "de", messages: deMessages },
        createElement(Spinner, { testId: "spinner" }),
        createElement(Skeleton, { ariaHidden: false, testId: "skeleton" }),
        createElement(ProgressBar, { indeterminate: true, showLabel: true, testId: "progress" }),
        createElement(Select, { ariaLabel: "Region", options: [], testId: "select" }),
        createElement(FilterBar, {
          activeFilters: [],
          facets: [],
          onChange: () => {},
          onSearchChange: () => {},
          testId: "filters",
        }),
      ),
    );

    try {
      assert.equal(view.getByTestId("spinner").getAttribute("aria-label"), "Wird geladen");
      assert.equal(view.getByTestId("skeleton").getAttribute("aria-label"), "Wird geladen");
      assert.match(view.getByTestId("progress").textContent, /^Wird geladen/u);
      assert.match(view.getByTestId("select").textContent, /Auswählen\.\.\./u);
      const search = view.getByTestId("filters").querySelector("input");
      assert.equal(search?.getAttribute("placeholder"), "Suchen...");
    } finally {
      view.unmount();
    }
  });
});
