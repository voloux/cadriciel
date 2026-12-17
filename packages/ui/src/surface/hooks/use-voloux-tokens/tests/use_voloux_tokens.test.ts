import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, useEffect } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useVolouxTokens } from "../../../../../dist/surface/hooks/use-voloux-tokens/index.js";

import type { ReactElement } from "react";

import type { CompiledTokenSet } from "@voloux/ui/tokens";

function useTokensReader(props: {
  readonly onCapture: (tokens: CompiledTokenSet) => void;
}): ReactElement {
  const tokens = useVolouxTokens();
  useEffect(() => {
    props.onCapture(tokens);
  }, [props, tokens]);
  return createElement("span", null, tokens.light.canvas);
}

function useOrphanTokensReader(): ReactElement {
  useVolouxTokens();
  return createElement("span", null, "orphan");
}

await describe("useVolouxTokens", async () => {
  await it("returns compiled light/dark tokens and radii matching the provider config", () => {
    const captured: { value: CompiledTokenSet | null } = { value: null };

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: { preset: "elevated", color: { canvas: { light: "#FBF7F4", dark: "#121212" } } },
          scheme: "light",
        },
        createElement(useTokensReader, {
          onCapture: (tokens: CompiledTokenSet): void => {
            captured.value = tokens;
          },
        }),
      ),
    );

    try {
      assert.ok(captured.value !== null);
      assert.equal(captured.value.light.canvas, "#fbf7f4");
      assert.equal(captured.value.dark.canvas, "#121212");
      assert.ok(captured.value.radii.md >= 0);
      assert.equal(captured.value.config.preset, "elevated");
    } finally {
      tree.unmount();
    }
  });

  await it("throws when called outside VolouxProvider", () => {
    assert.throws(() => {
      DomTestController.renderSsr(createElement(useOrphanTokensReader));
    }, /VolouxProvider/);
  });
});
