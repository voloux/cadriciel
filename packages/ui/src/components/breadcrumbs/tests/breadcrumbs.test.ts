import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { BaseController, BaseModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Breadcrumbs,
  BreadcrumbsController,
  BreadcrumbsModel,
} from "../../../../dist/components/breadcrumbs/index.js";

import type { ReactElement } from "react";

const trailOf = (labels: readonly string[], maxItems?: number): ReactElement =>
  createElement(
    VolouxProvider,
    null,
    createElement(Breadcrumbs, {
      items: labels.map((label) => ({ label, onPress: () => {} })),
      maxItems,
      testId: "path",
    }),
  );

const readItems = (selector: string): readonly HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>(selector),
];

await describe("Breadcrumbs", async () => {
  await it("shows every page of a trail in which names repeat", () => {
    const tree = DomTestController.renderWeb(trailOf(["Home"]));
    try {
      for (const labels of [
        ["src", "app", "app", "src"],
        ["src", "src", "app", "src", "lib"],
        ["Home", "src"],
        ["src", "Home", "src"],
      ]) {
        tree.rerender(trailOf(labels));
        const shown = readItems('[data-testid="path"] li').map((item) => item.textContent);
        assert.deepEqual(shown, labels);
      }
    } finally {
      tree.unmount();
    }
  });

  await it("highlights only the page under the pointer, also if another one has its name", () => {
    const tree = DomTestController.renderWeb(trailOf(["src", "app", "src", "Home"]));
    try {
      const links = readItems('[data-testid="path"] button');
      const atRest = links.map((link) => link.style.color);
      DomTestController.dispatchPointer(links[0] ?? tree.container, "pointerover");
      const hovered = links.map((link) => link.style.color);
      assert.notEqual(hovered[0], atRest[0]);
      assert.deepEqual(hovered.slice(1), atRest.slice(1));

      tree.rerender(trailOf(["Home", "src", "src", "src", "app"], 3));
      act(() => {
        tree.getByTestId("path-ellipsis").click();
      });
      const hidden = readItems('[role="menuitem"]');
      assert.deepEqual(
        hidden.map((item) => item.getAttribute("data-testid")),
        ["path-hidden-src", "path-hidden-src-2", "path-hidden-src-3"],
      );
    } finally {
      tree.unmount();
    }
  });

  await it("collapses middle ancestors into interactive ellipsis menu and marks terminal page", () => {
    const clicked: string[] = [];

    const items = [
      {
        id: "home",
        label: "Home",
        onPress: () => {
          clicked.push("home");
        },
      },
      {
        id: "org",
        label: "Organization",
        onPress: () => {
          clicked.push("org");
        },
      },
      {
        id: "team",
        label: "Engineering",
        onPress: () => {
          clicked.push("team");
        },
      },
      {
        id: "repo",
        label: "Voloux",
        onPress: () => {
          clicked.push("repo");
        },
      },
      { id: "settings", label: "Settings" },
    ];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(Breadcrumbs, { items, maxItems: 3, testId: "trail" }),
      ),
    );

    try {
      const nav = tree.getByTestId("trail");
      assert.equal(nav.tagName, "NAV");

      const terminal = tree.getByTestId("trail-item-settings");
      assert.equal(terminal.getAttribute("aria-current"), "page");

      const ellipsis = tree.getByTestId("trail-ellipsis");
      assert.equal(ellipsis.getAttribute("aria-expanded"), "false");

      act(() => {
        ellipsis.click();
      });
      assert.equal(ellipsis.getAttribute("aria-expanded"), "true");

      const menu = document.body.querySelector<HTMLElement>('[data-testid="trail-ellipsis-menu"]');
      assert.ok(menu !== null);
      assert.equal(menu.getAttribute("role"), "menu");
      assert.ok(menu.textContent.includes("Organization"));
      assert.ok(menu.textContent.includes("Engineering"));

      const orgItem = document.body.querySelector<HTMLElement>('[data-testid="trail-hidden-org"]');
      assert.ok(orgItem !== null);
      act(() => {
        orgItem.click();
      });
      assert.deepEqual(clicked, ["org"]);
      assert.equal(ellipsis.getAttribute("aria-expanded"), "false");

      // Keyboard: opening moves focus to the first hidden item, Escape returns it to the trigger.
      act(() => {
        ellipsis.focus();
        ellipsis.click();
      });
      const firstHidden = document.body.querySelector<HTMLElement>('[role="menuitem"]');
      assert.ok(firstHidden !== null);
      assert.equal(document.activeElement, firstHidden);
      DomTestController.dispatchKey(firstHidden, "Escape");
      assert.equal(ellipsis.getAttribute("aria-expanded"), "false");
      assert.equal(document.activeElement, ellipsis);
    } finally {
      tree.unmount();
    }
  });

  await it("renders RTL direction and aria-current in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Breadcrumbs, {
          items: [
            { id: "root", label: "Root", href: "/" },
            { id: "leaf", label: "Current" },
          ],
          dir: "rtl",
          testId: "ssr-trail",
        }),
      ),
    );

    assert.ok(html.includes("<nav"));
    assert.ok(html.includes('dir="rtl"'));
    assert.ok(html.includes('aria-current="page"'));
    assert.ok(html.includes("Current"));
  });

  await it("extends BaseModel and BaseController for breadcrumb collapse state", () => {
    const model = new BreadcrumbsModel({
      items: [
        { id: "a", label: "A" },
        { id: "b", label: "B" },
        { id: "c", label: "C" },
        { id: "d", label: "D" },
      ],
      maxItems: 3,
    });
    const controller = new BreadcrumbsController(model);

    assert.ok(model instanceof BaseModel);
    assert.ok(controller instanceof BaseController);
    assert.equal(controller.getState().leadingItems.length, 1);
    assert.equal(controller.getState().hiddenItems.length, 2);
    assert.equal(controller.getState().trailingItems.length, 1);

    controller.toggleMenu();
    assert.equal(controller.getState().menuOpen, true);
    controller.closeMenu();
    assert.equal(controller.getState().menuOpen, false);
  });
});
