import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useBodyScrollLock } from "../../../../dist/hooks/use-body-scroll-lock/index.js";

function useScrollLockProbe(props: { readonly locked: boolean }): null {
  useBodyScrollLock(props.locked);
  return null;
}

await describe("useBodyScrollLock", async () => {
  await it("reference-counts locks and restores previous overflow", () => {
    const view = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement(useScrollLockProbe, { locked: false }),
        createElement(useScrollLockProbe, { locked: false }),
      ),
    );
    try {
      document.body.style.overflow = "auto";
      view.rerender(
        createElement(
          "div",
          null,
          createElement(useScrollLockProbe, { locked: true }),
          createElement(useScrollLockProbe, { locked: false }),
        ),
      );
      assert.equal(document.body.style.overflow, "hidden");

      view.rerender(
        createElement(
          "div",
          null,
          createElement(useScrollLockProbe, { locked: true }),
          createElement(useScrollLockProbe, { locked: true }),
        ),
      );
      assert.equal(document.body.style.overflow, "hidden");

      view.rerender(
        createElement(
          "div",
          null,
          createElement(useScrollLockProbe, { locked: false }),
          createElement(useScrollLockProbe, { locked: true }),
        ),
      );
      assert.equal(document.body.style.overflow, "hidden");

      view.rerender(
        createElement(
          "div",
          null,
          createElement(useScrollLockProbe, { locked: false }),
          createElement(useScrollLockProbe, { locked: false }),
        ),
      );
      assert.equal(document.body.style.overflow, "auto");
    } finally {
      view.unmount();
    }
  });

  await it("releases lock and restores body overflow when locked probe unmounts", () => {
    const view = DomTestController.renderWeb(createElement("div", null));
    try {
      document.body.style.overflow = "scroll";
      view.rerender(
        createElement("div", null, createElement(useScrollLockProbe, { locked: true })),
      );
      assert.equal(document.body.style.overflow, "hidden");

      view.rerender(createElement("div", null));
      assert.equal(document.body.style.overflow, "scroll");
    } finally {
      view.unmount();
    }
  });

  await it("is SSR-safe", () => {
    const html = DomTestController.renderSsr(createElement(useScrollLockProbe, { locked: true }));
    assert.equal(html, "");
  });
});
