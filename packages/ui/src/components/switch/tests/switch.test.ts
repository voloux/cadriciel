import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  Switch,
  SwitchController,
  SwitchMetricsStyleResolver,
  SwitchModel,
} from "../../../../dist/components/switch/index.js";

function firePointer(element: Element, type: string, clientX: number, clientY = 0): void {
  act(() => {
    element.dispatchEvent(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }),
    );
  });
}

function metricsFor(width: number): ReturnType<typeof SwitchMetricsStyleResolver.resolve> {
  const config = ConfigController.resolve({ preset: "flat", surface: { border: { width } } });
  return SwitchMetricsStyleResolver.resolve({
    tokens: TokenCompilerController.compile(config),
    size: "md",
  });
}

await describe("Switch", async () => {
  await it("toggles uncontrolled switch state and updates aria-checked", () => {
    const observed: boolean[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Switch, {
          defaultChecked: false,
          label: "Dark mode",
          size: "md",
          testId: "dark-mode-switch",
          onCheckedChange: (next: boolean) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const toggle = tree.getByTestId("dark-mode-switch");
      assert.equal(toggle.getAttribute("role"), "switch");
      assert.equal(toggle.getAttribute("aria-checked"), "false");

      act(() => {
        toggle.click();
      });
      assert.equal(toggle.getAttribute("aria-checked"), "true");

      act(() => {
        toggle.click();
      });
      assert.equal(toggle.getAttribute("aria-checked"), "false");
      assert.deepEqual(observed, [true, false]);
    } finally {
      tree.unmount();
    }
  });

  await it("prevents toggling while loading", () => {
    const observed: boolean[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Switch, {
          checked: false,
          loading: true,
          label: "Syncing",
          testId: "loading-switch",
          onCheckedChange: (next: boolean) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const toggle = tree.getByTestId("loading-switch");
      act(() => {
        toggle.click();
      });
      assert.equal(observed.length, 0);
      assert.equal(toggle.getAttribute("aria-checked"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("renders checked switch in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(Switch, { checked: true, label: "Airplane mode", size: "lg" }),
      ),
    );
    assert.ok(html.includes('role="switch"'));
    assert.ok(html.includes('aria-checked="true"'));
    assert.ok(html.includes("Airplane mode"));
  });

  await it("inverts thumb translateX direction in RTL mode", () => {
    const ltrHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "ltr" } } },
        createElement(Switch, { checked: true, label: "LTR switch", size: "md" }),
      ),
    );
    const rtlHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "rtl" } } },
        createElement(Switch, { checked: true, label: "RTL switch", size: "md" }),
      ),
    );
    assert.ok(!ltrHtml.includes("translate3d(-"));
    assert.ok(ltrHtml.includes("translate3d("));
    assert.ok(rtlHtml.includes("translate3d(-"));
  });

  await it("honors config.defaults.switch.shape for pill, rounded, and sharp track and thumb radii", () => {
    const cases: ReadonlyArray<{
      readonly shape: "pill" | "rounded" | "sharp";
      readonly expectedTrackRadius: string;
      readonly expectedThumbRadius: string;
    }> = [
      { shape: "pill", expectedTrackRadius: "9999", expectedThumbRadius: "9999px" },
      { shape: "rounded", expectedTrackRadius: "8", expectedThumbRadius: "5px" },
      { shape: "sharp", expectedTrackRadius: "0", expectedThumbRadius: "0px" },
    ];

    for (const entry of cases) {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated", defaults: { switch: { shape: entry.shape } } } },
          createElement(Switch, {
            checked: true,
            label: `${entry.shape} switch`,
            testId: `switch-${entry.shape}`,
          }),
        ),
      );
      try {
        const root = tree.getByTestId(`switch-${entry.shape}`);
        const track = root.querySelector("[data-vx-radius]");
        assert.ok(track instanceof HTMLElement, `Expected track for ${entry.shape}`);
        assert.equal(track.getAttribute("data-vx-radius"), entry.expectedTrackRadius);
        const thumb = track.firstElementChild;
        assert.ok(thumb instanceof HTMLElement, `Expected thumb for ${entry.shape}`);
        assert.equal(thumb.style.borderRadius, entry.expectedThumbRadius);
      } finally {
        tree.unmount();
      }
    }
  });

  await it("ignores the click that ends a drag of its thumb, but no press after it", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const observed: boolean[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Switch, {
          defaultChecked: false,
          ariaLabel: "Notifications",
          testId: "drag-switch",
          onCheckedChange: (next: boolean) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const toggle = tree.getByTestId("drag-switch");
      const track = toggle.firstElementChild;
      assert.ok(track !== null);

      firePointer(track, "pointerdown", 0);
      firePointer(track, "pointermove", 60);
      firePointer(track, "pointerup", 60);
      act(() => {
        toggle.click();
      });
      assert.deepEqual(observed.splice(0), [true]);

      // Not every drag ends with a click.
      firePointer(track, "pointerdown", 60);
      firePointer(track, "pointermove", 0);
      firePointer(track, "pointerup", 0);
      assert.deepEqual(observed.splice(0), [false]);
      act(() => {
        context.mock.timers.tick(1);
      });

      // A screen reader clicks without a pointer.
      act(() => {
        toggle.click();
      });
      DomTestController.dispatchKey(toggle, "Enter");
      assert.deepEqual(observed, [true, false]);
    } finally {
      tree.unmount();
    }
  });

  await it("manages checked state and drag progress via SwitchModel and SwitchController", () => {
    const observed: boolean[] = [];
    const model = new SwitchModel(false, false);
    const controller = new SwitchController(model);
    controller.syncOptions({
      controlled: false,
      onCheckedChange: (next) => {
        observed.push(next);
      },
    });

    assert.equal(controller.deriveSurfaceState(), "rest");
    controller.handlePress();
    assert.equal(controller.getState().checked, true);
    assert.equal(controller.deriveSurfaceState(), "selected");
    assert.deepEqual(observed, [true]);
    assert.equal(SwitchController.resolveTranslateSign("rtl"), -1);
    assert.equal(typeof SwitchMetricsStyleResolver.resolve, "function");
  });

  await it("keeps the thumb inside a track with a thick border", () => {
    for (const width of [0, 1, 2, 3, 16]) {
      const metrics = metricsFor(width);
      const edge = metrics.trackBorderWidth + metrics.trackPadding;
      assert.ok(metrics.trackBorderWidth >= 1);
      assert.ok(metrics.thumbSize >= metrics.trackHeight / 3);
      assert.equal(metrics.thumbSize + edge * 2, metrics.trackHeight);
      assert.equal(metrics.translateDistance + metrics.thumbSize + edge * 2, metrics.trackWidth);
    }
    assert.equal(metricsFor(2).trackBorderWidth, 2);
    assert.equal(metricsFor(2).thumbSize, metricsFor(1).thumbSize - 2);
  });

  await it("puts the first line of its label on the middle of the track", () => {
    for (const description of [undefined, "You can change this later"]) {
      const view = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(Switch, {
            label: "Send me the news of this shop",
            description,
            size: "lg",
            testId: "news",
          }),
        ),
      );
      try {
        const row = view.getByTestId("news");
        assert.equal(row.style.alignItems, "flex-start");
        const parts = [...row.querySelectorAll<HTMLElement>("*")];
        const track = parts.find((part) => part.style.height !== "");
        const label = parts.find((part) => part.style.lineHeight !== "");
        const trackHeight = Number.parseFloat(track?.style.height ?? "");
        const lineHeight = Number.parseFloat(label?.style.lineHeight ?? "");
        const offset = Number.parseFloat(label?.parentElement?.style.marginTop ?? "");
        assert.ok(trackHeight > lineHeight, `${String(trackHeight)} ${String(lineHeight)}`);
        assert.equal(offset + lineHeight / 2, trackHeight / 2);
      } finally {
        view.unmount();
      }
    }
  });

  await it("allows per-instance shape prop to override config.defaults.switch.shape", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { switch: { shape: "pill" } } } },
        createElement(Switch, { ariaLabel: "Mode", shape: "sharp" }),
      ),
    );
    assert.ok(html.includes('data-vx-radius="0"'));
  });
});
