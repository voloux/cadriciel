import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { Icon, IconAdapterContext } from "@voloux/ui/primitives";

import {
  ActionBar,
  ActionSheet,
  Alert,
  Banner,
  BottomTabBar,
  Breadcrumbs,
  Button,
  Chip,
  CommandPalette,
  ContextMenu,
  DropdownMenu,
  NavigationRail,
  SegmentedControl,
  Sidebar,
  SplitButton,
  ToggleButton,
  TopAppBar,
  TreeView,
  VolouxProvider,
} from "../dist/index.js";

import type { ComponentProps, ReactElement } from "react";

type IconAdapter = NonNullable<ComponentProps<typeof IconAdapterContext>["value"]>;

const noop = (): void => {};
const NAME = "heart-fill";
const ITEM = { id: "favorite", label: "Favorite", icon: NAME };

const SLOTS: ReadonlyArray<readonly [string, ReactElement]> = [
  [
    "ActionBar",
    createElement(ActionBar, {
      actions: [{ ...ITEM, onPress: noop }],
      onClear: noop,
      selectedCount: 1,
    }),
  ],
  ["ActionSheet", createElement(ActionSheet, { actions: [ITEM], defaultOpen: true })],
  ["Alert", createElement(Alert, { icon: NAME, title: "Saved" })],
  ["Banner", createElement(Banner, { icon: NAME, title: "Saved" })],
  [
    "BottomTabBar",
    createElement(BottomTabBar, { activeId: "none", items: [ITEM], onSelect: noop }),
  ],
  ["Breadcrumbs", createElement(Breadcrumbs, { items: [ITEM, { id: "b", label: "Here" }] })],
  ["Button", createElement(Button, { leadingIcon: NAME }, "Save")],
  ["Chip", createElement(Chip, { label: "Favorite", leadingIcon: NAME })],
  ["CommandPalette", createElement(CommandPalette, { defaultOpen: true, items: [ITEM] })],
  ["ContextMenu", createElement(ContextMenu, { defaultOpen: true, items: [ITEM], trigger: "Go" })],
  [
    "DropdownMenu",
    createElement(DropdownMenu, { defaultOpen: true, items: [ITEM], trigger: "Go" }),
  ],
  [
    "NavigationRail",
    createElement(NavigationRail, { activeId: "none", items: [ITEM], onSelect: noop }),
  ],
  [
    "SegmentedControl",
    createElement(SegmentedControl, {
      options: [
        { value: "favorite", label: "Favorite", icon: NAME },
        { value: "all", label: "All" },
      ],
    }),
  ],
  ["Sidebar", createElement(Sidebar, { sections: [{ id: "main", items: [ITEM] }] })],
  ["ToggleButton", createElement(ToggleButton, { leadingIcon: NAME }, "Favorite")],
  ["TopAppBar", createElement(TopAppBar, { actionItems: [ITEM], title: "Inbox" })],
  ["TreeView", createElement(TreeView, { nodes: [ITEM] })],
];

/** An icon set of outlines, which are invisible without a line. */
const OUTLINE_SET: IconAdapter = {
  renderIcon: ({ name, size, color, strokeWidth, lineCap, testId }) =>
    createElement("svg", {
      "data-line": `${String(strokeWidth)}/${lineCap}`,
      "data-outline-icon": name,
      "data-testid": testId,
      height: size,
      stroke: color,
      width: size,
    }),
};

await describe("@voloux/ui icon slots", async () => {
  await it("show the icon for the name of an icon", () => {
    for (const [component, element] of SLOTS) {
      const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
      try {
        const { body } = tree.container.ownerDocument;
        assert.ok(body.querySelector(`[data-vx-icon="${NAME}"]`) !== null, component);
        assert.ok(!body.textContent.includes(NAME), `${component} does not print the name`);
      } finally {
        tree.unmount();
      }
    }
  });

  await it("draw the menu of a split button with its icons", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(SplitButton, { label: "Save", menuItems: [ITEM], testId: "save" }),
      ),
    );
    try {
      DomTestController.dispatchKey(tree.getByTestId("save-trigger"), "ArrowDown");
      assert.ok(tree.query(`[role="menuitem"] [data-vx-icon="${NAME}"]`) !== null);
    } finally {
      tree.unmount();
    }
  });

  await it("give a custom icon set the line of the brand, and turn its icons from the outside", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            icons: { strokeWidth: 3, lineCap: "square", opticalWeightMatch: false },
            layout: { direction: "rtl" },
          },
        },
        createElement(
          IconAdapterContext,
          { value: OUTLINE_SET },
          createElement(Icon, { name: "star", testId: "plain" }),
          createElement(Icon, { name: "chevron-right", testId: "arrow" }),
          createElement(Icon, { name: "gear", rotate: 90, testId: "turned" }),
          createElement(Icon, { name: "gear", spin: true, testId: "spinning" }),
          createElement(Icon, { name: "gear", style: { opacity: 0.5 }, testId: "faded" }),
        ),
      ),
    );
    try {
      const styleAround = (testId: string): string =>
        tree.getByTestId(testId).parentElement?.getAttribute("style") ?? "";
      const plain = tree.getByTestId("plain");
      assert.equal(plain.getAttribute("data-line"), "3/square");
      assert.doesNotMatch(styleAround("plain"), /transform/u);
      assert.match(styleAround("arrow"), /transform: ?scaleX\(-1\)/u);
      assert.match(styleAround("turned"), /transform: ?rotate\(90deg\)/u);
      assert.match(styleAround("spinning"), /animation/u);
      assert.match(styleAround("faded"), /opacity: ?0\.5/u);
    } finally {
      tree.unmount();
    }
  });
});
