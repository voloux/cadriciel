import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, useEffect } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useVolouxConfig } from "../../../../../dist/surface/hooks/use-voloux-config/index.js";

import type { ReactElement } from "react";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";

function useConfigReader(props: {
  readonly onCapture: (config: ResolvedVolouxConfig) => void;
}): ReactElement {
  const config = useVolouxConfig();
  useEffect(() => {
    props.onCapture(config);
  }, [props, config]);
  return createElement("span", null, config.preset);
}

function useOrphanConfigReader(): ReactElement {
  useVolouxConfig();
  return createElement("span", null, "orphan");
}

await describe("useVolouxConfig", async () => {
  await it("returns the resolved config from the nearest VolouxProvider", () => {
    const captured: { value: ResolvedVolouxConfig | null } = { value: null };

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist", palette: { brand: "#E11D48" } }, scheme: "light" },
        createElement(useConfigReader, {
          onCapture: (config: ResolvedVolouxConfig): void => {
            captured.value = config;
          },
        }),
      ),
    );

    try {
      assert.ok(captured.value !== null);
      assert.equal(captured.value.preset, "brutalist");
      assert.equal(captured.value.palette.brand, "#E11D48");
      assert.equal(captured.value.geometry.radiusBase, 0);
    } finally {
      tree.unmount();
    }
  });

  await it("throws when called outside VolouxProvider", () => {
    assert.throws(() => {
      DomTestController.renderSsr(createElement(useOrphanConfigReader));
    }, /VolouxProvider/);
  });
});
