import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, createRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  GesturePhysicsController,
  InputModalityController,
  InteractionController,
  ShortcutRegistryController,
} from "../dist/core/index.js";
import { Button } from "../dist/index.js";
import { FocusScopePrimitive } from "../dist/primitives/index.web.js";
import { VolouxProvider } from "../dist/surface/index.web.js";

await describe("3.2 & 3.3 Pointer Kernel, Modality, Focus Scopes, Shortcuts, and Accessible Disabled", async () => {
  await it("cancels press state beyond drag-slop threshold and deduplicates synthetic mouse events within 500ms", () => {
    const ctrl = new InteractionController({ dragSlopPx: 6 });
    ctrl.send({ type: "POINTER_DOWN", x: 100, y: 100, pointerType: "coarse" });
    assert.equal(ctrl.getState().pressed, true);
    ctrl.send({ type: "POINTER_MOVE", x: 103, y: 102 });
    assert.equal(ctrl.getState().pressed, true);
    ctrl.send({ type: "POINTER_MOVE", x: 112, y: 100 });
    assert.equal(ctrl.getState().pressed, false);

    InputModalityController.resetForTests("pointer");
    InputModalityController.recordTouchEnd(1000);
    assert.equal(InputModalityController.isSyntheticMouseEvent(500, 1300), true);
    assert.equal(InputModalityController.isSyntheticMouseEvent(500, 1600), false);
    InputModalityController.resetTouchTimestampForTests();
  });

  await it("tracks global input modality and enables focus-visible for keyboard and text inputs", () => {
    InputModalityController.resetForTests("keyboard");
    assert.equal(InputModalityController.getModality(), "keyboard");
    assert.equal(InputModalityController.shouldShowFocusVisible(), true);

    InputModalityController.setModality("pointer");
    assert.equal(InputModalityController.getModality(), "pointer");
    assert.equal(InputModalityController.shouldShowFocusVisible(), false);
    assert.equal(
      InputModalityController.shouldShowFocusVisible({ tagName: "INPUT", type: "text" }),
      true,
    );

    InputModalityController.setModality("virtual");
    assert.equal(InputModalityController.getModality(), "virtual");
    InputModalityController.resetForTests("keyboard");
  });

  await it("evaluates safe hover corridor triangles for submenu travel", () => {
    const submenuRect = { x: 200, y: 100, width: 160, height: 120 };
    // Cursor heading diagonally into the submenu stays inside corridor.
    const inside = GesturePhysicsController.isPointInSafeHoverCorridor(
      { x: 160, y: 140 },
      { x: 100, y: 120 },
      submenuRect,
    );
    assert.equal(inside, true);

    // Cursor reversing direction away from submenu exits corridor immediately.
    const toward = GesturePhysicsController.isPointerMovingTowardRect(
      { x: 100, y: 120 },
      { x: 50, y: 120 },
      submenuRect,
    );
    assert.equal(toward, false);
  });

  await it("traps focus, marks siblings inert, and restores focus to fallback ref when trigger unmounts", () => {
    const fallbackRef = createRef<HTMLButtonElement>();

    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement("button", { ref: fallbackRef, "data-testid": "fallback-btn" }, "Fallback"),
        createElement(
          FocusScopePrimitive,
          { trapped: true, restoreFocus: true, finalFocusRef: fallbackRef },
          createElement("button", { "data-testid": "modal-first" }, "First"),
          createElement("button", { "data-testid": "modal-last" }, "Last"),
        ),
      ),
    );

    const bgSibling = tree.container.ownerDocument.createElement("div");
    bgSibling.setAttribute("data-testid", "bg-sibling");
    tree.container.ownerDocument.body.append(bgSibling);

    try {
      // Rerender with FocusScope active while bgSibling is a top-level body sibling.
      tree.rerender(
        createElement(
          "div",
          null,
          createElement("button", { ref: fallbackRef, "data-testid": "fallback-btn" }, "Fallback"),
          createElement(
            FocusScopePrimitive,
            { key: "trapped-scope", trapped: true, restoreFocus: true, finalFocusRef: fallbackRef },
            createElement("button", { "data-testid": "modal-first" }, "First"),
            createElement("button", { "data-testid": "modal-last" }, "Last"),
          ),
        ),
      );
      const first = tree.getByTestId("modal-first");
      const last = tree.getByTestId("modal-last");

      assert.equal(
        bgSibling.getAttribute("aria-hidden") === "true" || bgSibling.hasAttribute("inert"),
        true,
      );

      // Tab from last wraps to first.
      act(() => {
        last.focus();
      });
      DomTestController.dispatchKey(last, "Tab");
      assert.equal(tree.container.ownerDocument.activeElement, first);

      // Unmount FocusScope -> restores focus to fallbackRef when no trigger had focus.
      tree.rerender(
        createElement(
          "div",
          null,
          createElement("button", { ref: fallbackRef, "data-testid": "fallback-btn" }, "Fallback"),
        ),
      );

      assert.equal(tree.container.ownerDocument.activeElement, tree.getByTestId("fallback-btn"));
    } finally {
      bgSibling.remove();
      tree.unmount();
    }
  });

  await it("normalizes Mod shortcuts, supports sequential key chords, blocks editable targets, and honors priority", () => {
    ShortcutRegistryController.clearForTests();
    const events: string[] = [];

    const idMod = ShortcutRegistryController.register({
      combo: "Mod+K",
      handler: () => {
        events.push("mod-k");
      },
    });
    const idChord = ShortcutRegistryController.register({
      combo: "g i",
      handler: () => {
        events.push("go-inbox");
      },
    });
    const idLow = ShortcutRegistryController.register({
      combo: "Escape",
      scopeDepth: 1,
      handler: () => {
        events.push("esc-low");
      },
    });
    const idHigh = ShortcutRegistryController.register({
      combo: "Escape",
      scopeDepth: 10,
      handler: () => {
        events.push("esc-high");
      },
    });

    try {
      // Apple platform uses metaKey for Mod.
      assert.equal(
        ShortcutRegistryController.dispatchKeyEvent({ key: "k", metaKey: true }, true, 100),
        true,
      );
      assert.deepEqual(events, ["mod-k"]);

      // Non-Apple platform uses ctrlKey for Mod.
      assert.equal(
        ShortcutRegistryController.dispatchKeyEvent({ key: "k", ctrlKey: true }, false, 200),
        true,
      );
      assert.deepEqual(events, ["mod-k", "mod-k"]);

      // Sequential chord "g" then "i".
      ShortcutRegistryController.dispatchKeyEvent({ key: "g" }, true, 300);
      ShortcutRegistryController.dispatchKeyEvent({ key: "i" }, true, 400);
      assert.equal(events.at(-1), "go-inbox");

      // Single-key chord suppressed inside editable input.
      const prevLen = events.length;
      ShortcutRegistryController.dispatchKeyEvent(
        { key: "g", target: { tagName: "INPUT" } },
        true,
        500,
      );
      ShortcutRegistryController.dispatchKeyEvent(
        { key: "i", target: { tagName: "INPUT" } },
        true,
        550,
      );
      assert.equal(events.length, prevLen);

      // Higher priority layer wins Escape.
      ShortcutRegistryController.dispatchKeyEvent({ key: "Escape" }, true, 600);
      assert.equal(events.at(-1), "esc-high");
    } finally {
      ShortcutRegistryController.unregister(idMod);
      ShortcutRegistryController.unregister(idChord);
      ShortcutRegistryController.unregister(idLow);
      ShortcutRegistryController.unregister(idHigh);
      ShortcutRegistryController.clearForTests();
    }
  });

  await it("keeps accessibleDisabled buttons focusable via Tab while blocking activation", () => {
    let pressed = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Button,
          {
            testId: "acc-disabled-btn",
            accessibleDisabled: true,
            onPress: () => {
              pressed += 1;
            },
          },
          "Restricted Action",
        ),
      ),
    );

    try {
      const btn = tree.getByTestId("acc-disabled-btn");
      assert.equal(btn.getAttribute("aria-disabled"), "true");
      assert.equal(btn.getAttribute("disabled"), null);
      act(() => {
        btn.focus();
      });
      assert.equal(tree.container.ownerDocument.activeElement, btn);
      act(() => {
        btn.click();
      });
      DomTestController.dispatchKey(btn, "Enter");
      assert.equal(pressed, 0);
    } finally {
      tree.unmount();
    }
  });
});
