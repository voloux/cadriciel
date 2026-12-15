import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Tabs } from "../../../../dist/components/tabs/index.js";

const TAB_ITEMS = [
  { value: "overview", label: "Overview", content: createElement("p", null, "Overview content") },
  { value: "activity", label: "Activity", content: createElement("p", null, "Activity content") },
  {
    value: "billing",
    label: "Billing",
    disabled: true,
    content: createElement("p", null, "Billing content"),
  },
  { value: "team", label: "Team", content: createElement("p", null, "Team content") },
];

await describe("Tabs", async () => {
  await it("navigates tabs with arrow, Home, End keys and updates tabpanel", () => {
    const changes: string[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Tabs, {
          items: TAB_ITEMS,
          defaultValue: "overview",
          variant: "underline",
          orientation: "horizontal",
          ariaLabel: "Account sections",
          testId: "account-tabs",
          onChange: (next: string) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      const tablist = tree.getByTestId("account-tabs-tablist");
      assert.equal(tablist.getAttribute("role"), "tablist");

      const overviewTab = tree.getByTestId("account-tabs-tab-overview");
      const activityTab = tree.getByTestId("account-tabs-tab-activity");
      const teamTab = tree.getByTestId("account-tabs-tab-team");

      assert.equal(overviewTab.getAttribute("aria-selected"), "true");
      assert.ok(tree.getByTestId("account-tabs-panel-overview").textContent.includes("Overview"));

      act(() => {
        overviewTab.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
        );
      });
      assert.equal(activityTab.getAttribute("aria-selected"), "true");
      assert.ok(tree.getByTestId("account-tabs-panel-activity").textContent.includes("Activity"));

      act(() => {
        activityTab.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
        );
      });
      // Skips disabled "billing" tab to "team"
      assert.equal(teamTab.getAttribute("aria-selected"), "true");

      act(() => {
        teamTab.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
      });
      assert.equal(overviewTab.getAttribute("aria-selected"), "true");

      act(() => {
        overviewTab.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
      });
      assert.equal(teamTab.getAttribute("aria-selected"), "true");
      assert.deepEqual(changes, ["activity", "team", "overview", "team"]);
    } finally {
      tree.unmount();
    }
  });

  await it("supports vertical orientation and glass variant in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(Tabs, {
          items: TAB_ITEMS,
          value: "activity",
          variant: "glass",
          orientation: "vertical",
          testId: "ssr-tabs",
        }),
      ),
    );

    assert.ok(html.includes('role="tablist"'));
    assert.ok(html.includes('role="tab"'));
    assert.ok(html.includes('role="tabpanel"'));
    assert.ok(html.includes("Activity content"));
  });

  await it("honors config.defaults.tabs.variant while explicit variant prop takes precedence", () => {
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { tabs: { variant: "segmented" } } } },
        createElement(Tabs, { items: TAB_ITEMS, defaultValue: "overview", testId: "default-tabs" }),
        createElement(Tabs, {
          items: TAB_ITEMS,
          defaultValue: "overview",
          variant: "glass",
          testId: "glass-tabs",
        }),
      ),
    );

    try {
      const defaultTablist = tree.getByTestId("default-tabs-tablist");
      assert.equal(defaultTablist.parentElement?.getAttribute("data-vx-surface"), "recessed");

      const glassTablist = tree.getByTestId("glass-tabs-tablist");
      assert.equal(glassTablist.parentElement?.getAttribute("data-vx-emphasis"), "glass");
    } finally {
      tree.unmount();
    }
  });
});
