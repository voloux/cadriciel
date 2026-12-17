import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, useEffect } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useVolouxContext } from "../../../../../dist/surface/hooks/use-voloux-context/index.js";

import type { ReactElement } from "react";

import type { VolouxContextValue } from "../../../../../dist/surface/index.web.js";

function useContextReader(props: {
  readonly onCapture: (ctx: VolouxContextValue) => void;
}): ReactElement {
  const ctx = useVolouxContext();
  useEffect(() => {
    props.onCapture(ctx);
  }, [props, ctx]);
  return createElement("span", null, ctx.scheme);
}

function useOrphanContextReader(): ReactElement {
  useVolouxContext();
  return createElement("span", null, "orphan");
}

await describe("useVolouxContext", async () => {
  await it("exposes the full VolouxContextValue inside VolouxProvider", () => {
    const captured: { value: VolouxContextValue | null } = { value: null };

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: { preset: "liquid-glass", layout: { direction: "rtl" } },
          scheme: "dark",
          reducedTransparency: true,
        },
        createElement(useContextReader, {
          onCapture: (ctx: VolouxContextValue): void => {
            captured.value = ctx;
          },
        }),
      ),
    );

    try {
      assert.ok(captured.value !== null);
      assert.equal(captured.value.config.preset, "liquid-glass");
      assert.equal(captured.value.scheme, "dark");
      assert.equal(captured.value.activeTokens, captured.value.tokens.dark);
      assert.equal(captured.value.reducedTransparency, true);
      assert.equal(captured.value.direction, "rtl");
      assert.equal(typeof captured.value.prefersContrastMore, "boolean");
      assert.equal(typeof captured.value.setScheme, "function");
    } finally {
      tree.unmount();
    }
  });

  await it("throws a descriptive error when called outside VolouxProvider", () => {
    assert.throws(() => {
      DomTestController.renderSsr(createElement(useOrphanContextReader));
    }, /useVolouxContext must be used inside a <VolouxProvider>/);
  });
});
