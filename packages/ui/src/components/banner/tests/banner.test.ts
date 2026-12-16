import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Banner } from "../../../../dist/components/banner/index.js";

await describe("Banner", async () => {
  await it("renders full-width status bar, triggers action, and dismisses cleanly", () => {
    let actions = 0;
    let dismissed = 0;
    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Banner, {
          testId: "status-banner",
          title: "Scheduled maintenance",
          description: "Read-only mode starts at 02:00 UTC.",
          tone: "warning",
          actionLabel: "Details",
          dismissible: true,
          onAction: () => {
            actions += 1;
          },
          onDismiss: () => {
            dismissed += 1;
          },
        }),
      ),
    );

    try {
      const banner = view.getByTestId("status-banner");
      assert.equal(banner.getAttribute("role"), "status");
      assert.ok(banner.textContent.includes("Scheduled maintenance"));

      // Pressing a control must not capture the pointer on the swipeable banner: capture
      // retargets the browser's click away from the button.
      let captures = 0;
      Object.defineProperty(banner, "setPointerCapture", {
        configurable: true,
        value: (): void => {
          captures += 1;
        },
      });
      dispatchPointer(view.getByTestId("status-banner-dismiss"), "pointerdown");
      dispatchPointer(view.getByTestId("status-banner-action"), "pointerdown");
      assert.equal(captures, 0);

      act(() => {
        view.getByTestId("status-banner-action").click();
      });
      assert.equal(actions, 1);

      act(() => {
        view.getByTestId("status-banner-dismiss").click();
      });
      assert.equal(dismissed, 1);
      assert.equal(view.container.querySelector('[data-testid="status-banner"]'), null);
    } finally {
      view.unmount();
    }
  });

  await it("renders SSR markup with role=status", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Banner, { title: "System operational", tone: "success" }),
      ),
    );
    assert.ok(html.includes('role="status"'));
    assert.ok(html.includes("System operational"));
  });
});
