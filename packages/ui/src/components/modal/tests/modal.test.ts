import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Modal } from "../../../../dist/components/modal/index.js";

const hasHandle = (enabled: boolean): boolean => {
  const testId = enabled ? "resize-on" : "resize-off";
  const tree = renderWeb(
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
    const tree = renderWeb(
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
      assert.ok(motion.style.transform.includes(`scale(${expectedScale})`));
    } finally {
      tree.unmount();
    }
  });

  await it("dismisses on backdrop click and Escape, and respects closeOnBackdrop=false", () => {
    let openChanges: boolean[] = [];

    const tree = renderWeb(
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
      backdrop.click();
      assert.deepEqual(openChanges, [false]);

      const scope = document.querySelector('[data-testid="dismiss-modal-focus-scope"]');
      assert.ok(scope instanceof HTMLElement);
      dispatchKey(scope, "Escape");
      assert.deepEqual(openChanges, [false, false]);
    } finally {
      tree.unmount();
    }

    openChanges = [];
    const lockedTree = renderWeb(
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
    const closedHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Modal, { open: false, title: "Hidden" }, "Hidden body"),
      ),
    );
    assert.equal(closedHtml.includes("Hidden body"), false);

    const openHtml = renderSsr(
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
});
