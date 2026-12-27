import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  AlertDialog,
  AlertDialogController,
  AlertDialogModel,
  AlertDialogToneIconStyleResolver,
} from "../../../../dist/components/alert-dialog/index.js";

import type { ReactElement } from "react";

const readConfirmRadius = (shape: "rounded" | "sharp"): number => {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated", defaults: { button: { shape } } } },
      createElement(AlertDialog, { open: true, title: "Discard draft?", testId: `shape-${shape}` }),
    ),
  );
  try {
    const confirmBtn = document.querySelector(`[data-testid="shape-${shape}-confirm"]`);
    assert.ok(confirmBtn instanceof HTMLElement);
    return Number.parseFloat(confirmBtn.style.borderRadius);
  } finally {
    tree.unmount();
  }
};

/** Types into a field. React does not hear `input` events of the test DOM. */
function typeInto(input: HTMLInputElement, value: string): void {
  const propsKey = Object.keys(input).find((key) => key.startsWith("__reactProps$"));
  assert.ok(propsKey !== undefined);
  const reactProps: unknown = Reflect.get(input, propsKey);
  assert.ok(typeof reactProps === "object" && reactProps !== null && "onChange" in reactProps);
  const { onChange } = reactProps;
  assert.ok(typeof onChange === "function");
  const target = { value };
  act(() => {
    Reflect.apply(onChange, undefined, [{ target, currentTarget: target }]);
  });
}

const phraseDialog = (open: boolean): ReactElement =>
  createElement(
    VolouxProvider,
    null,
    createElement(AlertDialog, { open, title: "Delete?", confirmPhrase: "DELETE", testId: "ask" }),
  );

/** Finds the field for the phrase, and whether the dialog can be confirmed. */
function readPhraseDialog(): { readonly input: HTMLInputElement; readonly isBlocked: boolean } {
  const input = document.querySelector('[role="alertdialog"] input');
  const confirm = document.querySelector('[data-testid="ask-confirm"]');
  assert.ok(input instanceof HTMLInputElement && confirm !== null);
  const isBlocked =
    confirm.getAttribute("aria-disabled") === "true" || confirm.hasAttribute("disabled");
  return { input, isBlocked };
}

