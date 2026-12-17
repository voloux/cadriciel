import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useEffect } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useBreakpoint } from "../../../../../dist/surface/hooks/use-breakpoint/index.web.js";

import type { ReactElement } from "react";

import type { BreakpointState } from "../../../../../dist/surface/index.web.js";

function setViewportWidth(nextWidth: number): void {
  Object.defineProperty(globalThis.window, "innerWidth", {
    configurable: true,
    writable: true,
    value: nextWidth,
  });
  act(() => {
    globalThis.window.dispatchEvent(new Event("resize"));
  });
}

function useBreakpointReader(props: {
  readonly onCapture: (state: BreakpointState) => void;
}): ReactElement {
  const state = useBreakpoint();
  useEffect(() => {
    props.onCapture(state);
  }, [props, state]);
  return createElement("span", null, state.current);
}

function useSsrBreakpointReader(): ReactElement {
  const bp = useBreakpoint();
  return createElement("span", null, `${bp.current}:${bp.width}`);
}

await describe("useBreakpoint", async () => {
  await it("tracks viewport breakpoints via useBreakpoint and updates on resize", () => {
    const captured: { state: BreakpointState | null } = { state: null };

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "light" },
        createElement(useBreakpointReader, {
          onCapture: (state: BreakpointState): void => {
            captured.state = state;
          },
        }),
      ),
    );

    const originalWidth = globalThis.window.innerWidth;
    try {
      setViewportWidth(500);
      assert.ok(captured.state !== null);
      assert.equal(captured.state.width, 500);
      assert.equal(captured.state.current, "base");
      assert.equal(captured.state.isAbove("base"), true);
      assert.equal(captured.state.isAbove("sm"), false);
      assert.equal(captured.state.isBelow("sm"), true);

      setViewportWidth(800);
      assert.equal(captured.state.current, "md");
      assert.equal(captured.state.isAbove("md"), true);
      assert.equal(captured.state.isAbove("lg"), false);
      assert.equal(captured.state.isBelow("lg"), true);

      setViewportWidth(1400);
      assert.equal(captured.state.current, "xl");
      assert.equal(captured.state.isAbove("xl"), true);
      assert.equal(captured.state.isBelow("xxl"), true);
    } finally {
      Object.defineProperty(globalThis.window, "innerWidth", {
        configurable: true,
        writable: true,
        value: originalWidth,
      });
      tree.unmount();
    }
  });

  await it("returns base breakpoint at width 0 during SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(useSsrBreakpointReader),
      ),
    );
    assert.ok(html.includes("base:0"));
  });
});
