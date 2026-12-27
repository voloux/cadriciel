import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { Icon } from "@voloux/ui/primitives";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  FabPositionStyleResolver,
  FloatingActionButton,
  FloatingActionButtonController,
  FloatingActionButtonModel,
} from "../../../../dist/components/floating-action-button/index.js";

/** Presses a key on the focused element, and tells which one has the focus then. */
function press(key: string, options: { readonly ctrlKey?: boolean } = {}): string | null {
  const focused = document.activeElement;
  assert.ok(focused !== null);
  DomTestController.dispatchKey(focused, key, options);
  return document.activeElement?.getAttribute("data-testid") ?? null;
}

/** Whether a press on an element leaves the focus where it is. */
function keepsFocus(target: HTMLElement): boolean {
  const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
  act(() => {
    target.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

await describe("FloatingActionButton", async () => {
  await it("expands speed-dial actions with scrim, fires action, and closes on Escape", () => {
    let createdNote = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FloatingActionButton, {
          icon: createElement(Icon, { name: "plus-lg" }),
          label: "Create",
          extended: true,
          testId: "main-fab",
          actions: [
            {
              id: "note",
              label: "New note",
              icon: createElement(Icon, { name: "star" }),
              onPress: () => {
                createdNote += 1;
              },
            },
          ],
        }),
      ),
    );

    try {
      const fab = tree.getByTestId("main-fab");
      assert.equal(fab.getAttribute("aria-expanded"), "false");
      assert.ok(fab.textContent.includes("Create"));

      act(() => {
        fab.click();
      });
      assert.equal(fab.getAttribute("aria-expanded"), "true");
      assert.equal(tree.getByTestId("main-fab-scrim").getAttribute("aria-hidden"), "true");
      assert.equal(tree.getByTestId("main-fab-actions").getAttribute("role"), "menu");

      DomTestController.dispatchKey(fab, "Escape");
      assert.equal(fab.getAttribute("aria-expanded"), "false");

      act(() => {
        fab.click();
      });
      const noteAction = tree.getByTestId("main-fab-action-note");
      act(() => {
        noteAction.focus();
        noteAction.click();
      });
      assert.equal(createdNote, 1);
      assert.equal(tree.container.ownerDocument.activeElement, fab);
      assert.equal(fab.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("leads from the button to its actions with the arrow keys", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(FloatingActionButton, {
          icon: createElement(Icon, { name: "plus-lg" }),
          label: "Create",
          testId: "fab",
          actions: ["note", "photo", "file"].map((id) => ({
            id,
            label: id,
            icon: createElement(Icon, { name: "star" }),
            disabled: id === "photo",
            onPress: () => {},
          })),
        }),
      ),
    );
    try {
      const fab = tree.getByTestId("fab");
      fab.focus();
      assert.equal(press("ArrowUp"), "fab");
      act(() => {
        fab.click();
      });
      // The actions stand above the button, and the one in the middle is disabled.
      assert.equal(press("ArrowUp"), "fab-action-note");
      assert.equal(press("ArrowUp"), "fab-action-file");
      assert.equal(press("ArrowUp"), "fab-action-note");
      assert.equal(press("ArrowDown"), "fab-action-file");
      assert.equal(press("Home"), "fab-action-note");
      assert.equal(press("End"), "fab-action-file");
      assert.equal(press("Home", { ctrlKey: true }), "fab-action-file");
      assert.equal(press("Escape"), "fab");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the keyboard when the space between two actions is pressed", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FloatingActionButton, {
          icon: "plus",
          testId: "fab",
          actions: [{ id: "note", label: "Note", icon: "star", onPress: () => {} }],
        }),
      ),
    );
    try {
      const fab = tree.getByTestId("fab");
      act(() => {
        fab.click();
        fab.focus();
      });
      assert.equal(keepsFocus(tree.getByTestId("fab-actions")), true);
      assert.equal(keepsFocus(tree.getByTestId("fab-action-note")), false, "it gets the focus");

      // Escape closes the actions also when something else on the page has the focus.
      act(() => {
        fab.blur();
      });
      assert.equal(press("Escape"), "fab");
      assert.equal(fab.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the button in the middle and the actions in a low window", () => {
    assert.equal(FabPositionStyleResolver.resolveAlignment("bottom-center"), "center");
    assert.equal(FabPositionStyleResolver.resolveAlignment("top-start"), "flex-start");
    assert.equal(FabPositionStyleResolver.resolveAlignment("bottom-end"), "flex-end");

    const lowWindow = { taken: 108, gap: 8, isNarrow: false } as const;
    const atEnd = FabPositionStyleResolver.resolveDial({ ...lowWindow, position: "bottom-end" });
    assert.equal(atEnd.maxHeight, "calc(100dvh - 108px)");
    // The next column stands towards the page.
    assert.equal(atEnd.flexWrap, "wrap-reverse");
    const atStart = FabPositionStyleResolver.resolveDial({ ...lowWindow, position: "top-start" });
    assert.equal(atStart.flexWrap, "wrap");

    const narrow = FabPositionStyleResolver.resolveDial({
      ...lowWindow,
      position: "bottom-end",
      isNarrow: true,
    });
    assert.equal(narrow.overflowY, "auto");
    assert.equal(narrow.flexWrap, undefined);
  });

  await it("hides extended label when collapsed and supports SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(FloatingActionButton, {
          icon: createElement(Icon, { name: "plus-lg" }),
          label: "Compose",
          extended: true,
          collapsed: true,
        }),
      ),
    );
    assert.ok(html.includes('aria-label="Compose"'));
    assert.equal(html.includes(">Compose<"), false);
  });

  await it("manages dial and interaction state via FloatingActionButtonModel, FloatingActionButtonController, and FabPositionStyleResolver", () => {
    const model = new FloatingActionButtonModel(false);
    const controller = new FloatingActionButtonController(model);

    assert.equal(controller.getState().dialOpen, false);
    assert.equal(controller.resolveSurfaceState(), "rest");

    controller.toggleDial();
    assert.equal(controller.getState().dialOpen, true);

    controller.handleHoverIn();
    assert.equal(controller.resolveSurfaceState(), "hover");

    controller.handlePressIn();
    assert.equal(controller.resolveSurfaceState(), "press");

    controller.closeDial();
    assert.equal(controller.getState().dialOpen, false);

    controller.syncDisabled(true);
    assert.equal(controller.resolveSurfaceState(), "disabled");

    const pos = FabPositionStyleResolver.resolve({
      position: "bottom-center",
      offset: 20,
      zIndex: 500,
    });
    assert.equal(pos.left, "50%");
    assert.equal(pos.zIndex, 500);
  });
});
