import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Button } from "../../../../dist/components/button/index.js";
import { Modal } from "../../../../dist/components/modal/index.js";
import {
  Popover,
  PopoverArrowStyleResolver,
  PopoverController,
  PopoverModel,
  PopoverOriginStyleResolver,
} from "../../../../dist/components/popover/index.js";

import type { ReactElement } from "react";

function find(selector: string): HTMLElement {
  const node = document.querySelector<HTMLElement>(selector);
  assert.ok(node !== null, selector);
  return node;
}

await describe("Popover", async () => {
  await it("toggles floating panel with arrow, closes on Escape and outside press", () => {
    const openChanges: boolean[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          "div",
          null,
          createElement("button", { type: "button", "data-testid": "outside-btn" }, "Outside"),
          createElement(
            Popover,
            {
              trigger: "Open menu",
              placement: "bottom-start",
              showArrow: true,
              testId: "info-popover",
              onOpenChange: (next) => {
                openChanges.push(next);
              },
            },
            "Popover details",
          ),
        ),
      ),
    );

    try {
      const trigger = tree.getByTestId("info-popover-trigger");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.equal(document.body.querySelector('[data-testid="info-popover-content"]'), null);

      act(() => {
        trigger.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      const content = document.body.querySelector<HTMLElement>(
        '[data-testid="info-popover-content"]',
      );
      assert.ok(content !== null);
      assert.equal(content.getAttribute("role"), "dialog");
      assert.ok(content.textContent.includes("Popover details"));
      assert.ok(document.body.querySelector('[data-testid="info-popover-arrow"]') !== null);

      const outsideBtn = tree.getByTestId("outside-btn");
      DomTestController.dispatchPointer(outsideBtn, "pointerdown");
      assert.equal(document.body.querySelector('[data-testid="info-popover-content"]'), null);

      act(() => {
        trigger.click();
      });
      assert.ok(document.body.querySelector('[data-testid="info-popover-content"]') !== null);
      DomTestController.dispatchKey(trigger, "Escape");
      assert.equal(document.body.querySelector('[data-testid="info-popover-content"]'), null);
      assert.deepEqual(openChanges, [true, false, true, false]);
    } finally {
      tree.unmount();
    }
  });

  await it("supports defaultOpen and SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Popover,
          { defaultOpen: true, trigger: "Info", showArrow: true },
          "SSR popover body",
        ),
      ),
    );
    assert.ok(html.includes('role="dialog"'));
    assert.ok(html.includes("SSR popover body"));
  });

  await it("moves focus into the dialog on open and reports a single close with focus restored on Escape", () => {
    const openChanges: boolean[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Popover,
          {
            trigger: "Details",
            testId: "focus-popover",
            onOpenChange: (next) => {
              openChanges.push(next);
            },
          },
          "Focusable popover body",
        ),
      ),
    );

    try {
      const trigger = tree.getByTestId("focus-popover-trigger");
      act(() => {
        trigger.focus();
        trigger.click();
      });
      const content = document.body.querySelector<HTMLElement>(
        '[data-testid="focus-popover-content"]',
      );
      assert.ok(content !== null);
      assert.equal(document.activeElement, content);

      DomTestController.dispatchKey(content, "Escape");
      assert.deepEqual(openChanges, [true, false]);
      assert.equal(document.body.querySelector('[data-testid="focus-popover-content"]'), null);
      assert.equal(document.activeElement, trigger);
    } finally {
      tree.unmount();
    }
  });

  await it("hands focus back to the trigger when Tab leaves the panel in either direction", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Popover,
          { trigger: "Details", testId: "tab-popover" },
          createElement("button", { type: "button" }, "First"),
          createElement("button", { type: "button" }, "Last"),
        ),
      ),
    );

    try {
      const trigger = tree.getByTestId("tab-popover-trigger");
      // Safari does not focus a button that is clicked, so nothing has focus here.
      act(() => {
        trigger.click();
      });
      const [first, last] = document.querySelectorAll<HTMLElement>('[role="dialog"] button');
      assert.ok(first !== undefined && last !== undefined);

      act(() => {
        first.focus();
      });
      DomTestController.dispatchKey(first, "Tab");
      assert.equal(document.activeElement, first);
      DomTestController.dispatchKey(first, "Tab", { shiftKey: true });
      assert.equal(document.activeElement, trigger);

      act(() => {
        last.focus();
      });
      DomTestController.dispatchKey(last, "Tab");
      assert.equal(document.activeElement, trigger);
    } finally {
      tree.unmount();
    }
  });

  await it("hands focus back to the trigger when something in the panel closes it", () => {
    for (const reducedMotion of ["system", "instant"] as const) {
      const config = { preset: "elevated", motion: { reducedMotion } } as const;
      const renderPopover = (open: boolean): ReactElement =>
        createElement(
          VolouxProvider,
          { config },
          createElement(
            Popover,
            { trigger: "Filter", open, testId: "filter" },
            createElement("button", { id: "apply", type: "button" }, "Apply"),
          ),
          createElement("button", { id: "other", type: "button" }, "Other"),
        );
      const tree = DomTestController.renderWeb(renderPopover(true));
      try {
        act(() => {
          find("#apply").focus();
        });
        tree.rerender(renderPopover(false));
        assert.ok(document.activeElement === find('[data-testid="filter-trigger"]'), reducedMotion);

        // It stays where the user has moved it.
        tree.rerender(renderPopover(true));
        act(() => {
          find("#other").focus();
        });
        tree.rerender(renderPopover(false));
        assert.ok(document.activeElement === find("#other"), reducedMotion);
      } finally {
        tree.unmount();
      }
    }
  });

  await it("closes on Escape wherever the focus is, and only what lies on top", () => {
    const closed: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Modal,
          {
            defaultOpen: true,
            title: "Report",
            onOpenChange: () => {
              closed.push("dialog");
            },
          },
          createElement("button", { id: "print", type: "button" }, "Print"),
          createElement(Popover, {
            defaultOpen: true,
            trigger: "Filter",
            onOpenChange: (open, details) => {
              closed.push(`popover ${String(open)} ${String(details?.reason)}`);
            },
          }),
          createElement(Popover, { closeOnEscape: false, defaultOpen: true, trigger: "Sort" }),
        ),
      ),
    );
    try {
      const print = find("#print");
      act(() => {
        print.focus();
      });
      DomTestController.dispatchKey(print, "Escape");
      assert.deepEqual(closed, ["popover false escape-key"]);
      DomTestController.dispatchKey(print, "Escape");
      assert.deepEqual(closed.slice(1), ["dialog"]);
    } finally {
      tree.unmount();
    }
  });

  await it("asks an app once whether Escape may close it", () => {
    let asked = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Popover,
          {
            defaultOpen: true,
            trigger: "Filter",
            onOpenChange: (_open, details) => {
              asked += 1;
              details?.cancel();
            },
          },
          createElement("input", { id: "draft" }),
        ),
      ),
    );
    try {
      const draft = find("#draft");
      act(() => {
        draft.focus();
      });
      DomTestController.dispatchKey(draft, "Escape");
      assert.equal(asked, 1);
      assert.ok(document.querySelector("#draft") !== null, "it stays open");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps Tab among its own fields when it is open above a dialog", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Modal,
          { open: true, title: "Report" },
          createElement(
            Popover,
            { trigger: "Filter", testId: "filter" },
            createElement("input", { id: "from" }),
            createElement("input", { id: "to" }),
          ),
          createElement("button", { type: "button" }, "Print"),
        ),
      ),
    );
    try {
      const trigger = find('[data-testid="filter-trigger"]');
      act(() => {
        trigger.click();
      });
      const from = find("#from");
      act(() => {
        from.focus();
      });
      DomTestController.dispatchKey(from, "Tab");
      assert.ok(document.activeElement === from, "the browser moves the focus on from here");
      assert.equal(trigger.getAttribute("aria-expanded"), "true");

      const to = find("#to");
      act(() => {
        to.focus();
      });
      DomTestController.dispatchKey(to, "Tab");
      assert.ok(document.activeElement === trigger, "the browser goes on to the next control");
    } finally {
      tree.unmount();
    }
  });

  await it("manages disclosure, origin, and arrow placement via PopoverModel, PopoverController, and style resolvers", () => {
    const openChanges: boolean[] = [];
    const model = new PopoverModel(false);
    const controller = new PopoverController(model);
    controller.syncOptions({
      closeOnEscape: true,
      onOpenChange: (next) => {
        openChanges.push(next);
      },
    });

    controller.togglePopover();
    assert.equal(controller.isPopoverOpen(), true);
    controller.closePopover();
    assert.equal(controller.isPopoverOpen(), false);
    assert.deepEqual(openChanges, [true, false]);

    assert.equal(
      PopoverOriginStyleResolver.resolve({ placement: "bottom-start", isRtl: false }),
      "top left",
    );
    const arrow = PopoverArrowStyleResolver.resolve({
      placement: "bottom",
      arrowX: 60,
      arrowY: null,
      floatingWidth: 200,
      floatingHeight: 120,
      panelRadius: 12,
      borderWidth: 1,
    });
    assert.equal(arrow.top, -4);
    assert.equal(arrow.left, 56);
    assert.equal(
      arrow.clipPath,
      "polygon(0px 0px, 8px 0px, 8px 1.4px, 1.4px 8px, 0px 8px)",
      "only what sticks out of the panel, and what covers its border",
    );

    const largeArrow = PopoverArrowStyleResolver.resolve({
      placement: "left-start",
      arrowX: null,
      arrowY: 5,
      floatingWidth: 200,
      floatingHeight: 120,
      panelRadius: 12,
      borderWidth: 3,
      size: 10,
    });
    assert.equal(largeArrow.right, -7);
    assert.equal(largeArrow.top, 13, "clear of the rounded corner");
    assert.ok(largeArrow.clipPath.startsWith("polygon(10px 0px, 0px 0px, 0px 4.2px"));
  });

  await it("applies config.defaults.tokens.popoverRadius to the floating panel", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { tokens: { popoverRadius: "12px" } } } },
        createElement(
          Popover,
          {
            defaultOpen: true,
            portalDisabled: true,
            testId: "token-pop",
            trigger: createElement("button", { type: "button" }, "Open"),
          },
          "Details",
        ),
      ),
    );

    try {
      const content = tree.getByTestId("token-pop-content");
      const surface = content.querySelector("[data-vx-surface]");
      assert.ok(surface instanceof HTMLElement);
      assert.equal(surface.getAttribute("data-vx-radius"), "12");
    } finally {
      tree.unmount();
    }
  });

  await it("toggles cleanly and wires ARIA attributes when given a Voloux Button trigger", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Popover,
          {
            portalDisabled: true,
            testId: "btn-pop",
            trigger: createElement(Button, { tone: "brand" }, "Open Popover"),
          },
          "Button-triggered body",
        ),
      ),
    );

    try {
      const trigger = tree.getByTestId("btn-pop-trigger");
      assert.equal(trigger.getAttribute("aria-haspopup"), "dialog");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");

      act(() => {
        trigger.click();
      });

      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      const content = tree.getByTestId("btn-pop-content");
      assert.equal(trigger.getAttribute("aria-controls"), content.getAttribute("id"));
      assert.ok(content.textContent.includes("Button-triggered body"));
    } finally {
      tree.unmount();
    }
  });
});
