import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  Breadcrumbs,
  ColorPicker,
  DurationPicker,
  PricingTable,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

/** Lists without ids, in which the same name is there twice. */
const LISTS: Readonly<Record<string, ReactElement>> = {
  Breadcrumbs: createElement(Breadcrumbs, {
    items: [{ label: "src" }, { label: "app" }, { label: "src" }],
  }),
  ColorPicker: createElement(ColorPicker, { swatches: ["#336699", "#ff0000", "#336699"] }),
  DurationPicker: createElement(DurationPicker, {
    presets: [
      { label: "Short", seconds: 60 },
      { label: "Short", seconds: 90 },
    ],
  }),
  PricingTable: createElement(PricingTable, {
    tiers: [
      {
        id: "team",
        name: "Team",
        monthlyPrice: 9,
        annualPrice: 90,
        features: ["Support", { label: "Support", included: false }],
      },
    ],
  }),
};

await describe("Lists without ids", async () => {
  for (const [name, element] of Object.entries(LISTS)) {
    // oxlint-disable-next-line no-await-in-loop -- one component after another
    await it(`may hold the same name twice: ${name}`, (context) => {
      const reported = context.mock.method(console, "error", () => undefined);
      const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
      tree.unmount();
      const messages = reported.mock.calls.map((call) => String(call.arguments[0]));
      assert.deepEqual(
        messages.filter((message) => message.includes("same key")),
        [],
      );
    });
  }
});
