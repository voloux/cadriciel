import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Skeleton } from "../../../../dist/components/skeleton/index.js";

await describe("Skeleton", async () => {
  await it("renders multi-line text placeholder with aria-hidden and crossfades to children when loaded", () => {
    const loadingView = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Skeleton, { testId: "sk-text", variant: "text", lines: 3 }),
      ),
    );

    try {
      const sk = loadingView.getByTestId("sk-text");
      assert.equal(sk.getAttribute("aria-hidden"), "true");
      assert.equal(sk.children.length, 3);
    } finally {
      loadingView.unmount();
    }

    const loadedView = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Skeleton,
          { testId: "sk-loaded", loaded: true },
          createElement("span", null, "Loaded profile"),
        ),
      ),
    );

    try {
      assert.ok(loadedView.getByTestId("sk-loaded").textContent.includes("Loaded profile"));
    } finally {
      loadedView.unmount();
    }
  });

  await it("renders circle variant in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Skeleton, { variant: "circle", width: 48, height: 48 }),
      ),
    );
    assert.ok(html.includes('aria-hidden="true"'));
    assert.equal(html.includes('role="status"'), false);
  });

  await it("labels the placeholder as a busy status when it is exposed to assistive tech", () => {
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Skeleton, { testId: "sk-exposed", ariaHidden: false }),
      ),
    );

    try {
      const sk = view.getByTestId("sk-exposed");
      assert.equal(sk.getAttribute("role"), "status");
      assert.equal(sk.getAttribute("aria-busy"), "true");
      assert.equal(sk.getAttribute("aria-label"), "Loading");
    } finally {
      view.unmount();
    }
  });
});
