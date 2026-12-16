import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { FormField } from "../../../../dist/components/form-field/index.js";
import { TextArea } from "../../../../dist/components/text-area/index.js";

await describe("TextArea", async () => {
  await it("auto-grows rows up to maxRows, counts words/characters, and fires onSubmitShortcut", () => {
    let submitted = "";
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TextArea, {
          defaultValue: "line one\nline two\nline three\nline four\nline five",
          rows: 2,
          maxRows: 4,
          autoGrow: true,
          maxLength: 100,
          countMode: "both",
          testId: "bio-area",
          onSubmitShortcut: (val) => {
            submitted = val;
          },
        }),
      ),
    );

    try {
      const textarea = tree.getByTestId("bio-area");
      assert.equal(textarea.getAttribute("rows"), "4");

      const counter = tree.getByTestId("bio-area-counter");
      assert.ok(counter.textContent.includes("10 words"));
      assert.ok(counter.textContent.includes("/100"));

      act(() => {
        const keyEvent = new KeyboardEvent("keydown", {
          key: "Enter",
          metaKey: true,
          bubbles: true,
          cancelable: true,
        });
        textarea.dispatchEvent(keyEvent);
      });
      assert.equal(submitted, "line one\nline two\nline three\nline four\nline five");
    } finally {
      tree.unmount();
    }
  });

  await it("renders invalid and disabled states on SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TextArea, { label: "Notes", invalid: true, disabled: true, rows: 5 }),
      ),
    );
    assert.ok(html.includes('aria-invalid="true"'));
    assert.ok(html.includes('rows="5"'));
    assert.ok(html.includes("disabled"));
  });
  await it("merges its own describedby ids with the surrounding FormField's", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          FormField,
          { label: "Bio", hint: "Markdown is supported", fieldId: "bio" },
          createElement(TextArea, { ariaDescribedBy: "extra-help" }),
        ),
      ),
    );
    assert.ok(html.includes('aria-describedby="extra-help bio-hint"'));
  });
});
