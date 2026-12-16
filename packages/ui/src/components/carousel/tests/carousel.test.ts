import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Carousel } from "../../../../dist/components/carousel/index.js";

const SLIDES = [
  { id: "s1", label: "First", content: "Slide One Content" },
  { id: "s2", label: "Second", content: "Slide Two Content" },
  { id: "s3", label: "Third", content: "Slide Three Content" },
];

await describe("Carousel", async () => {
  await it("navigates via buttons, expanding-pill dots, and ArrowLeft/ArrowRight with loop support", () => {
    const visited: number[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Carousel, {
          slides: SLIDES,
          initialIndex: 0,
          loop: true,
          onIndexChange: (nextIndex: number) => {
            visited.push(nextIndex);
          },
          testId: "hero",
        }),
      ),
    );

    try {
      const root = tree.getByTestId("hero");
      assert.ok(tree.getByTestId("hero-slide").textContent.includes("Slide One Content"));
      assert.equal(tree.getByTestId("hero-dot-0").getAttribute("aria-selected"), "true");

      // Next button
      act(() => {
        tree.getByTestId("hero-next").click();
      });
      assert.ok(tree.getByTestId("hero-slide").textContent.includes("Slide Two Content"));
      assert.equal(tree.getByTestId("hero-dot-1").getAttribute("aria-selected"), "true");

      // ArrowRight keyboard navigation
      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.ok(tree.getByTestId("hero-slide").textContent.includes("Slide Three Content"));

      // Wraps around when loop is true
      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.ok(tree.getByTestId("hero-slide").textContent.includes("Slide One Content"));

      // ArrowLeft wraps backward to last slide
      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      });
      assert.ok(tree.getByTestId("hero-slide").textContent.includes("Slide Three Content"));

      // Direct dot indicator click
      act(() => {
        tree.getByTestId("hero-dot-1").click();
      });
      assert.ok(tree.getByTestId("hero-slide").textContent.includes("Slide Two Content"));
      assert.deepEqual(visited, [1, 2, 0, 2, 1]);
    } finally {
      tree.unmount();
    }
  });

  await it("leaves arrow keys to text fields inside a slide and silences the live region while auto-rotating", () => {
    const visited: number[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Carousel, {
          slides: [
            {
              id: "form",
              label: "Form",
              content: createElement("input", { "data-testid": "slide-input", type: "text" }),
            },
            { id: "s2", label: "Second", content: "Slide Two Content" },
          ],
          autoPlayMs: 60_000,
          onIndexChange: (nextIndex: number) => {
            visited.push(nextIndex);
          },
          testId: "form-carousel",
        }),
      ),
    );

    try {
      // Rotating on a timer: screen readers must not be interrupted on every slide.
      assert.equal(tree.getByTestId("form-carousel-live").getAttribute("aria-live"), "off");

      const input = tree.getByTestId("slide-input");
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
      });
      assert.deepEqual(visited, []);

      act(() => {
        tree
          .getByTestId("form-carousel")
          .dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.deepEqual(visited, [1]);
    } finally {
      tree.unmount();
    }
  });

  await it("clamps bounds when loop is false and renders SSR", () => {
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Carousel, {
          slides: SLIDES,
          initialIndex: 0,
          loop: false,
          testId: "bounded",
        }),
      ),
    );

    try {
      assert.equal(tree.getByTestId("bounded-prev").getAttribute("disabled"), "");
      assert.equal(tree.getByTestId("bounded-next").getAttribute("disabled"), null);
    } finally {
      tree.unmount();
    }

    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Carousel, { slides: SLIDES, initialIndex: 1 }),
      ),
    );
    assert.ok(html.includes("Slide Two Content"));
    assert.ok(html.includes('role="tablist"'));
  });
});
