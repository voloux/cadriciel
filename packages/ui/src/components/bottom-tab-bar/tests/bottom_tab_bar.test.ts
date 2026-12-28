import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { BaseController, BaseModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";
import { ColorSpaceController } from "@voloux/ui/tokens";

import {
  BottomTabBar,
  BottomTabBarController,
  BottomTabBarModel,
} from "../../../../dist/components/bottom-tab-bar/index.js";

import type { TestContext } from "node:test";

const TAB_ITEMS = [
  { id: "home", label: "Home", icon: createElement("span", null, "H") },
  { id: "inbox", label: "Inbox", icon: createElement("span", null, "I"), badge: 120 },
  { id: "profile", label: "Profile", icon: createElement("span", null, "P") },
];

const send = (target: Element, type: string, clientX: number): void => {
  act(() => {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX,
        detail: type === "click" ? 1 : 0,
        pointerId: 1,
        pointerType: "mouse",
      }),
    );
  });
};

/** Mocked time passes in small steps, so that what each timer starts can run as well. */
const passTime = (context: TestContext, ms: number): void => {
  for (let passed = 0; passed < ms; passed += 20) {
    act(() => {
      context.mock.timers.tick(20);
    });
  }
};

await describe("BottomTabBar", async () => {
  await it("selects inactive tabs, calls onReselect on active tab, and renders badges", () => {
    const selected: string[] = [];
    const reselected: string[] = [];

    const tree = DomTestController.renderWeb(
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

  await it("does nothing but its long press action when a tab is held", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const log: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(BottomTabBar, {
          items: TAB_ITEMS,
          activeId: "home",
          testId: "tabs",
          onLongPress: (id: string) => {
            log.push(`hold ${id}`);
          },
          onReselect: (id: string) => {
            log.push(`again ${id}`);
          },
          onSelect: (id: string) => {
            log.push(`select ${id}`);
          },
        }),
      ),
    );
    try {
      const tabs = tree.queryAll('[role="tab"]');
      const [home, inbox] = tabs;
      assert.ok(home !== undefined && inbox !== undefined);
      for (const [index, tab] of tabs.entries()) {
        Object.defineProperty(tab, "getBoundingClientRect", {
          value: () => ({ left: index * 100, top: 0, width: 100, height: 50 }),
        });
      }
      const hold = (tab: Element, clientX: number): void => {
        send(tab, "pointerdown", clientX);
        passTime(context, 600);
      };

      for (const [tab, clientX] of [
        [home, 50],
        [inbox, 150],
      ] as const) {
        hold(tab, clientX);
        send(tab, "pointerup", clientX);
        send(tab, "click", clientX);
      }
      assert.deepEqual(log.splice(0), ["hold home", "hold inbox"]);

      // Released beside the tab, so that no click follows.
      hold(home, 50);
      send(home, "pointermove", 150);
      send(home, "pointerup", 150);
      assert.deepEqual(log.splice(0), ["hold home"]);
      DomTestController.dispatchKey(home, "Enter");
      assert.deepEqual(log.splice(0), ["again home"]);
      hold(inbox, 150);
      send(inbox, "pointerup", 50);
      passTime(context, 20);
      act(() => {
        inbox.click();
      });
      assert.deepEqual(
        log.splice(0),
        ["hold inbox", "select inbox"],
        "a screen reader has no keys",
      );

      send(inbox, "pointerdown", 150);
      send(inbox, "pointerup", 150);
      send(inbox, "click", 150);
      assert.deepEqual(log, ["select inbox"]);
    } finally {
      tree.unmount();
    }
  });

  await it("covers the page that scrolls below it in dark mode", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft", color: { scheme: "dark" } } },
        createElement(BottomTabBar, {
          activeId: "home",
          items: TAB_ITEMS,
          onSelect: (): void => undefined,
          testId: "bar",
        }),
      ),
    );
    try {
      const fill = tree.getByTestId("bar-surface").style.backgroundColor;
      assert.equal(ColorSpaceController.parseToOklch(fill).alpha, 1, fill);
    } finally {
      tree.unmount();
    }
  });

  await it("renders nav and tablist in SSR", () => {
    const html = DomTestController.renderSsr(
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

  await it("extends BaseModel and BaseController for tab bar navigation", () => {
    const selected: string[] = [];
    const model = new BottomTabBarModel({ items: TAB_ITEMS, activeId: "home" });
    const controller = new BottomTabBarController(model);

    assert.ok(model instanceof BaseModel);
    assert.ok(controller instanceof BaseController);
    assert.equal(controller.getState().activeIndex, 0);

    controller.handleKeyDown(
      0,
      { key: "ArrowRight", preventDefault: () => undefined, stopPropagation: () => undefined },
      {
        isRtl: false,
        tabNodes: [],
        onSelect: (id) => {
          selected.push(id);
        },
      },
    );
    assert.deepEqual(selected, ["inbox"]);
  });
});
