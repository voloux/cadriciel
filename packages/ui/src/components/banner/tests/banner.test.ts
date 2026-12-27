import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Banner, BannerController, BannerModel } from "../../../../dist/components/banner/index.js";

await describe("Banner", async () => {
  await it("renders full-width status bar, triggers action, and dismisses cleanly", () => {
    let actions = 0;
    let dismissed = 0;
    const view = DomTestController.renderWeb(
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
      DomTestController.dispatchPointer(view.getByTestId("status-banner-dismiss"), "pointerdown");
      DomTestController.dispatchPointer(view.getByTestId("status-banner-action"), "pointerdown");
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

  await it("moves its action below a text that would get too narrow beside it", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Banner, {
          actionLabel: "Details",
          dismissible: true,
          testId: "banner",
          title: "Scheduled maintenance",
        }),
      ),
    );
    try {
      const row = view.getByTestId("banner-action").parentElement;
      const text = row?.querySelector<HTMLElement>(":scope > div");
      assert.equal(row?.style.flexWrap, "wrap");
      assert.equal(text?.style.flexBasis, "160px");
      assert.equal(text.textContent, "Scheduled maintenance");
      assert.ok(!row.contains(view.getByTestId("banner-dismiss")));
    } finally {
      view.unmount();
    }
  });

  await it("renders SSR markup with role=status", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Banner, { title: "System operational", tone: "success" }),
      ),
    );
    assert.ok(html.includes('role="status"'));
    assert.ok(html.includes("System operational"));
  });

  await it("tells the app once that it is dismissed, also when Enter is pressed twice", () => {
    let dismissed = 0;
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Banner, {
          title: "News",
          dismissible: true,
          testId: "news",
          onDismiss: () => {
            dismissed += 1;
          },
        }),
      ),
    );
    try {
      const button = view.getByTestId("news-dismiss");
      // It folds away for a moment, in which its button still has the focus.
      act(() => {
        button.click();
        button.click();
      });
      assert.equal(dismissed, 1);
    } finally {
      view.unmount();
    }
  });

  await it("tracks dismissal and control interaction states via BannerModel and BannerController", () => {
    const model = new BannerModel();
    const controller = new BannerController(model);

    assert.equal(BannerController.resolveBannerIcon("warning"), "exclamation-triangle");
    assert.equal(controller.getState().dismissed, false);

    controller.handleHoverIn("action");
    assert.equal(controller.getState().hoveredBtn, "action");
    controller.handleHoverOut("action");
    assert.equal(controller.getState().hoveredBtn, null);

    controller.dismiss();
    assert.equal(controller.getState().dismissed, true);
  });
});
