import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { NavigationRail } from "../../../../dist/components/navigation-rail/index.js";

const RAIL_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: createElement("span", null, "D") },
  { id: "tasks", label: "Tasks", icon: createElement("span", null, "T"), badge: 4 },
  { id: "settings", label: "Settings", icon: createElement("span", null, "S") },
];

await describe("NavigationRail", async () => {
  await it("renders nav landmark, header/footer slots, active pill, and selects items", () => {
    const selected: string[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(NavigationRail, {
          items: RAIL_ITEMS,
          activeId: "dashboard",
          expanded: false,
          headerSlot: createElement("span", null, "Logo"),
          footerSlot: createElement("span", null, "User"),
          testId: "rail",
          onSelect: (id: string) => {
            selected.push(id);
          },
        }),
      ),
    );

    try {
      const nav = tree.getByTestId("rail");
      assert.equal(nav.tagName, "NAV");

      const header = tree.getByTestId("rail-header");
      assert.ok(header.textContent.includes("Logo"));

      const footer = tree.getByTestId("rail-footer");
      assert.ok(footer.textContent.includes("User"));

      const dashboardItem = tree.getByTestId("rail-item-dashboard");
      assert.equal(dashboardItem.getAttribute("aria-current"), "page");

      const activePill = tree.getByTestId("rail-pill-dashboard");
      assert.equal(activePill.textContent, "D");

      const tasksItem = tree.getByTestId("rail-item-tasks");
      act(() => {
        tasksItem.click();
      });
      assert.deepEqual(selected, ["tasks"]);

      act(() => {
        dashboardItem.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
        );
      });
      assert.deepEqual(selected, ["tasks", "tasks"]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders expanded rail in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(NavigationRail, {
          items: RAIL_ITEMS,
          activeId: "tasks",
          expanded: true,
          onSelect: () => {
            // noop
          },
          testId: "ssr-rail",
        }),
      ),
    );

    assert.ok(html.includes("<nav"));
    assert.ok(html.includes('aria-current="page"'));
    assert.ok(html.includes("Tasks"));
  });
});
