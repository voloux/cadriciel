import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InputModalityController } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  SplitPane,
  SplitPaneController,
  SplitPaneModel,
  SplitPaneStyleResolver,
  clampSplitRatio,
} from "../../../../dist/components/split-pane/index.js";

function press(node: HTMLElement, pointerType: "mouse" | "touch", button = 0): void {
  const init = { bubbles: true, button, pointerId: 1, pointerType };
  act(() => {
    node.dispatchEvent(new PointerEvent("pointerdown", { ...init, cancelable: true }));
    node.dispatchEvent(new PointerEvent("pointerup", init));
  });
}

await describe("SplitPane", async () => {
  await it("renders two panes separated by an accessible keyboard-resizable separator", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(SplitPane, {
          initialRatio: 0.5,
          minRatio: 0.2,
          maxRatio: 0.8,
          step: 0.1,
          primary: createElement("div", null, "Left"),
          secondary: createElement("div", null, "Right"),
          testId: "workspace-split",
        }),
      ),
    );

    try {
      const handle = view.getByRole("separator");
      assert.equal(handle.getAttribute("aria-valuenow"), "50");
      assert.equal(handle.getAttribute("aria-valuemin"), "20");
      assert.equal(handle.getAttribute("aria-valuemax"), "80");

      DomTestController.dispatchKey(handle, "ArrowRight");
      assert.equal(handle.getAttribute("aria-valuenow"), "60");

      DomTestController.dispatchKey(handle, "ArrowLeft");
      assert.equal(handle.getAttribute("aria-valuenow"), "50");
    } finally {
      view.unmount();
    }
  });

  await it("goes on with the keys from a press, and shows its ring with the first one", () => {
    InputModalityController.resetForTests();
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            interaction: {
              focusRing: { width: 3, offset: 0, style: "solid", visibility: "keyboard-only" },
            },
          },
        },
        createElement(SplitPane, {
          initialRatio: 0.5,
          step: 0.1,
          primary: createElement("div", null, "Left"),
          secondary: createElement("div", null, "Right"),
          testId: "pressed",
        }),
      ),
    );

    try {
      const handle = view.getByTestId("pressed-handle");
      const hasRing = (): boolean => (handle.getAttribute("style") ?? "").includes("0 0 0 3px");
      press(handle, "mouse", 2);
      assert.ok(document.activeElement !== handle, "after a press that opens a menu");

      // The on-screen keyboard would close while the finger drags.
      press(handle, "touch");
      assert.ok(document.activeElement !== handle, "after a drag with a finger");
      act(() => {
        handle.click();
      });
      assert.ok(document.activeElement === handle, "after a tap");
      act(() => {
        handle.blur();
      });

      press(handle, "mouse");
      assert.ok(document.activeElement === handle, "after a press");
      assert.equal(hasRing(), false);

      DomTestController.dispatchKey(handle, "ArrowRight");
      assert.equal(handle.getAttribute("aria-valuenow"), "60");
      assert.equal(hasRing(), true);

      act(() => {
        handle.blur();
      });
      assert.equal(hasRing(), false);
    } finally {
      view.unmount();
      InputModalityController.resetForTests();
    }
  });

  await it("toggles collapse with Enter when collapsible and resets on double click", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(SplitPane, {
          initialRatio: 0.4,
          collapsible: true,
          step: 0.1,
          primary: createElement("div", null, "Primary"),
          secondary: createElement("div", null, "Secondary"),
          testId: "collapsible-split",
        }),
      ),
    );

    try {
      const handle = view.getByTestId("collapsible-split-handle");
      assert.equal(handle.getAttribute("aria-valuenow"), "40");

      DomTestController.dispatchKey(handle, "ArrowRight");
      assert.equal(handle.getAttribute("aria-valuenow"), "50");

      assert.equal(handle.getAttribute("aria-orientation"), "vertical");
      const primary = view.getByTestId("collapsible-split-primary");
      assert.equal(primary.style.visibility, "");

      DomTestController.dispatchKey(handle, "Enter");
      assert.equal(handle.getAttribute("aria-valuenow"), "0");
      // Collapsed content leaves the tab order and the accessibility tree.
      assert.equal(primary.style.visibility, "hidden");

      DomTestController.dispatchKey(handle, "Enter");
      assert.equal(handle.getAttribute("aria-valuenow"), "50");
      assert.equal(primary.style.visibility, "");

      DomTestController.dispatchPointer(handle, "click");
      DomTestController.dispatchPointer(handle, "click");
      assert.equal(handle.getAttribute("aria-valuenow"), "40");
    } finally {
      view.unmount();
    }
  });

  await it("renders a non-interactive divider when resizing is disabled in config", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { interaction: { resizing: { enabled: false } } } },
        createElement(SplitPane, {
          primary: createElement("div", null, "Primary"),
          secondary: createElement("div", null, "Secondary"),
          testId: "locked-split",
        }),
      ),
    );
    const handleMarkup = /<[^>]*data-testid="locked-split-handle"[^>]*>/u.exec(html)?.[0] ?? "";
    assert.ok(handleMarkup.includes('aria-orientation="vertical"'));
    assert.ok(!handleMarkup.includes("tabindex"));
    assert.ok(!handleMarkup.includes("ew-resize"));
  });

  await it("manages ratio, collapse, and focus state via SplitPaneModel and SplitPaneController", () => {
    const model = new SplitPaneModel({
      initialRatio: 0.4,
      collapsible: true,
      resizingEnabled: true,
      doubleClickWindowMs: 300,
      systemReducedMotion: false,
      configReducedMotion: "system",
      durationScale: 1,
    });
    const controller = new SplitPaneController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().currentRatio, 0.4);

    controller.updateRatio(0.6);
    assert.equal(controller.getState().currentRatio, 0.6);

    let tactileTriggered = false;
    controller.toggleCollapse(() => {
      tactileTriggered = true;
    });
    assert.equal(tactileTriggered, true);
    assert.equal(controller.getState().currentRatio, 0);

    controller.toggleCollapse(() => undefined);
    assert.equal(controller.getState().currentRatio, 0.6);
    assert.equal(clampSplitRatio(1.2, 0.15, 0.85), 0.85);
    assert.equal(typeof SplitPaneStyleResolver.resolve, "function");
  });

  await it("moves the divider when its limits change later, but keeps a collapsed pane closed", () => {
    const options = {
      collapsible: true,
      resizingEnabled: true,
      doubleClickWindowMs: 300,
      systemReducedMotion: false,
      configReducedMotion: "system",
      durationScale: 1,
    } as const;
    const controller = new SplitPaneController({ ...options, initialRatio: 0.5 });
    const sync = (changed: {
      minRatio?: number;
      maxRatio?: number;
      collapsible?: boolean;
    }): number => {
      controller.syncOptions({ ...options, ...changed });
      return controller.getState().currentRatio;
    };
    assert.equal(sync({ maxRatio: 0.4 }), 0.4);
    assert.equal(sync({ minRatio: 0.6 }), 0.6);
    controller.toggleCollapse(() => undefined);
    assert.equal(sync({ minRatio: 0.3 }), 0);
    assert.equal(sync({ minRatio: 0.3, collapsible: false }), 0.3);
  });
});
