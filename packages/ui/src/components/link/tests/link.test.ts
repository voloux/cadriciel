import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Link, LinkController, LinkModel } from "../../../../dist/components/link/index.js";

await describe("Link", async () => {
  await it("renders anchor with target=_blank, rel=noopener noreferrer, and external icon", () => {
    let clicked = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Link,
          {
            href: "https://voloux.dev",
            external: true,
            underline: "always",
            testId: "docs-link",
            onPress: () => {
              clicked += 1;
            },
          },
          "Documentation",
        ),
      ),
    );

    try {
      const anchor = tree.getByTestId("docs-link");
      assert.equal(anchor.tagName.toLowerCase(), "a");
      assert.equal(anchor.getAttribute("href"), "https://voloux.dev");
      assert.equal(anchor.getAttribute("target"), "_blank");
      assert.equal(anchor.getAttribute("rel"), "noopener noreferrer");
      assert.ok(anchor.querySelector("svg") !== null);

      anchor.click();
      assert.equal(clicked, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders SSR markup cleanly", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(Link, { href: "/pricing", underline: "none" }, "Pricing"),
      ),
    );
    assert.ok(html.includes('href="/pricing"'));
    assert.ok(html.includes("Pricing"));

    const jsPrefix = ["java", "script:"].join("");
    const unsafeHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Link, { href: `${jsPrefix}alert(1)` }, "Blocked"),
      ),
    );
    assert.equal(unsafeHtml.includes(jsPrefix), false);
  });

  await it("manages hover, focus, and underline visibility via LinkModel and LinkController", () => {
    const model = new LinkModel({ disabled: false });
    const controller = new LinkController(model);

    assert.equal(controller.shouldShowUnderline("always"), true);
    assert.equal(controller.shouldShowUnderline("none"), false);
    assert.equal(controller.shouldShowUnderline("hover"), false);

    controller.handleHoverIn();
    assert.equal(controller.shouldShowUnderline("hover"), true);

    controller.handleHoverOut();
    controller.handleFocus(true);
    assert.equal(controller.shouldShowUnderline("hover"), true);

    controller.syncDisabled(true);
    assert.equal(controller.canTriggerPress(), false);
  });
});
