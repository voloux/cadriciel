import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Alert, AlertController, AlertModel } from "../../../../dist/components/alert/index.js";

await describe("Alert", async () => {
  await it("renders contextual alert with collapsible details body", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Alert, {
          testId: "billing-alert",
          title: "Payment declined",
          description: "Update your card to keep services running.",
          details: "Issuer code 51: insufficient funds.",
          tone: "danger",
        }),
      ),
    );

    try {
      const alert = view.getByTestId("billing-alert");
      assert.equal(alert.getAttribute("role"), "alert");
      assert.ok(alert.textContent.includes("Payment declined"));
      assert.equal(view.container.querySelector('[data-testid="billing-alert-details"]'), null);

      const toggle = view.getByTestId("billing-alert-details-toggle");
      assert.equal(toggle.getAttribute("aria-expanded"), "false");
      act(() => {
        toggle.click();
      });
      assert.equal(toggle.getAttribute("aria-expanded"), "true");
      assert.ok(view.getByTestId("billing-alert-details").textContent.includes("Issuer code 51"));
    } finally {
      view.unmount();
    }
  });

  await it("uses status role for info tone in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Alert, { title: "FYI", description: "Synced", tone: "info" }),
      ),
    );
    assert.ok(html.includes('role="status"'));
    assert.ok(html.includes("FYI"));
  });

  await it("announces warnings politely and lets role override the tone default", () => {
    const warningHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Alert, { title: "Trial ends soon", tone: "warning" }),
      ),
    );
    assert.ok(warningHtml.includes('role="status"'));
    assert.equal(warningHtml.includes('role="alert"'), false);

    const forcedHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Alert, { title: "Quota exceeded", tone: "warning", role: "alert" }),
      ),
    );
    assert.ok(forcedHtml.includes('role="alert"'));
  });

  await it("tells the app once that it is dismissed, also when Enter is pressed twice", () => {
    let dismissed = 0;
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Alert, {
          title: "News",
          dismissible: true,
          testId: "news",
          onDismiss: () => {
            dismissed += 1;
          },
        }),
      ),
    );
    try {
      const button = view.getByTestId("news-dismiss");
      // It folds away for a moment, in which its button still has the focus.
      act(() => {
        button.click();
        button.click();
      });
      assert.equal(dismissed, 1);
    } finally {
      view.unmount();
    }
  });

  await it("manages details disclosure, dismissal, and tone icons via AlertModel and AlertController", () => {
    const model = new AlertModel(false);
    const controller = new AlertController(model);

    assert.equal(AlertController.resolveAlertIcon("danger"), "exclamation-circle");
    assert.equal(AlertController.resolveAlertIcon("success"), "check-circle");
    assert.equal(AlertController.resolveRole("danger"), "alert");
    assert.equal(AlertController.resolveRole("warning"), "status");
    assert.equal(AlertController.resolveRole("warning", "alert"), "alert");

    assert.equal(controller.getState().detailsOpen, false);
    controller.toggleDetails();
    assert.equal(controller.getState().detailsOpen, true);
    controller.dismiss();
    assert.equal(controller.getState().dismissed, true);
  });

  await it("lets its action move below the text", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", typography: { baseSize: 16 } } },
        createElement(Alert, {
          title: "Saved",
          dismissible: true,
          testId: "alert",
          action: createElement("button", { "data-testid": "undo" }, "Undo"),
        }),
      ),
    );
    try {
      const line = view.getByTestId("undo").parentElement?.parentElement;
      assert.ok(line !== null && line !== undefined);
      assert.equal(line.style.flexWrap, "wrap");
      assert.ok(line.textContent.includes("Saved"));
      // 8px between the text and the button, whose slot is 7px less high on each side.
      assert.equal(line.style.rowGap, "15px");
      assert.ok(!line.contains(view.getByTestId("alert-dismiss")), "stays in its corner");
    } finally {
      view.unmount();
    }
  });

  await it("puts its action on the line of the title without getting higher", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", typography: { baseSize: 16 } } },
        createElement(Alert, {
          title: "Saved",
          action: createElement("button", { "data-testid": "undo" }, "Undo"),
        }),
      ),
    );
    try {
      const slot = view.getByTestId("undo").parentElement;
      assert.ok(slot !== null);
      // The slot is as high as a small button (34px), the title's line 20px: both share a middle.
      assert.equal(slot.style.minHeight, "34px");
      assert.equal(slot.style.marginBlock, "-7px");
      assert.equal(slot.style.alignItems, "center");
    } finally {
      view.unmount();
    }
  });
});
