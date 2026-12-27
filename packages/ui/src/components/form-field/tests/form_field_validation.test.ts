import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useState } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  FormField,
  FormFieldValidationController,
  useFormFieldChange,
  useFormFieldValue,
} from "../../../../dist/components/form-field/index.js";
import { TextField } from "../../../../dist/components/text-field/index.js";

import type { ReactElement } from "react";

import type { FormFieldValidationMode } from "../../../../dist/components/form-field/index.js";

async function wait(ms: number): Promise<void> {
  await act(
    async () =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
      }),
  );
}

function requireText(value: unknown): string | undefined {
  return value === "" ? "Required" : undefined;
}

/** A field without a page around it, with a list of the values that it has checked. */
function watchField(mode: FormFieldValidationMode): {
  readonly checked: unknown[];
  readonly controller: FormFieldValidationController;
} {
  const checked: unknown[] = [];
  const validate = (value: unknown): string | undefined => {
    checked.push(value);
    return requireText(value);
  };
  const controller = new FormFieldValidationController({
    mode,
    schema: undefined,
    validate,
    value: undefined,
  });
  return { checked, controller };
}

/** React does not listen to `input` events in the test DOM, so this calls the handler itself. */
function typeInto(element: Element, text: string): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(element, text);
  const key = Object.keys(element).find((name) => name.startsWith("__reactProps$"));
  const reactProps: unknown = key === undefined ? undefined : Reflect.get(element, key);
  assert.ok(typeof reactProps === "object" && reactProps !== null);
  const onChange: unknown = Reflect.get(reactProps, "onChange");
  assert.ok(typeof onChange === "function");
  act(() => {
    Reflect.apply(onChange, undefined, [{ target: element, currentTarget: element }]);
  });
}

/** A text field of an app that only accepts capital letters. */
function useCapitalsProbe(): ReactElement {
  const [value, setValue] = useState("A");
  return createElement(TextField, {
    testId: "input",
    value,
    onChange: (nextValue: string) => {
      setValue(nextValue.replaceAll(/[^A-Z]/gu, ""));
    },
  });
}

/** A control of an app itself, made with the two hooks. */
function usePlanProbe(props: { readonly onChange?: (plan: string) => void }): ReactElement {
  const [plan, setPlan] = useState("basic");
  const onChange = useFormFieldChange(props.onChange);
  useFormFieldValue(plan);
  return createElement(
    "button",
    {
      "data-testid": "plan",
      type: "button",
      onClick: () => {
        setPlan("team");
        onChange("team");
      },
    },
    plan,
  );
}

