import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { BottomTabBar } from "../../../../dist/components/bottom-tab-bar/index.js";

const TAB_ITEMS = [
  { id: "home", label: "Home", icon: createElement("span", null, "H") },
  { id: "inbox", label: "Inbox", icon: createElement("span", null, "I"), badge: 120 },
  { id: "profile", label: "Profile", icon: createElement("span", null, "P") },
];

await describe("BottomTabBar", async () => {
  await it("selects inactive tabs, calls onReselect on active tab, and renders badges", () => {
    const selected: string[] = [];
    const reselected: string[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(BottomTabBar, {
          items: TAB_ITEMS,
          activeId: "home",
          floating: true,
          testId: "bottom-tabs",
          onSelect: (id: string) => {
            selected.push(id);
          },
          onReselect: (id: string) => {
            reselected.push(id);
          },
        }),
      ),
    );

    try {
      const tablist = tree.getByTestId("bottom-tabs-tablist");
      assert.equal(tablist.getAttribute("role"), "tablist");

      const homeTab = tree.getByTestId("bottom-tabs-tab-home");
      const inboxTab = tree.getByTestId("bottom-tabs-tab-inbox");
      assert.equal(homeTab.getAttribute("role"), "tab");
      assert.equal(homeTab.getAttribute("aria-selected"), "true");
      assert.equal(inboxTab.getAttribute("aria-selected"), "false");

      const badge = tree.getByTestId("bottom-tabs-badge-inbox");
      assert.equal(badge.textContent, "99+");

      act(() => {
        homeTab.click();
      });
      assert.deepEqual(reselected, ["home"]);
      assert.deepEqual(selected, []);

      act(() => {
        inboxTab.click();
      });
      assert.deepEqual(selected, ["inbox"]);

      act(() => {
        homeTab.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.deepEqual(selected, ["inbox", "inbox"]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders nav and tablist in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(BottomTabBar, {
          items: TAB_ITEMS,
          activeId: "inbox",
          onSelect: () => {
            // noop
          },
          testId: "ssr-bottom-tabs",
        }),
      ),
    );

    assert.ok(html.includes("<nav"));
    assert.ok(html.includes('role="tablist"'));
    assert.ok(html.includes('role="tab"'));
    assert.ok(html.includes("99+"));
  });
});
