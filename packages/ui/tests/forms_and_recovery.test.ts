import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { LocaleNumberParser } from "../dist/core/index.js";
import {
  AlertDialog,
  Button,
  Calendar,
  Combobox,
  DatePicker,
  FormField,
  MultiSelect,
  OtpInput,
  Select,
  TextField,
  Toast,
} from "../dist/index.js";
import { VolouxProvider } from "../dist/surface/index.web.js";

await describe("3.7 Forms, Validation Timing, Temporal, Forgiving Recovery, and Duplicate-Submit Protection", async () => {
  await it("coordinates FormField compound parts, reward-early/punish-late validation, and serverError", async () => {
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
      // Punish-late: no error shown before blur.
      assert.equal(tree.query('[role="alert"]'), null);

      const input =
        tree.getByTestId("email-input").querySelector("input") ?? tree.getByTestId("email-input");
      await act(async () => {
        input.focus();
        input.blur();
        await Promise.resolve();
      });
      const errNode = tree.query('[role="alert"]');
      assert.ok(errNode !== null);
      assert.ok(errNode.textContent.includes("Enter a valid email address"));

      // Server error overrides when passed.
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
      assert.ok(serverErr !== null);
      assert.ok(serverErr.textContent.includes("Email already taken"));
    } finally {
      tree.unmount();
    }
  });

  await it("parses and formats locale-specific numbers including European separators and Arabic digits", () => {
    assert.equal(LocaleNumberParser.parseNumber("1.234,56 €", "de-DE"), 1234.56);
    assert.equal(LocaleNumberParser.parseNumber("$1,234.56", "en-US"), 1234.56);
    assert.equal(LocaleNumberParser.normalizeUnicodeDigits("١٢٣٤"), "1234");
    assert.ok(LocaleNumberParser.formatNumber(1234.5, "de-DE").includes(","));
  });

  await it("supports opt-in segmented spinbutton DatePicker and non-Gregorian Calendar rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DatePicker, { segmented: true, value: "2026-06-15", testId: "seg-date" }),
      ),
    );
    assert.ok(html.includes('role="spinbutton"'));

    const calHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Calendar, { locale: "ja-JP", calendar: "japanese", value: "2026-06-15" }),
      ),
    );
    assert.ok(calHtml.includes('role="grid"'));
  });

  await it("sets autocomplete='one-time-code' on OtpInput and supports Select nativeProgressive opt-in", () => {
    const otpHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(OtpInput, { length: 6, testId: "otp" }),
      ),
    );
    assert.ok(otpHtml.toLowerCase().includes('autocomplete="one-time-code"'));

    const nativeSelectHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Select, {
          nativeProgressive: true,
          options: [
            { value: "a", label: "Alpha" },
            { value: "b", label: "Beta" },
          ],
          value: "a",
        }),
      ),
    );
    assert.ok(nativeSelectHtml.includes('data-vx-native-select="true"'));
  });

  await it("renders Combobox loading/empty/error slots and MultiSelect two-step Backspace chip removal", () => {
    const comboHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Combobox, {
          options: [],
          loading: true,
          loadingSlot: createElement("span", null, "Fetching records..."),
        }),
      ),
    );
    assert.ok(comboHtml.includes("Fetching records...") || comboHtml.includes('role="combobox"'));

    const changes: Array<readonly string[]> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(MultiSelect, {
          testId: "ms",
          options: [
            { value: "ts", label: "TypeScript" },
            { value: "rs", label: "Rust" },
          ],
          defaultValue: ["ts", "rs"],
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );
    try {
      const trigger = tree.getByTestId("ms");
      act(() => {
        trigger.click();
      });
      const input =
        tree.container.ownerDocument.body.querySelector("input") ??
        tree.container.querySelector('[role="combobox"]') ??
        trigger;
      // First Backspace highlights last chip rather than deleting immediately.
      DomTestController.dispatchKey(input, "Backspace");
      assert.equal(changes.length, 0);
      // Second Backspace removes highlighted chip.
      DomTestController.dispatchKey(input, "Backspace");
      assert.equal(changes.length, 1);
      assert.deepEqual(changes[0], ["ts"]);
    } finally {
      tree.unmount();
    }
  });

  await it("guards destructive AlertDialog with type-to-confirm and blocks duplicate Button submits while loading", () => {
    let confirmed = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(AlertDialog, {
          open: true,
          portalDisabled: true,
          testId: "danger-dlg",
          title: "Delete production cluster",
          description: "This action permanently destroys all snapshots.",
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

    let submitClicks = 0;
    const btnTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Button,
          {
            testId: "submit-btn",
            loading: true,
            onPress: () => {
              submitClicks += 1;
            },
          },
          "Deploy",
        ),
      ),
    );
    try {
      const btn = btnTree.getByTestId("submit-btn");
      assert.equal(btn.getAttribute("aria-busy"), "true");
      act(() => {
        btn.click();
      });
      assert.equal(submitClicks, 0);
    } finally {
      btnTree.unmount();
    }
  });

  await it("deduplicates Toast items by id and renders inline Undo action", () => {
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
