import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useFloatingPosition } from "../../../../dist/hooks/use-floating-position/index.js";

import type { VolouxConfig } from "@voloux/ui/config";
import type { FloatingPlacement } from "@voloux/ui/core";

type FloatingPositionSnapshot = ReturnType<typeof useFloatingPosition>;

function createTestConfig(overrides: Partial<VolouxConfig> = {}): VolouxConfig {
  return {
    version: "1.0",
    preset: "flat",
    palette: { brand: "#2563eb", neutral: "#64748b" },
    typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
    geometry: { spacingUnit: 4, radiusBase: 8 },
    ...overrides,
  };
}

function useFloatingProbe(props: {
  readonly open: boolean;
  readonly placement?: FloatingPlacement | undefined;
  readonly direction?: "ltr" | "rtl" | undefined;
  readonly anchorName?: string | undefined;
  readonly onCapture: (result: FloatingPositionSnapshot) => void;
}): null {
  const result = useFloatingPosition({
    open: props.open,
    anchorRect: { x: 100, y: 100, width: 80, height: 32 },
    floatingRect: { x: 0, y: 0, width: 160, height: 40 },
    placement: props.placement ?? "bottom-start",
    direction: props.direction,
    anchorName: props.anchorName,
    offset: 8,
    padding: 8,
  });
  props.onCapture(result);
  return null;
}

function readHeightLimit(options: {
  readonly anchorY: number;
  readonly height: number;
  readonly coversAnchor?: boolean;
}): FloatingPositionSnapshot {
  const captured: FloatingPositionSnapshot[] = [];
  const tree = DomTestController.renderWeb(
    createElement(useHeightLimitProbe, {
      ...options,
      onCapture: (result: FloatingPositionSnapshot) => {
        captured.push(result);
      },
    }),
  );
  tree.unmount();
  const latest = captured.at(-1);
  assert.ok(latest !== undefined);
  return latest;
}

function useHeightLimitProbe(props: {
  readonly anchorY: number;
  readonly height: number;
  readonly coversAnchor?: boolean;
  readonly onCapture: (result: FloatingPositionSnapshot) => void;
}): null {
  const result = useFloatingPosition({
    open: true,
    anchorRect: { x: 100, y: props.anchorY, width: 80, height: 32 },
    floatingRect: { x: 0, y: 0, width: 160, height: props.height },
    placement: "bottom-start",
    coversAnchor: props.coversAnchor,
  });
  props.onCapture(result);
  return null;
}

function useUnmeasuredProbe(props: {
  readonly onCapture: (result: FloatingPositionSnapshot) => void;
}): null {
  const result = useFloatingPosition({
    open: true,
    anchorRect: null,
    floatingRect: { x: 0, y: 0, width: 160, height: 40 },
    placement: "bottom-start",
  });
  props.onCapture(result);
  return null;
}

