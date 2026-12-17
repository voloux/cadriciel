import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { SurfaceFrame, VolouxProvider } from "@voloux/ui/surface";

import { useConcentricRadius } from "../../../../../dist/surface/hooks/use-concentric-radius/index.js";

import type { ReactElement } from "react";

await describe("useConcentricRadius", async () => {
  await it("returns null outside SurfaceFrame and computes concentric inner radius with padding and floor", () => {
    let rootRadius: number | null = -1;
    let nestedDefault: number | null = -1;
    let nestedPadded: number | null = -1;
    let nestedFloored: number | null = -1;

    function useRootReader(): ReactElement {
      rootRadius = useConcentricRadius();
      return createElement("span", null, "root");
    }

    function useNestedReader(): ReactElement {
      nestedDefault = useConcentricRadius();
      nestedPadded = useConcentricRadius(4);
      nestedFloored = useConcentricRadius(24);
      return createElement("span", null, "nested");
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "light" },
        createElement(useRootReader),
        createElement(
          SurfaceFrame,
          { tier: "raised", emphasis: "soft", radius: 20, padding: 6 },
          createElement(useNestedReader),
        ),
      ),
    );

    try {
      assert.equal(rootRadius, null);
      assert.equal(nestedDefault, 14);
      assert.equal(nestedPadded, 10);
      assert.equal(nestedFloored, 4);
    } finally {
      tree.unmount();
    }
  });
});
