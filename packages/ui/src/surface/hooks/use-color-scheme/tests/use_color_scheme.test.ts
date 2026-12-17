import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider, useVolouxContext } from "@voloux/ui/surface";

import { useColorScheme } from "../../../../../dist/surface/hooks/use-color-scheme/index.js";

import type { ReactElement } from "react";

await describe("useColorScheme", async () => {
  await it("returns the active provider color scheme and updates when setScheme toggles it", () => {
    let setSchemeRef: ((next: "system" | "light" | "dark") => void) | null = null;
    let latestScheme: "light" | "dark" | null = null;

    function useSchemeReader(): ReactElement {
      const scheme = useColorScheme();
      const { setScheme } = useVolouxContext();
      latestScheme = scheme;
      setSchemeRef = setScheme;
      return createElement("span", { "data-testid": "scheme-label" }, scheme);
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "dark" },
        createElement(useSchemeReader),
      ),
    );

    try {
      assert.equal(latestScheme, "dark");
      assert.equal(tree.getByTestId("scheme-label").textContent, "dark");

      act(() => {
        setSchemeRef?.("light");
      });
      assert.equal(latestScheme, "light");
      assert.equal(tree.getByTestId("scheme-label").textContent, "light");
    } finally {
      tree.unmount();
    }
  });
});
