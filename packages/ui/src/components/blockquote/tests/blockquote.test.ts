import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Blockquote,
  BlockquoteController,
  BlockquoteModel,
  BlockquoteStyleResolver,
} from "../../../../dist/components/blockquote/index.js";

import type { PartialVolouxConfig } from "@voloux/ui/config";

/** Draws a quote with `config` and reads the font of its text. */
function readQuoteFont(config: PartialVolouxConfig): string {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config, scheme: "light" },
      createElement(Blockquote, { testId: "quote" }, "Less, but better."),
    ),
  );
  try {
    const nodes = [...tree.getByTestId("quote").querySelectorAll<HTMLElement>("*")];
    return nodes.find((node) => node.style.fontStyle === "italic")?.style.fontFamily ?? "";
  } finally {
    tree.unmount();
  }
}

await describe("Blockquote", async () => {
  await it("renders semantic blockquote, author, cite, and collapsible toggle", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(
          Blockquote,
          {
            author: "Dieter Rams",
            cite: "Ten Principles for Good Design",
            tone: "info",
            collapsible: true,
            collapsedLines: 2,
            testId: "design-quote",
          },
          "Good design is as little design as possible.",
        ),
      ),
    );

    try {
      const quote = tree.getByTestId("design-quote");
      assert.equal(quote.tagName, "BLOCKQUOTE");

      const author = tree.getByTestId("design-quote-author");
      assert.ok(author.textContent.includes("Dieter Rams"));

      const cite = tree.getByTestId("design-quote-cite");
      assert.equal(cite.tagName, "CITE");
      assert.equal(cite.textContent, "Ten Principles for Good Design");

      const toggle = tree.getByTestId("design-quote-toggle");
      assert.equal(toggle.getAttribute("aria-expanded"), "false");

      act(() => {
        toggle.click();
      });
      assert.equal(toggle.getAttribute("aria-expanded"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("draws the quote in the font of the quote role", () => {
    assert.match(readQuoteFont({ preset: "elevated" }), /Georgia/u);
    assert.match(readQuoteFont({ preset: "terminal" }), /JetBrains Mono/u);
    assert.match(
      readQuoteFont({
        preset: "elevated",
        typographyScale: { fontFamily: { display: ["Sora"] }, roles: { quote: "display" } },
      }),
      /Sora/u,
    );
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(Blockquote, { cite: "Voloux Spec" }, "Precision over decoration."),
      ),
    );
    assert.ok(html.includes("<blockquote"));
    assert.ok(html.includes("<cite"));
  });

  await it("toggles expanded and clamped state via BlockquoteModel and BlockquoteController", () => {
    const model = new BlockquoteModel({
      collapsible: true,
      defaultExpanded: false,
      hasAuthor: true,
      hasCite: false,
      systemReducedMotion: true,
      configReducedMotion: "system",
      durationScale: 1,
    });
    const controller = new BlockquoteController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().expanded, false);
    assert.equal(controller.getState().clamped, true);

    controller.toggleExpanded();
    assert.equal(controller.getState().expanded, true);
    assert.equal(controller.getState().clamped, false);

    controller.toggleExpanded();
    assert.equal(controller.getState().expanded, false);
    assert.equal(controller.getState().clamped, true);
    assert.equal(typeof BlockquoteStyleResolver.resolve, "function");
  });
});
