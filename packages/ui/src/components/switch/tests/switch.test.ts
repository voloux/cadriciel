import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Switch } from "../../../../dist/components/switch/index.js";

await describe("Switch", async () => {
  await it("toggles uncontrolled switch state and updates aria-checked", () => {
    const observed: boolean[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Switch, {
          defaultChecked: false,
          label: "Dark mode",
          size: "md",
          testId: "dark-mode-switch",
          onCheckedChange: (next: boolean) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const toggle = tree.getByTestId("dark-mode-switch");
      assert.equal(toggle.getAttribute("role"), "switch");
      assert.equal(toggle.getAttribute("aria-checked"), "false");

      act(() => {
        toggle.click();
      });
      assert.equal(toggle.getAttribute("aria-checked"), "true");

      act(() => {
        toggle.click();
      });
      assert.equal(toggle.getAttribute("aria-checked"), "false");
      assert.deepEqual(observed, [true, false]);
    } finally {
      tree.unmount();
    }
  });

  await it("prevents toggling while loading", () => {
    const observed: boolean[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Switch, {
          checked: false,
          loading: true,
          label: "Syncing",
          testId: "loading-switch",
          onCheckedChange: (next: boolean) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const toggle = tree.getByTestId("loading-switch");
      act(() => {
        toggle.click();
      });
      assert.equal(observed.length, 0);
      assert.equal(toggle.getAttribute("aria-checked"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("renders checked switch in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(Switch, { checked: true, label: "Airplane mode", size: "lg" }),
      ),
    );
    assert.ok(html.includes('role="switch"'));
    assert.ok(html.includes('aria-checked="true"'));
    assert.ok(html.includes("Airplane mode"));
  });

  await it("inverts thumb translateX direction in RTL mode", () => {
    const ltrHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "ltr" } } },
        createElement(Switch, { checked: true, label: "LTR switch", size: "md" }),
      ),
    );
    const rtlHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "rtl" } } },
        createElement(Switch, { checked: true, label: "RTL switch", size: "md" }),
      ),
    );
    assert.ok(!ltrHtml.includes("translate3d(-"));
    assert.ok(ltrHtml.includes("translate3d("));
    assert.ok(rtlHtml.includes("translate3d(-"));
  });
});
