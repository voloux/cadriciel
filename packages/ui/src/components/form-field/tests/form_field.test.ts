import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { TextInputPrimitive } from "@voloux/ui/primitives";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  FormField,
  FormFieldController,
  FormFieldModel,
  mergeDescribedBy,
} from "../../../../dist/components/form-field/index.js";
import { TextField } from "../../../../dist/components/text-field/index.js";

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

  await it("defaults validationMode from config.defaults.formField.validationMode including eager", async () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { formField: { validationMode: "eager" } } } },
        createElement(
          FormField,
          {
            label: "Email",
            value: "",
            validate: (val) => (String(val).length === 0 ? "Email required" : undefined),
            testId: "eager-field",
          },
          createElement("input", { type: "text" }),
        ),
      ),
    );

    try {
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      const field = tree.getByTestId("eager-field");
      assert.ok(field.textContent.includes("Email required"));
    } finally {
      tree.unmount();
    }
  });

  await it("coordinates compound FormField.Root parts, onBlurThenChange schema validation, and serverError", async () => {
    const schema = {
      "~standard": {
        version: 1 as const,
        vendor: "test",
        validate: (value: unknown) => {
          const str = typeof value === "string" ? value : "";
          return str.includes("@")
            ? { value: str }
            : { issues: [{ message: "Enter a valid email address" }] };
        },
      },
    };

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          FormField.Root,
          { testId: "email-field", schema, value: "invalid", validationMode: "onBlurThenChange" },
          createElement(FormField.Label, null, "Email"),
          createElement(
            FormField.Control,
            null,
            createElement(TextField, { testId: "email-input", value: "invalid" }),
          ),
          createElement(FormField.Description, null, "We never share your email."),
          createElement(FormField.Error, null),
        ),
      ),
    );

    try {
      assert.equal(tree.query('[role="alert"]'), null);
      const input =
        tree.getByTestId("email-input").querySelector("input") ?? tree.getByTestId("email-input");
      await act(async () => {
        input.focus();
        input.blur();
        await Promise.resolve();
      });
      const errNode = tree.query('[role="alert"]');
      assert.ok(errNode?.textContent.includes("Enter a valid email address") === true);

      tree.rerender(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(
            FormField.Root,
            {
              testId: "email-field",
              schema,
              value: "ok@voloux.dev",
              serverError: "Email already taken",
            },
            createElement(FormField.Label, null, "Email"),
            createElement(
              FormField.Control,
              null,
              createElement(TextField, { testId: "email-input", value: "ok@voloux.dev" }),
            ),
            createElement(FormField.Error, null),
          ),
        ),
      );
      const serverErr = tree.query('[role="alert"]');
      assert.ok(serverErr?.textContent.includes("Email already taken") === true);
    } finally {
      tree.unmount();
    }
  });

  await it("ignores the result of a check that ends after the field is gone", async () => {
    const pending: Array<(message: string) => void> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { defaults: { formField: { validationMode: "eager" } } } },
        createElement(
          FormField,
          {
            label: "User name",
            value: "ada",
            validate: async () =>
              new Promise<string>((resolve) => {
                pending.push(resolve);
              }),
          },
          createElement("input", { type: "text" }),
        ),
      ),
    );
    await act(async () => {
      await Promise.resolve();
    });
    assert.ok(pending.length > 0, "the check has started");
    tree.unmount();
    // An update of the field, which is no longer there, would fail the test.
    for (const finish of pending) {
      finish("Taken");
    }
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 5);
    });
  });
});
