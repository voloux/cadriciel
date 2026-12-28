import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  PricingTable,
  PricingTableController,
  PricingTableModel,
  PricingTierCardController,
} from "../../../../dist/components/pricing-table/index.js";

await describe("PricingTable", async () => {
  await it("switches billing cycles, formats currency, and fires onSelectTier", () => {
    const selections: Array<{ readonly id: string; readonly cycle: string }> = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(PricingTable, {
          tiers: [
            {
              id: "starter",
              name: "Starter",
              monthlyPrice: 19,
              annualPrice: 190,
              features: ["Up to 3 projects", "Community support"],
              ctaLabel: "Start Free",
            },
            {
              id: "pro",
              name: "Pro",
              monthlyPrice: 49,
              annualPrice: 490,
              recommended: true,
              features: ["Unlimited projects", { label: "SSO", included: false }],
              ctaLabel: "Upgrade to Pro",
            },
          ],
          annualSavingsLabel: "Save 17%",
          onSelectTier: (tier, cycle) => {
            selections.push({ id: tier.id, cycle });
          },
          testId: "pricing",
        }),
      ),
    );

    try {
      assert.ok(view.getByTestId("pricing-price-pro").textContent.includes("$49"));
      assert.ok(view.getByTestId("pricing-price-pro").textContent.includes("/mo"));

      act(() => {
        view.getByTestId("pricing-cycle-annual").click();
      });

      assert.ok(view.getByTestId("pricing-price-pro").textContent.includes("$490"));
      assert.ok(view.getByTestId("pricing-price-pro").textContent.includes("/yr"));

      act(() => {
        view.getByTestId("pricing-cta-pro").click();
      });

      assert.deepEqual(selections, [{ id: "pro", cycle: "annual" }]);
    } finally {
      view.unmount();
    }
  });

  await it("shows fractional prices exactly and exposes tier grouping and excluded features", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(PricingTable, {
          tiers: [
            {
              id: "solo",
              name: "Solo",
              monthlyPrice: 9.99,
              annualPrice: 99.5,
              features: ["One seat", { label: "SSO", included: false }],
            },
          ],
          testId: "fractional",
        }),
      ),
    );

    try {
      const price = view.getByTestId("fractional-price-solo");
      assert.ok(price.textContent.includes("$9.99"));
      assert.equal(price.querySelector('[aria-hidden="true"]'), null);

      const tierCard = view.getByTestId("fractional-tier-solo");
      assert.equal(tierCard.getAttribute("role"), "group");
      assert.equal(tierCard.getAttribute("aria-label"), "Solo");
      assert.ok(tierCard.textContent.includes("Not included:SSO"));
      assert.equal(tierCard.textContent.includes("Not included:One seat"), false);
    } finally {
      view.unmount();
    }
  });

  await it("manages billing cycle and tier price formatting through PricingTableModel and PricingTierCardController", () => {
    const tableModel = new PricingTableModel({ defaultBillingCycle: "monthly" });
    const tableController = new PricingTableController(tableModel);
    assert.equal(tableController.getActiveCycle(), "monthly");
    tableController.selectCycle("annual", {});
    assert.equal(tableController.getActiveCycle(), "annual");

    const prices = PricingTierCardController.formatDisplayPrices(9.99, 9.99, "USD", "en-US");
    assert.equal(prices.exactFormattedPrice, "$9.99");
    assert.equal(prices.isMorphingPrice, false);
  });

  await it("writes prices in the language of the app unless it has a locale of its own", () => {
    const tiers = [
      { id: "team", name: "Team", monthlyPrice: 1234.5, annualPrice: 12_000, features: ["Seats"] },
    ];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light", locale: "de-DE" },
        createElement(PricingTable, { currency: "EUR", tiers, testId: "app" }),
        createElement(PricingTable, { currency: "EUR", locale: "en-US", tiers, testId: "own" }),
      ),
    );

    try {
      assert.match(view.getByTestId("app-price-team").textContent, /1\.234,50\s€/u);
      assert.match(view.getByTestId("own-price-team").textContent, /€1,234\.50/u);
    } finally {
      view.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(PricingTable, {
          tiers: [
            {
              id: "free",
              name: "Free",
              monthlyPrice: 0,
              annualPrice: 0,
              features: ["Basic access"],
            },
          ],
        }),
      ),
    );
    assert.ok(html.includes("Basic access"));
  });
});
