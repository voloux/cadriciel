import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Modal,
  ModalController,
  ModalMaxWidthStyleResolver,
  ModalModel,
} from "../../../../dist/components/modal/index.js";

const hasHandle = (enabled: boolean): boolean => {
  const testId = enabled ? "resize-on" : "resize-off";
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated", interaction: { resizing: { enabled } } } },
      createElement(Modal, { open: true, title: "Resizable", resizable: true, testId }, "Body"),
    ),
  );
  try {
    return document.querySelector(`[data-testid="${testId}-resize-handle"]`) !== null;
  } finally {
    tree.unmount();
  }
};

await describe("Modal", async () => {
  await it("renders centered dialog with role, aria-modal, title, description, and nesting recession scale", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Modal,
          {
            open: true,
            title: "Project settings",
            description: "Update workspace metadata",
            nestingDepth: 2,
            size: "lg",
            testId: "settings-modal",
          },
          "Modal body content",
        ),
      ),
    );

    try {
      const dialog = document.querySelector('[data-testid="settings-modal"]');
      assert.ok(dialog instanceof HTMLElement);
      assert.equal(dialog.getAttribute("role"), "dialog");
      assert.equal(dialog.getAttribute("aria-modal"), "true");
      assert.ok(dialog.getAttribute("aria-labelledby") !== null);
      assert.ok(dialog.getAttribute("aria-describedby") !== null);
      assert.ok(dialog.textContent.includes("Project settings"));
      assert.ok(dialog.textContent.includes("Modal body content"));

      const motion = document.querySelector('[data-testid="settings-modal-motion"]');
      assert.ok(motion instanceof HTMLElement);
      const expectedScale = 0.96 ** 2;
      assert.ok(motion.style.transform.includes(`scale(${String(expectedScale)})`));
    } finally {
      tree.unmount();
    }
  });

  await it("dismisses on backdrop click and Escape, and respects closeOnBackdrop=false", () => {
    let openChanges: boolean[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Modal,
          {
            open: true,
            title: "Confirm",
            closeOnBackdrop: true,
            testId: "dismiss-modal",
            onOpenChange: (next) => {
              openChanges.push(next);
            },
          },
          "Body",
        ),
      ),
    );

    try {
      const dialog = document.querySelector('[data-testid="dismiss-modal"]');
      assert.ok(dialog instanceof HTMLElement);
      dialog.click();
      assert.equal(openChanges.length, 0);

      const backdrop = document.querySelector('[data-testid="dismiss-modal-backdrop"]');
      assert.ok(backdrop instanceof HTMLElement);
      act(() => {
        backdrop.click();
      });
      assert.deepEqual(openChanges, [false]);

      const scope = document.querySelector('[data-testid="dismiss-modal-focus-scope"]');
      assert.ok(scope instanceof HTMLElement);
      DomTestController.dispatchKey(scope, "Escape");
      assert.deepEqual(openChanges, [false, false]);
    } finally {
      tree.unmount();
    }

    openChanges = [];
    const lockedTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Modal,
          {
            open: true,
            title: "Locked",
            closeOnBackdrop: false,
            testId: "locked-modal",
            onOpenChange: (next) => {
              openChanges.push(next);
            },
          },
          "Locked body",
        ),
      ),
    );

    try {
      const backdrop = document.querySelector('[data-testid="locked-modal-backdrop"]');
      assert.ok(backdrop instanceof HTMLElement);
      backdrop.click();
      assert.equal(openChanges.length, 0);
    } finally {
      lockedTree.unmount();
    }
  });

  await it("returns null when closed and supports SSR", () => {
    const closedHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Modal, { open: false, title: "Hidden" }, "Hidden body"),
      ),
    );
    assert.equal(closedHtml.includes("Hidden body"), false);

    const openHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Modal, { open: true, title: "SSR Modal" }, "Visible body"),
      ),
    );
    assert.ok(openHtml.includes('role="dialog"'));
    assert.ok(openHtml.includes("SSR Modal"));
  });

  await it("renders the resize handle only while config.interaction.resizing is enabled", () => {
    assert.equal(hasHandle(true), true);
    assert.equal(hasHandle(false), false);
  });

  await it("manages disclosure state, backdrop/escape dismissal, and max width via ModalModel and ModalController", () => {
    const openChanges: boolean[] = [];
    const model = new ModalModel(true);
    const controller = new ModalController(model);

    controller.syncOptions({
      open: true,
      closeOnBackdrop: true,
      closeOnEscape: true,
      draggable: false,
      doubleTapWindowMs: 300,
      onOpenChange: (next) => {
        openChanges.push(next);
      },
    });

    assert.equal(controller.isModalOpen(), true);
    assert.equal(ModalController.computeRecessionScale(2), 0.96 ** 2);
    assert.equal(ModalController.computeRecessionTranslateY(2), -24);
    assert.equal(ModalMaxWidthStyleResolver.resolve("lg"), 720);
    assert.equal(ModalMaxWidthStyleResolver.resolve("full"), "calc(100vw - 32px)");

    controller.handlePanelPointerDown();
    controller.handleBackdropClick();
    assert.deepEqual(openChanges, []);

    controller.handleBackdropPointerDown();
    controller.handleBackdropClick();
    assert.deepEqual(openChanges, [false]);
    assert.equal(controller.isModalOpen(), false);
  });

  await it("applies config.defaults.tokens.modalRadius and explicit backdropBlur override", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            defaults: { sheet: { backdropBlur: true }, tokens: { modalRadius: "16px" } },
          },
        },
        createElement(
          Modal,
          {
            open: true,
            portalDisabled: true,
            backdropBlur: false,
            testId: "token-modal",
            title: "Title",
          },
          "Body",
        ),
      ),
    );

    try {
      const modal = tree.getByTestId("token-modal");
      const surface = modal.querySelector("[data-vx-surface]");
      assert.ok(surface instanceof HTMLElement);
      assert.equal(surface.getAttribute("data-vx-radius"), "16");
      const backdrop = tree.getByTestId("token-modal-backdrop");
      assert.equal(backdrop.style.backdropFilter, "");
    } finally {
      tree.unmount();
    }
  });

  await it("passes structured OpenChangeDetails and honors details.cancel() on Escape", () => {
    const reasons: string[] = [];
    let closedCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Modal,
          {
            defaultOpen: true,
            portalDisabled: true,
            testId: "cancel-modal",
            title: "Unsaved changes",
            onOpenChange: (nextOpen, details) => {
              if (details !== undefined) {
                reasons.push(details.reason);
                if (details.reason === "escape-key") {
                  details.cancel();
                  return;
                }
              }
              if (!nextOpen) {
                closedCount += 1;
              }
            },
          },
          "Body text",
        ),
      ),
    );

    try {
      const dialog = tree.getByTestId("cancel-modal");
      DomTestController.dispatchKey(dialog, "Escape");
      assert.ok(reasons.includes("escape-key"));
      assert.ok(tree.query('[data-testid="cancel-modal"]') !== null);
      assert.equal(closedCount, 0);
    } finally {
      tree.unmount();
    }
  });
});
