import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Tabs, TabsController, TabsModel } from "../../../../dist/components/tabs/index.js";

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

/** Rounded corners of the first tab, by the names of their CSS properties. */
function roundCornersOf(orientation: "horizontal" | "vertical"): readonly string[] {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(Tabs, { items: TAB_ITEMS, orientation, testId: "t", variant: "underline" }),
    ),
  );
  try {
    const { style } = tree.getByTestId("t-tab-overview");
    return ["start-start", "start-end", "end-end", "end-start"].filter(
      (corner) => Number.parseFloat(style.getPropertyValue(`border-${corner}-radius`)) > 0,
    );
  } finally {
    tree.unmount();
  }
}

/** How a list `width` pixels wide shows its four tabs, each of them 100px wide. */
async function readList(
  width: number,
  isRtl = false,
): Promise<{ readonly overflow: string | undefined; readonly hasShadow: boolean }> {
  // The class of the elements only exists while there is a page.
  const page = DomTestController.renderWeb(createElement("main"));
  const { prototype } = HTMLElement;
  page.unmount();
  const readOffset = (tab: HTMLElement): number => {
    const index = TAB_ITEMS.findIndex((item) => tab.dataset.testid === `t-tab-${item.value}`);
    return isRtl ? width - (index + 1) * 100 : index * 100;
  };
  const layout: Readonly<Record<string, (element: HTMLElement) => number>> = {
    clientWidth: () => width,
    offsetLeft: (element) => (element.role === "tab" ? readOffset(element) : 0),
    offsetWidth: () => 100,
  };
  for (const [name, read] of Object.entries(layout)) {
    Object.defineProperty(prototype, name, {
      configurable: true,
      get(this: HTMLElement): number {
        return read(this);
      },
    });
  }
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "neo-brutalist", layout: { direction: isRtl ? "rtl" : "ltr" } } },
      createElement(Tabs, { items: TAB_ITEMS, testId: "t", variant: "pill" }),
    ),
  );
  try {
    // The marker of the selected tab is measured in the next frame.
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 40);
      });
    });
    return {
      overflow: tree.getByTestId("t-tablist").style.overflowX,
      hasShadow: !["", "none"].includes(tree.getByTestId("t-indicator").style.boxShadow),
    };
  } finally {
    tree.unmount();
    for (const name of Object.keys(layout)) {
      Reflect.deleteProperty(prototype, name);
    }
  }
}

/** Whether the panel can go below the tabs, and from which width on it does. */
function wrapOf(orientation: "horizontal" | "vertical"): readonly string[] {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(Tabs, { items: TAB_ITEMS, orientation, testId: "t" }),
    ),
  );
  try {
    const { flexBasis } = tree.getByTestId("t-panel-overview").style;
    return [tree.getByTestId("t").style.flexWrap, flexBasis];
  } finally {
    tree.unmount();
  }
}