await describe("AlertDialog", async () => {
  await it("renders alertdialog role, bans backdrop-tap dismiss, and fires confirm/cancel actions", () => {
    let confirmCount = 0;
    let cancelCount = 0;
    const openChanges: boolean[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(AlertDialog, {
          open: true,
          title: "Delete workspace?",
          description: "This action cannot be undone.",
          confirmLabel: "Delete",
          cancelLabel: "Keep",
          tone: "danger",
          testId: "delete-alert",
          onConfirm: () => {
            confirmCount += 1;
          },
          onCancel: () => {
            cancelCount += 1;
          },
          onOpenChange: (next) => {
            openChanges.push(next);
          },
        }),
      ),
    );

    try {
      const dialog = document.querySelector('[data-testid="delete-alert"]');
      assert.ok(dialog instanceof HTMLElement);
      assert.equal(dialog.getAttribute("role"), "alertdialog");
      assert.equal(dialog.getAttribute("aria-modal"), "true");
      assert.ok(dialog.textContent.includes("Delete workspace?"));

      const backdrop = document.querySelector('[data-testid="delete-alert-backdrop"]');
      assert.ok(backdrop instanceof HTMLElement);
      backdrop.click();
      assert.equal(openChanges.length, 0);
      assert.equal(cancelCount, 0);

      const confirmBtn = document.querySelector('[data-testid="delete-alert-confirm"]');
      assert.ok(confirmBtn instanceof HTMLElement);
      confirmBtn.click();
      assert.equal(confirmCount, 1);
      assert.deepEqual(openChanges, [false]);

      const cancelBtn = document.querySelector('[data-testid="delete-alert-cancel"]');
      assert.ok(cancelBtn instanceof HTMLElement);
      cancelBtn.click();
      assert.equal(cancelCount, 1);

      const scope = document.querySelector('[data-testid="delete-alert-focus-scope"]');
      assert.ok(scope instanceof HTMLElement);
      DomTestController.dispatchKey(scope, "Escape");
      assert.equal(cancelCount, 2);
    } finally {
      tree.unmount();
    }
  });

  await it("supports warning and brand tones and renders cleanly in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(AlertDialog, {
          open: true,
          title: "Publish release?",
          tone: "warning",
          confirmLabel: "Publish",
        }),
      ),
    );
    assert.ok(html.includes('role="alertdialog"'));
    assert.ok(html.includes("Publish release?"));
    assert.ok(html.includes("Publish"));
  });

  await it("shapes its actions from config.defaults.button like Button does", () => {
    assert.ok(readConfirmRadius("rounded") > 0);
    assert.equal(readConfirmRadius("sharp"), 0);
  });

  await it("resolves tone icons and confirms/cancels via AlertDialogModel and AlertDialogController", () => {
    const events: string[] = [];
    const model = new AlertDialogModel(true);
    const controller = new AlertDialogController(model);
    controller.syncOptions({
      open: true,
      onConfirm: () => {
        events.push("confirm");
      },
      onCancel: () => {
        events.push("cancel");
      },
      onOpenChange: (next) => {
        events.push(`open:${String(next)}`);
      },
    });

    assert.equal(AlertDialogToneIconStyleResolver.resolve("danger"), "exclamation-circle");
    assert.equal(AlertDialogToneIconStyleResolver.resolve("warning"), "exclamation-triangle");
    assert.equal(AlertDialogToneIconStyleResolver.resolve("success"), "check-circle");
    assert.equal(AlertDialogToneIconStyleResolver.resolve("brand"), "info-circle");
    assert.equal(controller.isDialogOpen(), true);

    controller.requestConfirm();
    assert.deepEqual(events, ["confirm", "open:false"]);
    assert.equal(controller.isDialogOpen(), false);
  });

  await it("asks for the phrase each time it opens, also after the app has closed it", () => {
    const tree = DomTestController.renderWeb(phraseDialog(true));
    try {
      typeInto(readPhraseDialog().input, "DELETE");
      assert.equal(readPhraseDialog().isBlocked, false);
      tree.rerender(phraseDialog(false));
      tree.rerender(phraseDialog(true));
      assert.equal(readPhraseDialog().input.value, "");
      assert.equal(readPhraseDialog().isBlocked, true);
    } finally {
      tree.unmount();
    }
  });

  await it("confirms once if the app leaves the dialog open after a double click", () => {
    let confirmed = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(AlertDialog, {
          open: true,
          title: "Delete?",
          confirmPhrase: "DELETE",
          testId: "ask",
          onConfirm: () => {
            confirmed += 1;
          },
        }),
      ),
    );
    try {
      typeInto(readPhraseDialog().input, "DELETE");
      const confirm = document.querySelector<HTMLElement>('[data-testid="ask-confirm"]');
      for (let presses = 0; presses < 2; presses += 1) {
        act(() => {
          confirm?.click();
        });
      }
      assert.equal(confirmed, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("disables destructive confirmation until confirmPhrase is satisfied", () => {
    let confirmed = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(AlertDialog, {
          open: true,
          portalDisabled: true,
          testId: "danger-dlg",
          title: "Delete cluster",
          description: "Permanently destroys snapshots.",
          tone: "danger",
          confirmPhrase: "DELETE",
          onConfirm: () => {
            confirmed += 1;
          },
        }),
      ),
    );

    try {
      const confirmBtn = tree.getByTestId("danger-dlg-confirm");
      assert.equal(
        confirmBtn.getAttribute("disabled") !== null ||
          confirmBtn.getAttribute("aria-disabled") === "true",
        true,
      );
      act(() => {
        confirmBtn.click();
      });
      assert.equal(confirmed, 0);
    } finally {
      tree.unmount();
    }
  });
});
