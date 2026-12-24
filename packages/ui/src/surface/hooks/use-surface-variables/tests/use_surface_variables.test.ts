import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { SurfaceFrame, VolouxProvider } from "@voloux/ui/surface";

import { useSurfaceVariables } from "../../../../../dist/surface/hooks/use-surface-variables/index.js";

import type { ReactElement } from "react";

function readVariables(
  wrap: (probe: ReactElement) => ReactElement,
): Readonly<Record<string, string>> | undefined {
  let variables: Readonly<Record<string, string>> | undefined;
  function useProbe(): ReactElement {
    variables = useSurfaceVariables();
    return createElement("span", null, "probe");
  }
  DomTestController.renderWeb(wrap(createElement(useProbe))).unmount();
  return variables;
}

await describe("useSurfaceVariables", async () => {
  await it("returns what the nearest surface publishes on the web", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" }, scheme: "light" },
        createElement(SurfaceFrame, { testID: "card", tier: "raised" }, "Card"),
      ),
    );
    const published = tree.getByTestId("card").style;
    const expected = [
      "--vx-backdrop",
      "--vx-fill-subtle",
      "--vx-fill-medium",
      "--vx-fill-strong",
      "--vx-fill-brand-subtle",
      "--vx-fill-brand-medium",
      "--vx-fill-brand-strong",
    ].map((name) => [name, published.getPropertyValue(name)] as const);
    tree.unmount();

    const variables = readVariables((probe) =>
      createElement(
        VolouxProvider,
        { config: { preset: "flat" }, scheme: "light" },
        createElement(SurfaceFrame, { tier: "raised" }, probe),
      ),
    );
    for (const [name, value] of expected) {
      assert.notEqual(value, "", name);
      assert.equal(variables?.[name], value, name);
    }
  });

  await it("describes the page outside of any surface and nothing outside of a provider", () => {
    const page = readVariables((probe) =>
      createElement(
        VolouxProvider,
        { config: { color: { canvas: { light: "#fafafa" } } }, scheme: "light" },
        probe,
      ),
    );
    assert.equal(page?.["--vx-backdrop"], "#fafafa");
    assert.deepEqual(
      readVariables((probe) => probe),
      {},
    );
  });
});
