import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { TextInputPrimitive } from "@voloux/ui/primitives";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  FormField,
  FormFieldController,
  FormFieldModel,
  mergeDescribedBy,
} from "../../../../dist/components/form-field/index.js";

await describe("FormField", async () => {
  await it("binds label htmlFor, aria-labelledby, aria-describedby, and error alert", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          FormField,
          {
            fieldId: "email-input",
            label: "Email address",
            required: true,
            hint: "We never share your email.",
            error: "Enter a valid email address.",
            characterCount: 18,
            maxCharacters: 20,
            testId: "email-field",
          },
          createElement(TextInputPrimitive, {
            id: "email-input",
            ariaInvalid: true,
            testId: "inner-input",
          }),
        ),
      ),
    );

    try {
      const field = tree.getByTestId("email-field");
      assert.equal(field.getAttribute("aria-labelledby"), "email-input-label");
      assert.equal(field.getAttribute("aria-describedby"), "email-input-error email-input-hint");
      assert.ok(field.textContent.includes("Email address"));
      assert.ok(field.textContent.includes("Enter a valid email address."));
      assert.ok(field.textContent.includes("We never share your email."));

      const labelEl = field.querySelector("label");
      assert.equal(labelEl?.getAttribute("for"), "email-input");

      const alertEl = field.querySelector('[role="alert"]');
      assert.equal(alertEl?.getAttribute("id"), "email-input-error");

      const counter = tree.getByTestId("email-field-counter");
      assert.equal(counter.textContent, "18/20");
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly on SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(FormField, {
          fieldId: "username",
          label: "Username",
          hint: "Pick a unique handle.",
        }),
      ),
    );
    assert.ok(html.includes('for="username"'));
    assert.ok(html.includes("Pick a unique handle."));
  });

  await it("exposes the labelled/described wrapper as a group so its ARIA attributes are valid", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          FormField,
          { label: "Email", hint: "Work address", testId: "grouped-field" },
          createElement(TextInputPrimitive, {}),
        ),
      ),
    );
    assert.ok(html.includes('role="group"'));
    assert.equal(html.split("aria-labelledby=").length - 1, 1);
  });

  await it("computes context ids, counter tones, and merges describedby via MVC", () => {
    const model = new FormFieldModel({
      fieldId: "bio",
      label: "Bio",
      hint: "Short summary",
      error: "Too long",
      required: true,
      characterCount: 19,
      maxCharacters: 20,
    });
    const controller = new FormFieldController(model);
    assert.equal(controller.buildContextValue().describedBy, "bio-error bio-hint");
    assert.equal(controller.formatCounterText(), "19/20");
    assert.equal(
      FormFieldController.resolveCounterColor(19, 20, "muted", "warn", "danger"),
      "warn",
    );
    assert.equal(
      FormFieldController.resolveCounterColor(20, 20, "muted", "warn", "danger"),
      "danger",
    );
    assert.equal(mergeDescribedBy("a b", "b c", undefined), "a b c");
  });
});
