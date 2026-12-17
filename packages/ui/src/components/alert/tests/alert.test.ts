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
});
