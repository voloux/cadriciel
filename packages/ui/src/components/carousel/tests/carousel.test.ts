import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Carousel,
  CarouselController,
  CarouselModel,
} from "../../../../dist/components/carousel/index.js";

import type { ReactElement } from "react";

const SLIDES = [
  { id: "s1", label: "First", content: "Slide One Content" },
  { id: "s2", label: "Second", content: "Slide Two Content" },
  { id: "s3", label: "Third", content: "Slide Three Content" },
];

/** Slides with a link each, in an app that renders everything anew. */
const linkCarousel = (visited: number[], autoPlayMs?: number): ReactElement =>
  createElement(
    VolouxProvider,
    null,
    createElement(Carousel, {
      autoPlayMs,
      loop: true,
      onIndexChange: (nextIndex: number) => {
        visited.push(nextIndex);
      },
      slides: ["one", "two", "three"].map((id) => ({
        id,
        content: createElement("a", { "data-testid": `link-${id}`, href: `#${id}` }, id),
      })),
      testId: "links",
    }),
  );

await describe("Carousel", async () => {
  await it("navigates via buttons, expanding-pill dots, and ArrowLeft/ArrowRight with loop support", () => {
    const visited: number[] = [];
    const tree = DomTestController.renderWeb(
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
    const tree = DomTestController.renderWeb(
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

  await it("keeps the keyboard in the slide that is shown", () => {
    const tree = DomTestController.renderWeb(linkCarousel([]));
    const reachable = (): readonly string[] =>
      tree
        .queryAll('[data-testid^="link-"]')
        .filter((link) => link.closest("[inert]") === null)
        .map((link) => link.textContent);
    try {
      assert.deepEqual(reachable(), ["one"]);
      const link = tree.getByTestId("link-one");
      act(() => {
        link.focus();
      });
      DomTestController.dispatchKey(link, "ArrowRight");
      assert.deepEqual(reachable(), ["two"]);
      assert.ok(document.activeElement === tree.getByTestId("link-two"));
      DomTestController.dispatchKey(tree.getByTestId("link-two"), "ArrowLeft");
      DomTestController.dispatchKey(tree.getByTestId("link-one"), "ArrowLeft");
      assert.deepEqual(reachable(), ["three"]);
      assert.ok(document.activeElement === tree.getByTestId("link-three"));
    } finally {
      tree.unmount();
    }
  });

  await it("does not stay scrolled when a browser scrolls to a slide that is on its way", () => {
    const tree = DomTestController.renderWeb(linkCarousel([]));
    try {
      const viewport = tree.getByTestId("links-track").parentElement;
      assert.ok(viewport !== null);
      viewport.scrollLeft = 300;
      viewport.dispatchEvent(new Event("scroll"));
      assert.equal(viewport.scrollLeft, 0);
    } finally {
      tree.unmount();
    }
  });

  await it("advances by itself while the app renders more often than that", (context) => {
    context.mock.timers.enable({ apis: ["setInterval"] });
    const visited: number[] = [];
    const tree = DomTestController.renderWeb(linkCarousel(visited, 500));
    try {
      for (let passed = 0; passed < 1600; passed += 100) {
        tree.rerender(linkCarousel(visited, 500));
        act(() => {
          context.mock.timers.tick(100);
        });
      }
      assert.deepEqual(visited, [1, 2, 0]);
    } finally {
      tree.unmount();
    }
  });

  await it("clamps bounds when loop is false and renders SSR", () => {
    const tree = DomTestController.renderWeb(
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

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Carousel, { slides: SLIDES, initialIndex: 1 }),
      ),
    );
    assert.ok(html.includes("Slide Two Content"));
    assert.ok(html.includes('role="tablist"'));
  });

  await it("manages slide indexing and collection state via CarouselModel and CarouselController", () => {
    const model = new CarouselModel({ slideIds: ["s1", "s2", "s3"], loop: true });
    const controller = new CarouselController(model);
    const changes: number[] = [];

    assert.equal(controller.getState().activeIndex, 0);
    assert.equal(controller.getCollectionController().getState().items.length, 3);

    controller.goPrev((idx) => changes.push(idx));
    assert.equal(controller.getState().activeIndex, 2);
    controller.goNext((idx) => changes.push(idx));
    assert.equal(controller.getState().activeIndex, 0);
    assert.deepEqual(changes, [2, 0]);
  });

  await it("gives its small dots a press area that is easy to hit", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Carousel, {
          slides: [
            { id: "a", content: "One" },
            { id: "b", content: "Two" },
          ],
          testId: "dots",
        }),
      ),
    );
    try {
      for (const [index, width] of [20, 8].entries()) {
        const dot = tree.getByTestId(`dots-dot-${String(index)}`);
        assert.equal(dot.style.height, "24px");
        const mark = dot.firstElementChild;
        assert.ok(mark instanceof HTMLElement);
        assert.equal(mark.style.height, "8px");
        assert.equal(mark.style.width, `${String(width)}px`);
      }
    } finally {
      tree.unmount();
    }
  });
});
