import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Accordion,
  AccordionController,
  AccordionModel,
} from "../../../../dist/components/accordion/index.js";

const ITEMS = [
  { id: "billing", title: "Billing", content: createElement("p", null, "Billing details") },
  { id: "security", title: "Security", content: createElement("p", null, "Security details") },
  { id: "team", title: "Team", content: createElement("p", null, "Team details") },
];

await describe("Accordion", async () => {
  await it("supports single-mode disclosure and ArrowDown/ArrowUp header navigation", () => {
    const history: Array<readonly string[]> = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Accordion, {
          items: ITEMS,
          defaultOpenIds: ["billing"],
          ariaLabel: "Frequently asked questions",
          testId: "faq",
          onOpenChange: (ids) => {
            history.push(ids);
          },
        }),
      ),
    );

    try {
      const billingTrigger = tree.getByTestId("faq-trigger-billing");
      const securityTrigger = tree.getByTestId("faq-trigger-security");

      assert.equal(billingTrigger.getAttribute("aria-expanded"), "true");
      assert.equal(securityTrigger.getAttribute("aria-expanded"), "false");
      assert.ok(tree.getByTestId("faq-panel-billing").textContent.includes("Billing details"));

      // ArrowDown moves focus to security trigger
      act(() => {
        billingTrigger.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
        );
      });
      assert.equal(document.activeElement, securityTrigger);
      // Keyboard focus draws the ring; the label sits on an element that exposes it.
      assert.notEqual(securityTrigger.style.boxShadow, "");
      assert.ok(
        tree.container.querySelector('[role="group"][aria-label="Frequently asked questions"]') !==
          null,
      );

      // Pointer focus does not draw the ring under the default "keyboard-only" visibility.
      act(() => {
        billingTrigger.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
        billingTrigger.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
        billingTrigger.focus();
      });
      assert.equal(document.activeElement, billingTrigger);
      assert.equal(billingTrigger.style.boxShadow, "");

      // Clicking security opens security and closes billing (single mode)
      act(() => {
        securityTrigger.click();
      });
      assert.equal(securityTrigger.getAttribute("aria-expanded"), "true");
      assert.equal(billingTrigger.getAttribute("aria-expanded"), "false");
      assert.deepEqual(history, [["security"]]);
    } finally {
      tree.unmount();
    }
  });

  await it("supports multiple open panels in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Accordion, {
          items: ITEMS,
          multiple: true,
          defaultOpenIds: ["billing", "team"],
          testId: "multi-faq",
        }),
      ),
    );

    assert.ok(html.includes("Billing details"));
    assert.ok(html.includes("Team details"));
    assert.ok(!html.includes("Security details"));
  });

  await it("applies CSS grid-template-rows layout transition on open panels", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Accordion, { items: ITEMS, defaultOpenIds: ["billing"], testId: "grid-faq" }),
      ),
    );

    try {
      const panel = tree.getByTestId("grid-faq-panel-billing");
      assert.equal(panel.style.display, "grid");
      assert.equal(panel.style.gridTemplateRows, "1fr");
      assert.ok(panel.style.transition.includes("grid-template-rows"));
    } finally {
      tree.unmount();
    }
  });

  await it("manages disclosure and roving focus via AccordionModel and AccordionController", () => {
    const model = new AccordionModel({
      items: [{ id: "a" }, { id: "b", disabled: true }, { id: "c" }],
      defaultOpenIds: ["a"],
    });
    const controller = new AccordionController(model);
    const changes: Array<readonly string[]> = [];

    assert.deepEqual(controller.getState().openIds, ["a"]);
    assert.equal(controller.getDisclosureController().isOpen("a"), true);

    assert.equal(
      controller.toggleItem("b", (ids) => changes.push(ids)),
      null,
    );
    controller.toggleItem("c", (ids) => changes.push(ids));
    assert.deepEqual(controller.getState().openIds, ["c"]);
    assert.deepEqual(changes, [["c"]]);

    let prevented = false;
    const nextIdx = controller.handleHeaderKeyDown(
      0,
      {
        key: "ArrowDown",
        preventDefault: () => {
          prevented = true;
        },
        stopPropagation: () => undefined,
      },
      [],
    );
    assert.equal(prevented, true);
    assert.equal(nextIdx, 2);
  });
});
