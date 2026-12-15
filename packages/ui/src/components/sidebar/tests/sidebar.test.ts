import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Sidebar } from "../../../../dist/components/sidebar/index.js";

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

await describe("Sidebar", async () => {
  await it("toggles nested groups via disclosure machine, collapses, and selects items", () => {
    const selected: string[] = [];
    const collapsedEvents: boolean[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Sidebar, {
          sections: SECTIONS,
          activeId: "overview",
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
    const html = renderSsr(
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
});
