import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Rating } from "../../../../dist/components/rating/index.js";

await describe("Rating", async () => {
  await it("supports click selection and half-star keyboard stepping", () => {
    const observed: number[] = [];

    const view = renderWeb(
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

    const view = renderWeb(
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
    const html = renderSsr(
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
});
