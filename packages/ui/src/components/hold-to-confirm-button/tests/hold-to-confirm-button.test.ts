import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  HoldToConfirmButton,
  buildRadialArcPath,
} from "../../../../dist/components/hold-to-confirm-button/index.js";

await describe("HoldToConfirmButton", async () => {
  await it("cancels on early release and confirms after holding full duration", async () => {
    let confirmedCount = 0;
    let cancelledCount = 0;

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          HoldToConfirmButton,
          {
            durationMs: 60,
            progressStyle: "linear",
            confirmedLabel: "Deleted",
            testId: "hold-delete",
            onConfirm: () => {
              confirmedCount += 1;
            },
            onCancel: () => {
              cancelledCount += 1;
            },
          },
          "Hold to delete",
        ),
      ),
    );

    try {
      const btn = tree.getByTestId("hold-delete");

      dispatchPointer(btn, "pointerdown");
      dispatchPointer(btn, "pointerup");
      assert.equal(cancelledCount, 1);
      assert.equal(confirmedCount, 0);

      dispatchKey(btn, "Enter");
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 110);
        });
      });

      assert.equal(confirmedCount, 1);
      assert.ok(btn.textContent.includes("Deleted"));
    } finally {
      tree.unmount();
    }
  });

  await it("builds radial arc paths and renders radial progress in SSR", () => {
    assert.equal(buildRadialArcPath(0, 8, 10), "");
    assert.ok(buildRadialArcPath(0.5, 8, 10).startsWith("M 10 2 A 8 8"));
    assert.ok(buildRadialArcPath(1, 8, 10).endsWith("Z"));

    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(
          HoldToConfirmButton,
          { progressStyle: "radial", onConfirm: () => {} },
          "Confirm wipe",
        ),
      ),
    );
    assert.ok(html.includes("Confirm wipe"));
  });
  await it("confirms once per physical key press even while the key auto-repeats", async () => {
    let confirmedCount = 0;
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          HoldToConfirmButton,
          {
            durationMs: 40,
            testId: "hold-repeat",
            onConfirm: () => {
              confirmedCount += 1;
            },
          },
          "Hold to delete",
        ),
      ),
    );

    try {
      const btn = tree.getByTestId("hold-repeat");
      dispatchKey(btn, "Enter");
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 90);
        });
      });
      assert.equal(confirmedCount, 1);

      dispatchKey(btn, "Enter");
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 90);
        });
      });
      assert.equal(confirmedCount, 1);
    } finally {
      tree.unmount();
    }
  });
});