await describe("useFloatingPosition", async () => {
  await it("computes coordinates when open and returns neutral coordinates when initially closed", () => {
    const captured: FloatingPositionSnapshot[] = [];
    const onCapture = (result: FloatingPositionSnapshot): void => {
      captured.push(result);
    };

    const view = DomTestController.renderWeb(
      createElement(useFloatingProbe, { open: false, onCapture }),
    );
    try {
      const closedResult = captured.at(-1);
      assert.ok(closedResult !== undefined);
      assert.equal(closedResult.x, 0);
      assert.equal(closedResult.y, 0);
      assert.equal(closedResult.placement, "bottom-start");
      assert.equal(closedResult.side, "bottom");
      assert.equal(closedResult.align, "start");

      view.rerender(createElement(useFloatingProbe, { open: true, onCapture }));
      const openResult = captured.at(-1);
      assert.ok(openResult !== undefined);
      assert.equal(openResult.x, 100);
      assert.equal(openResult.y, 140);
      assert.equal(openResult.placement, "bottom-start");
      assert.equal(openResult.side, "bottom");
      assert.equal(openResult.align, "start");
    } finally {
      view.unmount();
    }
  });

  await it("limits a popup to the room in the window and tells when it has to scroll", () => {
    // The window of the test DOM is 768px high.
    const short = readHeightLimit({ anchorY: 100, height: 200 });
    assert.equal(short.needsScroll, false);
    assert.equal(short.maxHeight, 768 - 132 - 16);

    const long = readHeightLimit({ anchorY: 100, height: 2000 });
    assert.equal(long.needsScroll, true);
    assert.equal(long.maxHeight, 768 - 132 - 16);

    // A context menu may cover the place that was pressed, and use the whole window.
    const menu = readHeightLimit({ anchorY: 400, height: 2000, coversAnchor: true });
    assert.equal(menu.maxHeight, 768 - 16);
    assert.equal(menu.needsScroll, true);
  });

  await it("waits for the anchor to be measured", () => {
    let latest: FloatingPositionSnapshot | undefined;
    const tree = DomTestController.renderWeb(
      createElement(useUnmeasuredProbe, {
        onCapture: (result) => {
          latest = result;
        },
      }),
    );
    try {
      assert.ok(latest !== undefined);
      assert.equal(latest.x, 0);
      assert.equal(latest.side, "bottom");
      assert.equal(latest.needsScroll, false);
    } finally {
      tree.unmount();
    }
  });

  await it("preserves the last open x/y/side/align during exit transitions when open flips true to false", () => {
    let latest: FloatingPositionSnapshot | undefined;
    const onCapture = (result: FloatingPositionSnapshot): void => {
      latest = result;
    };

    const view = DomTestController.renderWeb(
      createElement(useFloatingProbe, { open: true, placement: "bottom-start", onCapture }),
    );
    try {
      assert.ok(latest !== undefined);
      const openX = latest.x;
      const openY = latest.y;
      const openSide = latest.side;
      const openAlign = latest.align;

      assert.equal(openX, 100);
      assert.equal(openY, 140);
      assert.equal(openSide, "bottom");
      assert.equal(openAlign, "start");

      // Flip open from true -> false: must retain last open geometry instead of jumping to (0, 0)
      view.rerender(
        createElement(useFloatingProbe, { open: false, placement: "bottom-start", onCapture }),
      );
      assert.equal(latest.x, openX);
      assert.equal(latest.y, openY);
      assert.equal(latest.side, openSide);
      assert.equal(latest.align, openAlign);
      assert.equal(latest.floatingDataAttributes["data-side"], openSide);
      assert.equal(latest.floatingDataAttributes["data-align"], openAlign);
      assert.equal(latest.floatingCssVars["--anchor-width"], "80px");
    } finally {
      view.unmount();
    }
  });

  await it("emits CSS anchor styles in hybrid mode and suppresses them in js-only mode", () => {
    let latest: FloatingPositionSnapshot | undefined;
    const onCapture = (result: FloatingPositionSnapshot): void => {
      latest = result;
    };

    const hybridConfig = createTestConfig({ layout: { anchorPositioning: "hybrid" } });
    const jsOnlyConfig = createTestConfig({ layout: { anchorPositioning: "js-only" } });

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: hybridConfig },
        createElement(useFloatingProbe, { open: true, anchorName: "popover-trigger", onCapture }),
      ),
    );
    try {
      assert.ok(latest !== undefined);
      assert.deepEqual(latest.anchorStyle, { anchorName: "--popover-trigger" });
      assert.deepEqual(latest.floatingAnchorStyle, {
        positionAnchor: "--popover-trigger",
        positionTryFallbacks: "flip-block, flip-inline",
      });

      // Pre-prefixed anchor name is not double-prefixed
      view.rerender(
        createElement(
          VolouxProvider,
          { config: hybridConfig },
          createElement(useFloatingProbe, { open: true, anchorName: "--custom-anchor", onCapture }),
        ),
      );
      assert.deepEqual(latest.anchorStyle, { anchorName: "--custom-anchor" });
      assert.deepEqual(latest.floatingAnchorStyle, {
        positionAnchor: "--custom-anchor",
        positionTryFallbacks: "flip-block, flip-inline",
      });

      // Without anchorName, CSS anchor styles are omitted even in hybrid mode
      view.rerender(
        createElement(
          VolouxProvider,
          { config: hybridConfig },
          createElement(useFloatingProbe, { open: true, onCapture }),
        ),
      );
      assert.equal(latest.anchorStyle, undefined);
      assert.equal(latest.floatingAnchorStyle, undefined);

      // In js-only mode, CSS anchor styles are suppressed even when anchorName is provided
      view.rerender(
        createElement(
          VolouxProvider,
          { config: jsOnlyConfig },
          createElement(useFloatingProbe, { open: true, anchorName: "popover-trigger", onCapture }),
        ),
      );
      assert.equal(latest.anchorStyle, undefined);
      assert.equal(latest.floatingAnchorStyle, undefined);
      // JS coordinates still compute normally
      assert.equal(latest.x, 100);
      assert.equal(latest.y, 140);
    } finally {
      view.unmount();
    }
  });

  await it("resolves logical start/end fallback sides according to direction when closed", () => {
    let latest: FloatingPositionSnapshot | undefined;
    const onCapture = (result: FloatingPositionSnapshot): void => {
      latest = result;
    };

    const view = DomTestController.renderWeb(
      createElement(useFloatingProbe, {
        open: false,
        placement: "start-end",
        direction: "ltr",
        onCapture,
      }),
    );
    try {
      assert.ok(latest !== undefined);
      assert.equal(latest.side, "left");
      assert.equal(latest.align, "end");

      view.rerender(
        createElement(useFloatingProbe, {
          open: false,
          placement: "start-end",
          direction: "rtl",
          onCapture,
        }),
      );
      assert.equal(latest.side, "right");
      assert.equal(latest.align, "end");
    } finally {
      view.unmount();
    }
  });
});
