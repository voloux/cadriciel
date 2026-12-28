import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Rating, RatingController, RatingModel } from "../../../../dist/components/rating/index.js";

function firePointer(element: Element, type: string, clientX: number, clientY = 0): void {
  act(() => {
    element.dispatchEvent(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }),
    );
  });
}

await describe("Rating", async () => {
  await it("supports click selection and half-star keyboard stepping", () => {
    const observed: number[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Rating, {
          defaultValue: 2,
          max: 5,
          allowHalf: true,
          ariaLabel: "Product rating",
          testId: "product-rating",
          onChange: (value: number) => {
            observed.push(value);
          },
        }),
      ),
    );

    try {
      const root = view.getByTestId("product-rating");
      assert.equal(root.getAttribute("role"), "slider");
      assert.equal(root.getAttribute("aria-valuenow"), "2");

      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(root.getAttribute("aria-valuenow"), "2.5");

      const star4 = view.getByTestId("product-rating-star-4");
      act(() => {
        star4.click();
      });
      assert.equal(root.getAttribute("aria-valuenow"), "4");
      assert.deepEqual(observed, [2.5, 4]);
    } finally {
      view.unmount();
    }
  });

  await it("does not mutate when readOnly", () => {
    const observed: number[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(Rating, {
          defaultValue: 3,
          readOnly: true,
          testId: "readonly-rating",
          onChange: (value: number) => {
            observed.push(value);
          },
        }),
      ),
    );

    try {
      const root = view.getByTestId("readonly-rating");
      act(() => {
        root.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(root.getAttribute("aria-valuenow"), "3");
      assert.deepEqual(observed, []);
    } finally {
      view.unmount();
    }
  });

  await it("renders accessible rating in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Rating, { value: 4, max: 5, ariaLabel: "Score" }),
      ),
    );
    assert.ok(html.includes('aria-valuenow="4"'));
    assert.ok(html.includes('aria-valuemax="5"'));
    assert.ok(html.includes('aria-label="Score"'));
  });

  await it("does not swallow the star press that follows a scrub gesture", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const observed: number[] = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Rating, {
          allowHalf: true,
          defaultValue: 1,
          max: 5,
          ariaLabel: "Scrub rating",
          testId: "scrub-rating",
          onChange: (value: number) => {
            observed.push(value);
          },
        }),
      ),
    );

    try {
      const root = view.getByTestId("scrub-rating");
      const star2 = view.getByTestId("scrub-rating-star-2");
      const star4 = view.getByTestId("scrub-rating-star-4");
      // Scrub that ends without a click (touch drag).
      firePointer(star2, "pointerdown", 0);
      firePointer(star2, "pointermove", 40);
      firePointer(star2, "pointerup", 40);

      firePointer(star4, "pointerdown", 0);
      firePointer(star4, "pointerup", 0);
      act(() => {
        star4.click();
      });
      assert.equal(root.getAttribute("aria-valuenow"), "4");
      assert.equal(observed.at(-1), 4);

      // A screen reader clicks without a pointer, and means the star that it names.
      firePointer(star2, "pointerdown", 0);
      firePointer(star2, "pointermove", 40);
      firePointer(star2, "pointerup", 40);
      act(() => {
        context.mock.timers.tick(1);
        view.getByTestId("scrub-rating-star-5").click();
      });
      assert.equal(root.getAttribute("aria-valuenow"), "5");
    } finally {
      view.unmount();
    }
  });

  await it("manages rating clamping, half-stars, and fill states via RatingModel and RatingController", () => {
    const observed: number[] = [];
    const model = new RatingModel({ initialValue: 2, max: 5, allowHalf: true });
    const controller = new RatingController(model);
    controller.syncOptions({
      controlled: false,
      max: 5,
      allowHalf: true,
      readOnly: false,
      disabled: false,
      onChange: (value) => {
        observed.push(value);
      },
    });

    controller.commitValue(3.5);
    assert.equal(controller.getState().value, 3.5);
    assert.equal(RatingController.resolveFillState(3.5, 4, true), "half");
    assert.equal(RatingController.resolveFillState(3.5, 3, true), "full");
    assert.equal(RatingController.resolveFillState(3.5, 5, true), "empty");
    assert.deepEqual(observed, [3.5]);
  });
});
