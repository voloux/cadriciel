import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ThemeController } from "@voloux/ui/surface";

import { useProviderTheme } from "../../../../../dist/surface/hooks/use-provider-theme/index.js";

import type { ReactElement } from "react";

import type { PartialVolouxConfig } from "@voloux/ui/config";

import type { ProviderTheme, VolouxContextValue } from "../../../../../dist/surface/index.web.js";

await describe("useProviderTheme", async () => {
  await it("memoizes structurally across equivalent config literals and supports contrast elevation", () => {
    const snapshots: ProviderTheme[] = [];

    function useThemeHarness(props: {
      readonly config: PartialVolouxConfig | undefined;
      readonly parent: VolouxContextValue | null;
      readonly prefersContrastMore: boolean;
    }): ReactElement {
      const resolved = useProviderTheme(props.config, props.parent, props.prefersContrastMore);
      snapshots.push(resolved);
      return createElement("span", null, resolved.config.color.contrast);
    }

    const tree = DomTestController.renderWeb(
      createElement(useThemeHarness, {
        config: { preset: "elevated", color: { respectSystemContrast: true } },
        parent: null,
        prefersContrastMore: false,
      }),
    );

    try {
      assert.equal(snapshots.length, 1);
      const first = snapshots[0];
      assert.ok(first !== undefined);
      assert.equal(first.config.color.contrast, "standard");

      // Re-rendering with a new object reference with identical keys/values reuses compiled tokens.
      tree.rerender(
        createElement(useThemeHarness, {
          config: { preset: "elevated", color: { respectSystemContrast: true } },
          parent: null,
          prefersContrastMore: false,
        }),
      );
      const second = snapshots[1];
      assert.ok(second !== undefined);
      assert.equal(second.tokens, first.tokens);

      // Enabling prefersContrastMore elevates contrast and recompiles tokens.
      tree.rerender(
        createElement(useThemeHarness, {
          config: { preset: "elevated", color: { respectSystemContrast: true } },
          parent: null,
          prefersContrastMore: true,
        }),
      );
      const third = snapshots[2];
      assert.ok(third !== undefined);
      assert.equal(third.config.color.contrast, "high");
      assert.notEqual(third.tokens, first.tokens);

      // Inheriting parent tokens when config is undefined reuses parent token reference.
      const baseParent = ThemeController.resolveTheme(
        JSON.stringify({ preset: "flat" }),
        null,
        null,
        null,
        false,
      );
      const parentCtx: VolouxContextValue = {
        config: baseParent.config,
        sourceConfig: baseParent.sourceConfig,
        tokens: baseParent.tokens,
        scheme: "light",
        activeTokens: baseParent.tokens.light,
        reducedTransparency: false,
        direction: "ltr",
        prefersContrastMore: false,
        setScheme: (): void => undefined,
      };
      tree.rerender(
        createElement(useThemeHarness, {
          config: undefined,
          parent: parentCtx,
          prefersContrastMore: false,
        }),
      );
      const fourth = snapshots[3];
      assert.ok(fourth !== undefined);
      assert.equal(fourth.tokens, baseParent.tokens);
    } finally {
      tree.unmount();
    }
  });
});
