import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Drawer,
  DrawerController,
  DrawerLayoutStyleResolver,
  DrawerModel,
} from "../../../../dist/components/drawer/index.js";

const hasHandle = (enabled: boolean): boolean => {
  const testId = enabled ? "resize-on" : "resize-off";
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated", interaction: { resizing: { enabled } } } },
      createElement(Drawer, { open: true, title: "Resizable", resizable: true, testId }, "Body"),
    ),
  );
  try {
    return document.querySelector(`[data-testid="${testId}-resize-handle"]`) !== null;
  } finally {
    tree.unmount();
  }
};

await describe("Drawer", async () => {
  await it("resolves logical start/end sides for LTR and RTL and dismisses on Escape", () => {
    let closedCount = 0;

    const ltrTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Drawer,
          {
            open: true,
            side: "start",
            size: "sm",
            dir: "ltr",
            title: "Navigation",
            testId: "nav-drawer",
            onOpenChange: (next) => {
              if (!next) {
                closedCount += 1;
              }
            },
          },
          "Drawer links",
        ),
      ),
    );

    try {
      const backdrop = document.querySelector('[data-testid="nav-drawer-backdrop"]');
      assert.ok(backdrop instanceof HTMLElement);
      assert.equal(backdrop.style.justifyContent, "flex-start");

      const dialog = document.querySelector('[data-testid="nav-drawer"]');
      assert.ok(dialog instanceof HTMLElement);
      assert.equal(dialog.getAttribute("role"), "dialog");
      assert.equal(dialog.getAttribute("aria-modal"), "true");
      assert.ok(dialog.textContent.includes("Navigation"));

      const scope = document.querySelector('[data-testid="nav-drawer-focus-scope"]');
      assert.ok(scope instanceof HTMLElement);
      assert.equal(scope.style.width, "280px");
      DomTestController.dispatchKey(scope, "Escape");
      assert.equal(closedCount, 1);
    } finally {
      ltrTree.unmount();
    }

    const rtlTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Drawer,
          { open: true, side: "start", dir: "rtl", title: "RTL Drawer", testId: "rtl-drawer" },
          "RTL content",
        ),
      ),
    );

    try {
      const backdrop = document.querySelector('[data-testid="rtl-drawer-backdrop"]');
      assert.ok(backdrop instanceof HTMLElement);
      assert.equal(backdrop.getAttribute("dir"), "rtl");
      assert.equal(backdrop.style.justifyContent, "flex-start");
    } finally {
      rtlTree.unmount();
    }
  });

  await it("supports top/bottom sides and SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Drawer,
          { open: true, side: "bottom", size: "md", title: "Inspector" },
          "Details",
        ),
      ),
    );
    assert.ok(html.includes('role="dialog"'));
    assert.ok(html.includes("Inspector"));
  });

  await it("renders the resize handle only while config.interaction.resizing is enabled", () => {
    assert.equal(hasHandle(true), true);
    assert.equal(hasHandle(false), false);
  });

  await it("keeps its parts out of the notch at the edges of the window that it touches", () => {
    const edgesOf = DrawerLayoutStyleResolver.resolveSafeAreaEdges;
    assert.deepEqual(edgesOf("left", "md"), ["top", "bottom", "left"]);
    assert.deepEqual(edgesOf("bottom", "md"), ["right", "bottom", "left"]);
    assert.deepEqual(edgesOf("right", "full"), ["top", "right", "bottom", "left"]);
  });

  await it("lets an app arrange its parts and paint its panel", () => {
    const { parts, surface } = DrawerLayoutStyleResolver.splitPanel({
      backgroundColor: "#123456",
      flexDirection: "column-reverse",
      gap: 4,
      padding: 32,
    });
    assert.equal(parts.flexDirection, "column-reverse");
    assert.equal(parts.gap, 4);
    assert.deepEqual(surface, { backgroundColor: "#123456", flexDirection: "column", padding: 32 });
  });

  await it("resolves layout and handles dismissal via DrawerModel, DrawerController, and DrawerLayoutStyleResolver", () => {
    const openChanges: boolean[] = [];
    const model = new DrawerModel(true);
    const controller = new DrawerController(model);
    controller.syncOptions({
      open: true,
      closeOnBackdrop: true,
      closeOnEscape: true,
      doubleTapWindowMs: 300,
      onOpenChange: (next) => {
        openChanges.push(next);
      },
    });

    const ltrStart = DrawerLayoutStyleResolver.resolve({
      side: "start",
      size: "sm",
      writingDirection: "ltr",
    });
    assert.equal(ltrStart.physicalSide, "left");
    assert.equal(ltrStart.width, 280);

    const rtlStart = DrawerLayoutStyleResolver.resolve({
      side: "start",
      size: "lg",
      writingDirection: "rtl",
    });
    assert.equal(rtlStart.physicalSide, "right");
    assert.equal(rtlStart.width, 520);

    controller.handleBackdropPointerDown();
    controller.handleBackdropClick();
    assert.deepEqual(openChanges, [false]);
    assert.equal(controller.isDrawerOpen(), false);
  });
});
