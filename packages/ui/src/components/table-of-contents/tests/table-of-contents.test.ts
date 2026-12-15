import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { TableOfContents } from "../../../../dist/components/table-of-contents/index.js";

const HEADINGS = [
  { id: "overview", label: "Overview", depth: 1 },
  { id: "install", label: "Installation", depth: 2 },
  { id: "usage", label: "Usage", depth: 2 },
];

await describe("TableOfContents", async () => {
  await it("highlights active heading with aria-current and fires onSelect", () => {
    const selected: string[] = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TableOfContents, {
          items: HEADINGS,
          activeId: "install",
          testId: "toc",
          onSelect: (id: string) => {
            selected.push(id);
          },
        }),
      ),
    );

    try {
      const active = view.getByTestId("toc-item-install");
      assert.equal(active.getAttribute("aria-current"), "location");

      const usage = view.getByTestId("toc-item-usage");
      act(() => {
        usage.click();
      });
      assert.deepEqual(selected, ["usage"]);
    } finally {
      view.unmount();
    }
  });

  await it("supports collapsible compact mode and SSR", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TableOfContents, {
          items: HEADINGS,
          activeId: "overview",
          compact: true,
          testId: "compact-toc",
        }),
      ),
    );

    try {
      const toggle = view.getByTestId("compact-toc-toggle");
      assert.equal(toggle.getAttribute("aria-expanded"), "false");

      act(() => {
        toggle.click();
      });
      assert.equal(toggle.getAttribute("aria-expanded"), "true");
      assert.equal(
        view.getByTestId("compact-toc-item-overview").getAttribute("aria-current"),
        "location",
      );
    } finally {
      view.unmount();
    }

    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TableOfContents, {
          items: HEADINGS,
          activeId: "overview",
          title: "Contents",
        }),
      ),
    );
    assert.ok(html.includes('aria-label="Contents"'));
    assert.ok(html.includes("Installation"));
  });
});
