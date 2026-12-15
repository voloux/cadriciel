import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Badge } from "../../../../dist/components/badge/index.js";

await describe("Badge", async () => {
  await it("formats numeric counters above max as 99+ and supports anchored children", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Badge,
          { count: 142, testId: "inbox-badge" },
          createElement("span", null, "Inbox"),
        ),
      ),
    );

    try {
      const wrapper = view.getByTestId("inbox-badge");
      assert.ok(wrapper.textContent.includes("Inbox"));
      assert.equal(view.getByTestId("inbox-badge-indicator").textContent, "99+");
    } finally {
      view.unmount();
    }
  });

  await it("renders standalone status pill and dot indicator in SSR", () => {
    const pillHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Badge, { label: "Beta", tone: "info" }),
      ),
    );
    assert.ok(pillHtml.includes("Beta"));

    const dotHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Badge, { dot: true, tone: "success", testId: "online-dot" }),
      ),
    );
    assert.ok(dotHtml.includes('data-testid="online-dot"'));
  });
});
