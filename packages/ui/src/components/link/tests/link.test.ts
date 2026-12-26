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

  await it("keeps the icon of an external link with its last word", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Link,
          { href: "https://voloux.dev", external: true, testId: "docs-link" },
          "External documentation",
        ),
      ),
    );

    try {
      const [text, icon] = tree.getByTestId("docs-link").children;
      assert.equal(text?.textContent, "External documentation");
      // Browsers may start a new line before an icon, but not after a word joiner.
      assert.equal(icon?.textContent, "\u2060");
      assert.equal(icon.lastElementChild?.matches("svg"), true);
      assert.match(icon.getAttribute("style") ?? "", /white-space: nowrap/);
      // Nobody hears or copies the joiner.
      assert.equal(icon.getAttribute("aria-hidden"), "true");
      assert.match(icon.getAttribute("style") ?? "", /user-select: none/);
    } finally {
      tree.unmount();
    }
  });

  await it("lets people select its text", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Link, { href: "/pricing", testId: "pricing-link" }, "Pricing"),
      ),
    );

    try {
      assert.equal(tree.getByTestId("pricing-link").style.userSelect, "auto");
    } finally {
      tree.unmount();
    }
  });

  await it("moves the external icon the way it points", () => {
    for (const { direction, movement } of [
      { direction: "ltr", movement: "translate(2px, -2px)" },
      { direction: "rtl", movement: "translate(-2px, -2px) scaleX(-1)" },
    ] as const) {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated", layout: { direction } } },
          createElement(
            Link,
            { href: "https://voloux.dev", external: true, testId: "docs-link" },
            "Documentation",
          ),
        ),
      );

      try {
        const anchor = tree.getByTestId("docs-link");
        DomTestController.dispatchPointer(anchor, "pointerover");
        assert.equal(anchor.querySelector("svg")?.style.transform, movement, direction);
      } finally {
        tree.unmount();
      }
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
