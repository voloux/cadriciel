import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { BaseController, BaseModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  NavigationRail,
  NavigationRailController,
  NavigationRailModel,
} from "../../../../dist/components/navigation-rail/index.js";

const RAIL_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: createElement("span", null, "D") },
  { id: "tasks", label: "Tasks", icon: createElement("span", null, "T"), badge: 4 },
  { id: "settings", label: "Settings", icon: createElement("span", null, "S") },
];

await describe("NavigationRail", async () => {
  await it("renders nav landmark, header/footer slots, active pill, and selects items", () => {
    const selected: string[] = [];

    const tree = DomTestController.renderWeb(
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
    const html = DomTestController.renderSsr(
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

  await it("extends BaseModel and BaseController for vertical roving navigation", () => {
    const selected: string[] = [];
    const model = new NavigationRailModel({
      items: RAIL_ITEMS,
      activeId: "dashboard",
      defaultExpanded: false,
    });
    const controller = new NavigationRailController(model);

    assert.ok(model instanceof BaseModel);
    assert.ok(controller instanceof BaseController);
    assert.equal(controller.getState().expanded, false);

    controller.setExpanded(true);
    assert.equal(controller.getState().expanded, true);

    controller.handleKeyDown(
      0,
      { key: "ArrowDown", preventDefault: () => undefined, stopPropagation: () => undefined },
      {
        itemNodes: [],
        onSelect: (id) => {
          selected.push(id);
        },
      },
    );
    assert.deepEqual(selected, ["tasks"]);
  });

  await it("hangs the badge on the icon while compact and ends the row with it when expanded", () => {
    for (const expanded of [false, true]) {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(NavigationRail, {
            activeId: "dashboard",
            expanded,
            items: RAIL_ITEMS,
            onSelect: () => undefined,
            testId: "rail",
          }),
        ),
      );
      try {
        const badge = tree.getByTestId("rail-badge-tasks");
        assert.equal(badge.textContent, "4");
        assert.equal(badge.style.position === "absolute", !expanded, String(expanded));
        // Next to the label, the badge follows it. Without a label, it shares the icon's box.
        assert.equal(badge.parentElement?.textContent, expanded ? "TTasks4" : "T4");
      } finally {
        tree.unmount();
      }
    }
  });
});
