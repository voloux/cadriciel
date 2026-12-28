import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  Toast,
  ToastController,
  ToastModel,
  ToastPositionStyleResolver,
} from "../../../../dist/components/toast/index.js";

import type { TestContext } from "node:test";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ToastEntry } from "../../../../dist/components/toast/index.js";

const noop = (): void => {};

function passTime(context: TestContext, durationMs: number): void {
  act(() => {
    // In small steps, since the clock of the mock is ahead of the timers inside of a step.
    for (let passedMs = 0; passedMs < durationMs; passedMs += 20) {
      context.mock.timers.tick(20);
    }
  });
}

function drawToast(safeArea: "auto" | "none", style?: PrimitiveStyle): string {
  return DomTestController.renderSsr(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated", layout: { safeArea } } },
      createElement(Toast, {
        items: [{ id: "t1", title: "Saved" }],
        portalDisabled: true,
        position: "bottom-center",
        style,
      }),
    ),
  );
}

function drawSingleToast(title?: string): ReturnType<typeof createElement> {
  return createElement(
    VolouxProvider,
    null,
    createElement(Toast, { defaultDurationMs: 1000, testId: "single", title }),
  );
}

await describe("Toast", async () => {
  await it("renders stacked items, respects maxVisible, and supports dismiss and undo actions", () => {
    const dismissed: string[] = [];
    const undone: string[] = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { toast: { position: "top-end" } } } },
        createElement(Toast, {
          testId: "toast-stack",
          maxVisible: 2,
          items: [
            {
              id: "t1",
              title: "Saved",
              description: "Draft stored",
              tone: "success",
              actionLabel: "Undo",
              onAction: () => {
                undone.push("t1");
              },
            },
            { id: "t2", title: "Syncing", tone: "info" },
            { id: "t3", title: "Queued", tone: "neutral" },
          ],
          onDismiss: (id) => {
            dismissed.push(id);
          },
        }),
      ),
    );

    try {
      const stack = document.querySelector('[data-testid="toast-stack"]');
      assert.ok(stack instanceof HTMLElement);
      assert.equal(stack.getAttribute("aria-live"), "polite");
      assert.ok(stack.textContent.includes("Saved"));
      assert.ok(stack.textContent.includes("Syncing"));
      assert.equal(stack.textContent.includes("Queued"), false);

      const actionBtn = document.querySelector('[data-testid="toast-stack-action-t1"]');
      assert.ok(actionBtn instanceof HTMLElement);
      act(() => {
        actionBtn.click();
      });
      assert.deepEqual(undone, ["t1"]);

      const dismissBtn = document.querySelector('[data-testid="toast-stack-dismiss-t1"]');
      assert.ok(dismissBtn instanceof HTMLElement);
      act(() => {
        dismissBtn.click();
      });
      assert.deepEqual(dismissed, ["t1"]);
      assert.equal(stack.textContent.includes("Saved"), false);
      assert.ok(stack.textContent.includes("Queued"));
    } finally {
      view.unmount();
    }
  });

  await it("switches to assertive live region for danger single toast and renders SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Toast, {
          title: "Connection lost",
          description: "Retrying shortly",
          tone: "danger",
        }),
      ),
    );
    assert.ok(html.includes('aria-live="assertive"'));
    assert.ok(html.includes('role="alert"'));
    assert.ok(html.includes("Connection lost"));
  });

  await it("renders countdown progress bar and preserves remaining time across hover pause/resume", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] });
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Toast, {
          testId: "timer-toast",
          portalDisabled: true,
          items: [{ id: "t1", title: "Uploading", durationMs: 1000, tone: "info" }],
        }),
      ),
    );

    try {
      const region = view.getByTestId("timer-toast");
      const progress = view.getByTestId("timer-toast-progress-t1");
      assert.equal(progress.style.width, "100%");

      passTime(context, 260);

      const widthBeforePause = Number.parseFloat(progress.style.width);
      assert.equal(widthBeforePause, 80);

      DomTestController.dispatchPointer(region, "pointerover");

      passTime(context, 260);

      const widthWhilePaused = Number.parseFloat(progress.style.width);
      assert.equal(widthWhilePaused, widthBeforePause);

      DomTestController.dispatchPointer(region, "pointerout");

      // Resuming must NOT reset progress back to 100%
      assert.equal(Number.parseFloat(progress.style.width), widthBeforePause);

      passTime(context, 260);

      // The 60ms since the last step before the pause count as well.
      assert.equal(Number.parseFloat(progress.style.width), 54);

      passTime(context, 800);
      assert.equal(view.query("[data-testid='timer-toast-progress-t1']"), null);
    } finally {
      view.unmount();
    }
  });

  await it("reads out each toast and gives it its full time, also when one follows another", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] });
    const view = DomTestController.renderWeb(drawSingleToast("Draft saved"));
    const readSpoken = (): string =>
      view.query('[data-vx-live-channel="polite"]')?.textContent ?? "";
    const readShown = (): string => view.query('[data-testid="single"]')?.textContent ?? "";
    try {
      assert.equal(readSpoken().trim(), "Draft saved");
      passTime(context, 1400);
      assert.equal(readShown(), "");

      view.rerender(drawSingleToast("Draft deleted"));
      const spoken = readSpoken();
      assert.equal(spoken.trim(), "Draft deleted");
      passTime(context, 1400);
      view.rerender(drawSingleToast());
      view.rerender(drawSingleToast("Draft deleted"));
      assert.notEqual(readSpoken(), spoken, "the same text is read out once more");

      passTime(context, 800);
      view.rerender(drawSingleToast("Draft restored"));
      passTime(context, 800);
      assert.ok(readShown().includes("Draft restored"));
      passTime(context, 600);
      assert.equal(readShown(), "");
    } finally {
      view.unmount();
    }
  });

  await it("keeps warnings polite, dismisses on Escape, and shows a re-added id again", () => {
    const warningHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Toast, { title: "Disk almost full", tone: "warning" }),
      ),
    );
    assert.ok(warningHtml.includes('aria-live="polite"'));
    assert.equal(warningHtml.includes('role="alert"'), false);

    const dismissed: string[] = [];
    const renderStack = (
      items: ReadonlyArray<{ readonly id: string; readonly title: string }>,
    ): ReturnType<typeof createElement> =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Toast, {
          testId: "requeue",
          portalDisabled: true,
          items,
          onDismiss: (id) => {
            dismissed.push(id);
          },
        }),
      );

    const view = DomTestController.renderWeb(renderStack([{ id: "net", title: "Offline" }]));

    try {
      DomTestController.dispatchKey(view.getByTestId("requeue-dismiss-net"), "Escape");
      assert.deepEqual(dismissed, ["net"]);
      assert.equal(view.container.querySelector('[data-testid="requeue-item-net"]'), null);

      view.rerender(renderStack([]));
      view.rerender(renderStack([{ id: "net", title: "Offline again" }]));
      assert.ok(view.getByTestId("requeue-item-net").textContent.includes("Offline again"));
    } finally {
      view.unmount();
    }
  });

  await it("manages queue ordering, pause state, and tone mapping via ToastModel, ToastController, and ToastPositionStyleResolver", () => {
    const model = new ToastModel({ maxVisible: 2, defaultDurationMs: 3000 });
    const controller = new ToastController(model);

    controller.enqueue({ id: "a", title: "First", tone: "info" });
    controller.enqueue({ id: "b", title: "Second", tone: "loading" });
    assert.equal(controller.getVisibleToasts().length, 2);
    assert.equal(ToastController.mapToneToSurfaceTone("loading"), "info");
    assert.equal(ToastController.resolveToastIcon("danger"), "exclamation-circle");

    controller.syncPaused(true);
    assert.equal(controller.getState().paused, true);
    assert.equal(typeof ToastPositionStyleResolver.resolve, "function");
  });

  await it("applies config.defaults.tokens.toastRadius to rendered toast cards", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { tokens: { toastRadius: "12px" } } } },
        createElement(Toast, {
          portalDisabled: true,
          testId: "token-toast",
          items: [{ id: "t1", title: "Saved", tone: "success" }],
        }),
      ),
    );

    try {
      const region = tree.getByTestId("token-toast");
      const surface = region.querySelector("[data-vx-surface]");
      assert.ok(surface instanceof HTMLElement);
      assert.equal(surface.getAttribute("data-vx-radius"), "12");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps its distance to the window, and stays in the page with a relative position", () => {
    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({ preset: "elevated" }),
    );
    const centered = ToastPositionStyleResolver.resolve({ tokens, position: "top-center" });
    assert.equal(centered.maxWidth, "min(420px, calc(100vw - 32px))");
    assert.equal(centered.width, "max-content");

    const floating = drawToast("auto");
    assert.ok(floating.includes("translateX(-50%)"));
    assert.ok(floating.includes("min-width:100%"));
    assert.ok(floating.includes("env(safe-area-inset-bottom"));
    assert.ok(!floating.includes("env(safe-area-inset-top"));
    assert.ok(!drawToast("none").includes("env(safe-area-inset"));

    const inline = drawToast("auto", { position: "relative" });
    assert.ok(!inline.includes("translateX(-50%)"));
    assert.ok(!inline.includes("min-width:100%"));
    assert.ok(!inline.includes("env(safe-area-inset"));
  });

  await it("moves its actions below a text that would get too narrow beside them", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Toast, {
          portalDisabled: true,
          testId: "toast",
          items: [
            { id: "done", title: "Saved", tone: "success", actionLabel: "Open", onUndo: noop },
            { id: "busy", title: "Saving", tone: "loading" },
          ],
        }),
      ),
    );
    try {
      const actions = tree.getByTestId("toast-action-done").parentElement;
      assert.ok(actions === tree.getByTestId("toast-undo-done").parentElement);
      const row = actions?.parentElement;
      const text = row?.querySelector<HTMLElement>(":scope > div");
      assert.equal(row?.style.flexWrap, "wrap");
      assert.equal(text?.style.flexBasis, "160px");
      assert.equal(text.textContent, "Saved");
      assert.ok(!row.contains(tree.getByTestId("toast-dismiss-done")));

      const [iconRoom, spinnerRoom] = ["done", "busy"].map(
        (id) =>
          tree.getByTestId(`toast-item-${id}`).querySelector<HTMLElement>('[aria-hidden="true"]')
            ?.style.width,
      );
      assert.equal(iconRoom, "18px");
      assert.equal(spinnerRoom, iconRoom, "titles stay in line when a loading toast ends");
    } finally {
      tree.unmount();
    }
  });

  await it("does not answer again while its last toast leaves", () => {
    const told: string[] = [];
    const page = (items: readonly ToastEntry[]): ReturnType<typeof createElement> =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Toast, {
          items,
          portalDisabled: true,
          testId: "leaving",
          onDismiss: () => {
            told.push("dismiss");
          },
        }),
      );
    const tree = DomTestController.renderWeb(page([]));
    // Test pages take no time for animations otherwise.
    Object.defineProperty(navigator, "userAgent", { configurable: true, value: "Chrome/134" });
    const press = (control: string): void => {
      const button = tree.getByTestId(`leaving-${control}-a`);
      act(() => {
        button.click();
      });
    };
    try {
      for (const [control, first] of [
        ["dismiss", ["dismiss"]],
        ["undo", ["undo", "dismiss"]],
      ] as const) {
        tree.rerender(
          page([
            {
              id: "a",
              title: "Archived",
              actionLabel: "Open",
              onAction: () => {
                told.push("action");
              },
              onUndo: () => {
                told.push("undo");
              },
            },
          ]),
        );
        press(control);
        assert.deepEqual(told.splice(0), first);
        press("dismiss");
        press("undo");
        press("action");
        DomTestController.dispatchKey(tree.getByTestId("leaving-dismiss-a"), "Escape");
        assert.deepEqual(told, [], `again after ${control}`);
        tree.rerender(page([]));
      }
    } finally {
      tree.unmount();
    }
  });

  await it("deduplicates toast items by id and invokes inline onUndo", () => {
    let undone = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Toast, {
          portalDisabled: true,
          items: [
            { id: "dup-1", title: "Old message" },
            {
              id: "dup-1",
              title: "Archived thread",
              onUndo: () => {
                undone += 1;
              },
            },
          ],
        }),
      ),
    );

    try {
      const html = tree.html();
      assert.equal(html.includes("Old message"), false);
      assert.equal(html.includes("Archived thread"), true);
      const undoBtn = tree.queryAll("button").find((b) => b.textContent.includes("Undo"));
      assert.ok(undoBtn !== undefined);
      act(() => {
        undoBtn.click();
      });
      assert.equal(undone, 1);
    } finally {
      tree.unmount();
    }
  });
});
