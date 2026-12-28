import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Skeleton,
  SkeletonController,
  SkeletonModel,
} from "../../../../dist/components/skeleton/index.js";

function styleOf(props: object): CSSStyleDeclaration {
  const view = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(Skeleton, { testId: "sized", ...props }),
    ),
  );
  try {
    return view.getByTestId("sized").style;
  } finally {
    view.unmount();
  }
}

await describe("Skeleton", async () => {
  await it("renders multi-line text placeholder with aria-hidden and crossfades to children when loaded", () => {
    const loadingView = DomTestController.renderWeb(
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

    const loadedView = DomTestController.renderWeb(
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
    const html = DomTestController.renderSsr(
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
    const view = DomTestController.renderWeb(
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

  await it("builds multi-line descriptors and syncs presentation options via SkeletonModel and SkeletonController", () => {
    const model = new SkeletonModel({ variant: "text", lines: 3, loaded: false, ariaHidden: true });
    const controller = new SkeletonController(model);

    assert.equal(controller.getState().lineCount, 3);
    const lines = SkeletonController.buildLineDescriptors(3, undefined);
    assert.equal(lines.length, 3);
    assert.equal(lines[2]?.width, "68%");

    controller.syncOptions({ variant: "circle", lines: 1, loaded: true, ariaHidden: false });
    assert.equal(controller.getState().loaded, true);
    assert.equal(controller.getState().isHidden, false);
  });

  await it("keeps a given width next to long text, but never exceeds its container", () => {
    const avatar = styleOf({ variant: "circle" });
    assert.deepEqual([avatar.width, avatar.flexShrink, avatar.maxWidth], ["40px", "0", "100%"]);
    const line = styleOf({ variant: "text", lines: 1, width: "60%" });
    assert.deepEqual([line.width, line.flexShrink, line.maxWidth], ["60%", "", "100%"]);
  });
});
