import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { BaseController, BaseModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Sidebar,
  SidebarController,
  SidebarModel,
} from "../../../../dist/components/sidebar/index.js";

const SECTIONS = [
  {
    id: "workspace",
    title: "Workspace",
    collapsible: true,
    defaultOpen: true,
    items: [
      { id: "overview", label: "Overview" },
      {
        id: "projects",
        label: "Projects",
        children: [
          { id: "project-alpha", label: "Alpha" },
          { id: "project-beta", label: "Beta" },
        ],
      },
    ],
  },
];

// The indicator measures its target on the next animation frame.
const settleIndicator = async (): Promise<void> => {
  await act(async () => {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 50);
    });
  });
};

const renderSidebar = (activeId: string, resizingEnabled: boolean) =>
  createElement(
    VolouxProvider,
    { config: { preset: "elevated", interaction: { resizing: { enabled: resizingEnabled } } } },
    createElement(Sidebar, {
      sections: SECTIONS,
      activeId,
      resizable: true,
      testId: "indicator-sidebar",
    }),
  );

await describe("Sidebar", async () => {
  await it("toggles nested groups via disclosure controller, collapses, and selects items", () => {
    const selected: string[] = [];
    const collapsedEvents: boolean[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Sidebar, {
          sections: SECTIONS,
          activeId: "overview",
          desktopDragRegion: "no-drag",
          header: createElement("span", null, "Acme"),
          footer: createElement("span", null, "v1.0"),
          testId: "workspace-sidebar",
          onSelect: (id: string) => {
            selected.push(id);
          },
          onCollapsedChange: (next: boolean) => {
            collapsedEvents.push(next);
          },
        }),
      ),
    );

    try {
      const aside = tree.getByTestId("workspace-sidebar");
      assert.equal(aside.tagName, "ASIDE");

      const overview = tree.getByTestId("workspace-sidebar-item-overview");
      assert.equal(overview.getAttribute("aria-current"), "page");

      const projectsToggle = tree.getByTestId("workspace-sidebar-item-projects");
      assert.equal(projectsToggle.getAttribute("aria-expanded"), "false");

      act(() => {
        projectsToggle.click();
      });
      assert.equal(projectsToggle.getAttribute("aria-expanded"), "true");

      const alphaItem = tree.getByTestId("workspace-sidebar-item-project-alpha");
      act(() => {
        alphaItem.click();
      });
      assert.deepEqual(selected, ["project-alpha"]);

      const collapseBtn = tree.getByTestId("workspace-sidebar-collapse-toggle");
      act(() => {
        collapseBtn.click();
      });
      assert.deepEqual(collapsedEvents, [true]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders sections and nav landmark in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Sidebar, { sections: SECTIONS, activeId: "overview", testId: "ssr-sidebar" }),
      ),
    );

    assert.ok(html.includes("<aside"));
    assert.ok(html.includes("<nav"));
    assert.ok(html.includes("Workspace"));
    assert.ok(html.includes("Overview"));
  });

  await it("hides the active indicator when activeId is not rendered and gates resizing on config", async () => {
    const tree = DomTestController.renderWeb(renderSidebar("overview", true));

    try {
      await settleIndicator();
      assert.ok(tree.query('[data-testid="indicator-sidebar-indicator"]') !== null);
      assert.ok(tree.query('[aria-label="Resize sidebar"]') !== null);

      // "project-beta" lives in a collapsed group, so no row is rendered for it: the indicator
      // must not stay on the previously active "overview" row.
      tree.rerender(renderSidebar("project-beta", true));
      await settleIndicator();
      assert.equal(tree.query('[data-testid="indicator-sidebar-indicator"]'), null);

      tree.rerender(renderSidebar("overview", false));
      await settleIndicator();
      assert.ok(tree.query('[data-testid="indicator-sidebar-indicator"]') !== null);
      assert.equal(tree.query('[aria-label="Resize sidebar"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("extends BaseModel and BaseController for disclosure and collapse state", () => {
    const model = new SidebarModel({ sections: SECTIONS, defaultCollapsed: false });
    const controller = new SidebarController(model);

    assert.ok(model instanceof BaseModel);
    assert.ok(controller instanceof BaseController);
    assert.ok(controller.getState().openIds.includes("section:workspace"));

    controller.toggleGroup("item:projects");
    assert.ok(controller.getState().openIds.includes("item:projects"));

    controller.toggleCollapsed();
    assert.equal(controller.getState().collapsed, true);
  });
});
