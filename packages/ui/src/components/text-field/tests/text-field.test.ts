import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { TextField } from "../../../../dist/components/text-field/index.js";

await describe("TextField", async () => {
  await it("uses config default input emphasis, supports clearable button, and renders counter", () => {
    let clearedCount = 0;
    let latestValue = "initial";
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { input: { emphasis: "soft" } } } },
        createElement(TextField, {
          defaultValue: "hello",
          label: "Display name",
          labelMode: "floating",
          clearable: true,
          maxLength: 10,
          prefix: "@",
          suffix: ".dev",
          testId: "display-name",
          onChange: (next) => {
            latestValue = next;
          },
          onClear: () => {
            clearedCount += 1;
          },
        }),
      ),
    );

    try {
      const root = tree.getByTestId("display-name-root");
      assert.ok(root.innerHTML.includes('data-vx-emphasis="soft"'));
      assert.ok(root.textContent.includes("Display name"));
      assert.ok(root.textContent.includes("@"));
      assert.ok(root.textContent.includes(".dev"));

      const counter = tree.getByTestId("display-name-counter");
      assert.equal(counter.textContent, "5/10");

      const clearBtn = tree.getByTestId("display-name-clear");
      assert.equal(clearBtn.getAttribute("type"), "button");
      act(() => {
        clearBtn.click();
      });
      assert.equal(clearedCount, 1);
      assert.equal(latestValue, "");
      assert.equal(tree.getByTestId("display-name-counter").textContent, "0/10");
    } finally {
      tree.unmount();
    }
  });

  await it("sets aria-invalid and renders SSR markup cleanly", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(TextField, {
          label: "Email",
          invalid: true,
          defaultValue: "bad",
          maxLength: 3,
        }),
      ),
    );
    assert.ok(html.includes('aria-invalid="true"'));
    assert.ok(html.includes("3/3"));
  });
});