await describe("FormField validation", async () => {
  await it("checks a value once it is shown, not when it is reported", () => {
    const { checked, controller } = watchField("onChange");
    controller.registerValue("a", true);
    controller.handleFocus();
    assert.deepEqual(checked, [], "Nobody has changed anything yet");

    controller.notifyChange("b ");
    assert.deepEqual(checked, [], "The app may still correct it");
    controller.registerValue("b", true);
    assert.deepEqual(checked, ["b"]);

    controller.notifyChange("refused");
    controller.settle();
    assert.deepEqual(checked, ["b"], "The field still shows the value from before");
  });

  await it("waits for the end of the entry, then follows every change", () => {
    const { checked, controller } = watchField("onBlur");
    controller.registerValue("", true);
    controller.handleFocus();
    controller.notifyChange("a");
    controller.registerValue("a", true);
    assert.deepEqual(checked, []);

    controller.handleBlur({});
    assert.deepEqual(checked, ["a"]);
    controller.registerValue("a", false);

    controller.handleFocus();
    controller.notifyChange("ab");
    controller.registerValue("ab", true);
    assert.deepEqual(checked, ["a", "ab"]);
  });

  await it("does not take a move between the parts of a control for the end", async () => {
    const env = DomTestController.createDomEnv();
    try {
      const { checked, controller } = watchField("onBlur");
      const group = env.document.createElement("div");
      const second = env.document.createElement("input");
      group.append(second);
      env.document.body.append(group);

      controller.registerValue("1", true);
      controller.handleFocus();
      controller.notifyBlur();
      controller.handleBlur({ currentTarget: group, relatedTarget: second });
      controller.handleFocus();
      await wait(5);
      assert.deepEqual(checked, []);

      // An option in a sheet, which is drawn elsewhere in the page.
      controller.handleBlur({ currentTarget: group, relatedTarget: env.document.body });
      controller.handleFocus();
      await wait(5);
      assert.deepEqual(checked, []);

      controller.handleBlur({ currentTarget: group, relatedTarget: env.document.body });
      await wait(5);
      assert.deepEqual(checked, ["1"]);
    } finally {
      env.dispose();
    }
  });

  await it("follows the parts of a control on React Native, where the field sees no focus", async () => {
    const { checked, controller } = watchField("onBlur");
    controller.registerValue("1", true);
    controller.notifyBlur();
    controller.registerValue("1", false);
    controller.registerValue("1", true);
    await wait(5);
    assert.deepEqual(checked, [], "The next digit has the focus");

    controller.notifyBlur();
    controller.registerValue("1", false);
    await wait(5);
    assert.deepEqual(checked, ["1"]);
  });

  await it("waits for the focus to come back after a press in the field", async () => {
    const { checked, controller } = watchField("onBlur");
    controller.registerValue("a", true);
    controller.handleFocus();
    controller.handlePress();
    controller.handleBlur({});
    controller.handleFocus();
    await wait(5);
    assert.deepEqual(checked, []);

    controller.handlePress();
    controller.handleBlur({});
    await wait(320);
    assert.deepEqual(checked, ["a"], "It did not come back");
  });

  await it("waits for the focus that comes with the press on a stepper", async () => {
    const env = DomTestController.createDomEnv();
    const group = env.document.createElement("div");
    env.document.body.append(group);
    const press = (type: string): void => {
      group.dispatchEvent(new env.window.PointerEvent(type, { bubbles: true, pointerId: 1 }));
    };
    const { checked, controller } = watchField("onBlur");
    const stop = controller.watchField(group);
    try {
      controller.registerValue(2);
      press("pointerdown");
      controller.notifyChange(3);
      controller.registerValue(3);
      controller.handleFocus();
      press("pointerup");
      await wait(320);
      assert.deepEqual(checked, [], "the visitor is still in the field");
      controller.handleBlur({});
      assert.deepEqual(checked, [3]);

      const finger = watchField("onBlur");
      const stopFinger = finger.controller.watchField(group);
      finger.controller.registerValue(2);
      press("pointerdown");
      finger.controller.notifyChange(3);
      finger.controller.registerValue(3);
      press("pointerup");
      await wait(20);
      assert.deepEqual(finger.checked, [], "the focus may still come");
      await wait(320);
      assert.deepEqual(finger.checked, [3], "it did not");
      stopFinger();
    } finally {
      stop();
      env.dispose();
    }
  });

  await it("checks a choice without the focus at once, and an entry when it is finished", async () => {
    const choice = watchField("onBlur");
    choice.controller.registerValue("a");
    choice.controller.notifyChange("b");
    choice.controller.registerValue("b");
    assert.deepEqual(choice.checked, ["b"]);
    assert.equal(choice.controller.getState().touched, true);

    const digits = watchField("onBlur");
    digits.controller.registerValue("", true);
    for (const value of ["1", "12", "123"]) {
      digits.controller.notifyChange(value);
      digits.controller.registerValue(value, value.length < 3);
    }
    await wait(5);
    assert.deepEqual(digits.checked, ["123"]);

    const later = watchField("onSubmit");
    later.controller.registerValue("a");
    later.controller.notifyChange("b");
    later.controller.registerValue("b");
    assert.deepEqual(later.checked, []);
    later.controller.notifySubmit();
    assert.deepEqual(later.checked, ["b"]);
  });

  await it("does not blame the visitor for what the app changes", async () => {
    const { checked, controller } = watchField("onBlur");
    controller.registerValue("a", true);
    controller.handleFocus();
    controller.notifySubmit();
    await wait(1);
    controller.registerValue("", true);
    await wait(1);
    assert.deepEqual(checked, ["a"], "The app emptied the field after sending it");
    assert.equal(controller.getState().error, undefined);

    controller.notifySubmit();
    await wait(1);
    assert.equal(controller.getState().error, "Required");
    controller.registerValue("b", true);
    await wait(1);
    assert.equal(controller.getState().error, undefined, "A visible message is kept up to date");
  });

  await it("drops the result for a value that is no longer there, and checks no value twice", async () => {
    const answers = new Map<unknown, (message: string | undefined) => void>();
    const checked: unknown[] = [];
    const controller = new FormFieldValidationController({
      mode: "onChange",
      schema: undefined,
      validate: async (value) =>
        new Promise<string | undefined>((resolve) => {
          checked.push(value);
          answers.set(value, resolve);
        }),
      value: undefined,
    });
    controller.registerValue("", true);
    controller.handleFocus();
    controller.notifyChange("ada");
    controller.registerValue("ada", true);
    controller.notifyBlur();
    controller.handleBlur({});
    assert.deepEqual(checked, ["ada"], "Leaving the field needs no second check of the same value");

    controller.handleFocus();
    controller.notifyChange("adam");
    controller.registerValue("adam", true);
    answers.get("adam")?.(undefined);
    answers.get("ada")?.("Taken");
    await wait(1);
    assert.equal(controller.getState().error, undefined);
  });

  await it("checks what is left of a text that the app corrects", async () => {
    const checked: unknown[] = [];
    const validate = (value: unknown): undefined => {
      checked.push(value);
    };
    for (const field of [FormField, FormField.Root]) {
      checked.length = 0;
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { defaults: { formField: { validationMode: "onChange" } } } },
          createElement(field, { validate }, createElement(useCapitalsProbe)),
        ),
      );
      try {
        const input = tree.getByTestId("input");
        act(() => {
          input.focus();
        });
        typeInto(input, "AbB");
        assert.deepEqual(checked, ["AB"]);
        typeInto(input, "ABc");
        assert.deepEqual(checked, ["AB"], "The app refused the letter");
        // oxlint-disable-next-line no-await-in-loop -- one field after the other
        await wait(1);
      } finally {
        tree.unmount();
      }
    }
  });

  await it("checks the whole form when it is sent, and starts over when it is reset", async () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          "form",
          {
            "data-testid": "form",
            onSubmit: (event: { readonly preventDefault: () => void }) => {
              event.preventDefault();
            },
          },
          createElement(
            FormField,
            { label: "Name", testId: "name", validate: requireText, validationMode: "onSubmit" },
            createElement(TextField),
          ),
          createElement(
            FormField.Root,
            { testId: "plan-field", validate: () => "Too expensive" },
            createElement(usePlanProbe),
            createElement(FormField.Error),
          ),
        ),
      ),
    );
    try {
      const form = tree.getByTestId("form");
      const messages = (): ReadonlyArray<string | null> =>
        tree.queryAll('[role="alert"]').map((node) => node.textContent);
      assert.deepEqual(messages(), []);
      act(() => {
        form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      });
      await wait(1);
      assert.deepEqual(messages(), ["Required", "Too expensive"]);
      const input = tree.getByTestId("name").querySelector("input");
      assert.ok(input !== null);
      assert.equal(input.getAttribute("aria-invalid"), "true");

      act(() => {
        form.dispatchEvent(new Event("reset", { bubbles: true }));
      });
      assert.deepEqual(messages(), []);
      assert.equal(input.hasAttribute("aria-invalid"), false);
    } finally {
      tree.unmount();
    }
  });

  await it("connects a control of the app through the two hooks", () => {
    const checked: unknown[] = [];
    const plans: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          FormField,
          {
            label: "Plan",
            validate: (value) => {
              checked.push(value);
              return undefined;
            },
          },
          createElement(usePlanProbe, {
            onChange: (plan) => {
              plans.push(plan);
            },
          }),
        ),
      ),
    );
    try {
      act(() => {
        tree.getByTestId("plan").click();
      });
      assert.deepEqual(plans, ["team"]);
      assert.deepEqual(checked, ["team"]);
    } finally {
      tree.unmount();
    }
  });

  await it("reads why a native input is not valid", async () => {
    const reasons: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          FormField.Root,
          {
            onValidityChange: (validity) => {
              reasons.push(validity.valueMissing ? "missing" : "there");
            },
          },
          createElement(
            FormField.Control,
            null,
            createElement("input", { "data-testid": "native", required: true, type: "text" }),
          ),
        ),
      ),
    );
    try {
      const input = tree.getByTestId("native");
      act(() => {
        input.focus();
        input.blur();
      });
      await wait(1);
      assert.equal(reasons.at(-1), "missing");
      act(() => {
        input.focus();
      });
      typeInto(input, "Ada");
      await wait(1);
      assert.equal(reasons.at(-1), "there");
    } finally {
      tree.unmount();
    }
  });
});
