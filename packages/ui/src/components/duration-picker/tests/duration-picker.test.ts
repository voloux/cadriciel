import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { DurationPicker } from "../../../../dist/components/duration-picker/index.js";

await describe("DurationPicker", async () => {
  await it("supports carry-over arithmetic and formats accessible duration", () => {
    const changes: number[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DurationPicker, {
          defaultTotalSeconds: 59,
          testId: "dur",
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      assert.equal(tree.getByTestId("dur-summary").textContent, "59 seconds");

      act(() => {
        tree.getByTestId("dur-seconds-inc").click();
      });
      assert.equal(changes[0], 60);
      assert.equal(tree.getByTestId("dur-minutes").textContent, "01m");
      assert.equal(tree.getByTestId("dur-seconds").textContent, "00s");
      assert.equal(tree.getByTestId("dur-summary").textContent, "1 minute");

      act(() => {
        tree.getByTestId("dur-seconds-dec").click();
      });
      assert.equal(changes[1], 59);
      assert.equal(tree.getByTestId("dur-minutes").textContent, "00m");
      assert.equal(tree.getByTestId("dur-seconds").textContent, "59s");
    } finally {
      tree.unmount();
    }
  });

  await it("applies preset duration chips", () => {
    const changes: number[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DurationPicker, {
          defaultTotalSeconds: 0,
          testId: "preset-dur",
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("preset-dur-preset-15m").click();
      });
      assert.equal(changes[0], 900);
      assert.equal(tree.getByTestId("preset-dur-summary").textContent, "15 minutes");

      act(() => {
        tree.getByTestId("preset-dur-preset-1h").click();
      });
      assert.equal(changes[1], 3600);
      assert.equal(tree.getByTestId("preset-dur-summary").textContent, "1 hour");
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly during SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DurationPicker, { totalSeconds: 3665 }),
      ),
    );
    assert.ok(html.includes("1 hour, 1 minute, 5 seconds"));
  });

  await it("steps on click when hold-to-repeat scrubbing is disabled", () => {
    const changes: number[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", interaction: { scrubbing: { enabled: false } } } },
        createElement(DurationPicker, {
          defaultTotalSeconds: 10,
          testId: "noscrub-dur",
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      const increment = tree.getByTestId("noscrub-dur-seconds-inc");
      dispatchPointer(increment, "pointerdown");
      dispatchPointer(increment, "pointerup");
      act(() => {
        increment.click();
      });
      assert.deepEqual(changes, [11]);
    } finally {
      tree.unmount();
    }
  });
});