await describe("Tabs", async () => {
  await it("rounds underline tabs only on the sides away from the line", () => {
    assert.deepEqual(roundCornersOf("horizontal"), ["start-start", "start-end"]);
    assert.deepEqual(roundCornersOf("vertical"), ["start-start", "end-start"]);
  });

  await it("scrolls only where the tabs do not fit, and draws no shadow it would cut off", async () => {
    assert.deepEqual(await readList(400), { overflow: "", hasShadow: true });
    assert.deepEqual(await readList(399), { overflow: "", hasShadow: true });
    assert.deepEqual(await readList(360), { overflow: "auto", hasShadow: false });
    assert.deepEqual(await readList(400, true), { overflow: "", hasShadow: true });
    assert.deepEqual(await readList(360, true), { overflow: "auto", hasShadow: false });
  });

  await it("lets tabs scroll until they are measured", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Tabs, { items: TAB_ITEMS }),
      ),
    );
    assert.ok(/role="tablist"[^>]*overflow-x:auto/u.test(html));
  });

  await it("navigates tabs with arrow, Home, End keys and updates tabpanel", () => {
    const changes: string[] = [];

    const tree = DomTestController.renderWeb(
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

  await it("shows the nearest tab that is left when the active one is removed", () => {
    const changes: string[] = [];
    const draw = (...values: readonly string[]): ReturnType<typeof createElement> =>
      createElement(
        VolouxProvider,
        null,
        createElement(Tabs, {
          items: TAB_ITEMS.filter((item) => values.includes(item.value)),
          testId: "t",
          onChange: (next: string) => {
            changes.push(next);
          },
        }),
      );
    const tree = DomTestController.renderWeb(draw("overview", "activity", "billing", "team"));
    const readActive = (): string | undefined =>
      tree.query('[role="tab"][aria-selected="true"]')?.dataset.testid;
    const readFocused = (): string | undefined => tree.query('[role="tab"]:focus')?.dataset.testid;
    try {
      const overview = tree.getByTestId("t-tab-overview");
      act(() => {
        overview.focus();
      });
      DomTestController.dispatchKey(overview, "ArrowRight");
      assert.equal(readActive(), "t-tab-activity");

      tree.rerender(draw("overview", "billing", "team"));
      assert.equal(readActive(), "t-tab-team", "the next one that is enabled");
      assert.equal(readFocused(), "t-tab-team");
      tree.rerender(draw("overview", "billing"));
      assert.equal(readActive(), "t-tab-overview", "there is none after it");
      assert.equal(readFocused(), "t-tab-overview");
      tree.rerender(draw("team"));
      assert.equal(readActive(), "t-tab-team");
      assert.deepEqual(changes, ["activity"], "only what people choose is reported");
    } finally {
      tree.unmount();
    }
  });

  await it("ties tabs and panels together whatever their values are", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(Tabs, { items: [{ value: "my team", label: "Team", content: "Ada" }] }),
      ),
    );
    try {
      const tab = tree.query('[role="tab"]');
      const panel = tree.query('[role="tabpanel"]');
      assert.match(tab?.id ?? "", /^\S+$/u);
      assert.equal(panel?.getAttribute("aria-labelledby"), tab?.id);
      assert.equal(tab?.getAttribute("aria-controls"), panel?.id);
    } finally {
      tree.unmount();
    }
  });

  await it("moves the panel of vertical tabs below them where it would get too narrow", () => {
    assert.deepEqual(wrapOf("vertical"), ["wrap", "160px"]);
    assert.notEqual(wrapOf("horizontal")[0], "wrap");
  });

  await it("supports vertical orientation and glass variant in SSR", () => {
    const html = DomTestController.renderSsr(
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
    const tree = DomTestController.renderWeb(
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

  await it("manages selection, roving focus, and drag reordering via TabsModel and TabsController", () => {
    const descriptors = [
      { value: "overview" },
      { value: "activity" },
      { value: "billing", disabled: true },
      { value: "team" },
    ];
    const model = new TabsModel({ items: descriptors, defaultValue: "overview" });
    const controller = new TabsController(model);
    const changes: string[] = [];
    const orders: Array<readonly string[]> = [];

    assert.equal(controller.getState().activeValue, "overview");
    assert.deepEqual(controller.getSelectionController().getSelectedIds(), ["overview"]);
    assert.equal(
      controller.selectTab("billing", (val) => changes.push(val)),
      false,
    );
    assert.equal(
      controller.selectTab("activity", (val) => changes.push(val)),
      true,
    );
    assert.equal(controller.getState().activeValue, "activity");
    assert.equal(controller.getState().panelDirection, "left");

    // Keyboard roving skips disabled index 2 and lands on "team"
    let prevented = false;
    controller.handleKeyDown(
      1,
      {
        key: "ArrowRight",
        preventDefault: () => {
          prevented = true;
        },
        stopPropagation: () => undefined,
      },
      {
        canReorder: true,
        orientation: "horizontal",
        isRtl: false,
        tabNodes: [],
        onChange: (val) => changes.push(val),
      },
    );
    assert.equal(prevented, true);
    assert.equal(controller.getState().activeValue, "team");

    // Alt+ArrowLeft reorders "team" from index 3 to index 2
    controller.handleKeyDown(
      3,
      {
        key: "ArrowLeft",
        altKey: true,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
      },
      {
        canReorder: true,
        orientation: "horizontal",
        isRtl: false,
        tabNodes: [],
        onReorder: (order) => orders.push(order),
      },
    );
    assert.deepEqual(orders, [["overview", "activity", "team", "billing"]]);
    assert.deepEqual(controller.getState().orderedValues, [
      "overview",
      "activity",
      "team",
      "billing",
    ]);
    assert.deepEqual(changes, ["activity", "team"]);
  });
});
