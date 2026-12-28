import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { PortalPrimitive } from "@voloux/ui/primitives";
import {
  SurfaceContentController,
  SurfaceFrame,
  SurfaceRecipeController,
  ThemeController,
  VolouxProvider,
  useVolouxContext,
} from "@voloux/ui/surface";
import { ColorSpaceController, ContrastGuardModel } from "@voloux/ui/tokens";

import { useSurfaceContent } from "../../../../../dist/surface/hooks/use-surface-content/index.js";

import type { ReactElement, ReactNode } from "react";

import type { PartialVolouxConfig } from "@voloux/ui/config";
import type { SurfaceContentInput, VolouxContextValue } from "@voloux/ui/surface";

function renderInProvider(
  scheme: "light" | "dark",
  children: ReactNode,
  config?: PartialVolouxConfig,
): ReturnType<typeof DomTestController.renderWeb> {
  return DomTestController.renderWeb(
    createElement(VolouxProvider, { config: { preset: "elevated", ...config }, scheme }, children),
  );
}

/** Renders one probe per input and returns the page context plus the context of every input. */
function readContexts(
  scheme: "light" | "dark",
  inputs: readonly SurfaceContentInput[],
  config?: PartialVolouxConfig,
): { readonly page: VolouxContextValue; readonly contents: readonly VolouxContextValue[] } {
  const pages: VolouxContextValue[] = [];
  const contents: VolouxContextValue[] = [];

  function useProbe(props: { readonly input: SurfaceContentInput }): ReactElement {
    pages.push(useVolouxContext());
    contents.push(useSurfaceContent(props.input));
    return createElement("span", null, "probe");
  }

  const tree = renderInProvider(
    scheme,
    inputs.map((input) => createElement(useProbe, { input, key: JSON.stringify(input) })),
    config,
  );
  tree.unmount();
  const [page] = pages;
  assert.ok(page !== undefined && contents.length === inputs.length);
  return { page, contents };
}

function isLighter(color: string, other: string): boolean {
  return ColorSpaceController.parseToOklch(color).l > ColorSpaceController.parseToOklch(other).l;
}

await describe("useSurfaceContent", async () => {
  await it("returns the page context for surfaces that keep the page ink", () => {
    const { page, contents } = readContexts("light", [
      {},
      { tier: "raised", emphasis: "outline", tone: "danger" },
      { tier: "inverted", emphasis: "ghost" },
    ]);
    for (const context of contents) {
      assert.equal(context, page);
    }
  });

  await it("returns readable tokens for solid and inverted surfaces", () => {
    const guard = new ContrastGuardModel("standard");
    const inputs: readonly SurfaceContentInput[] = [
      { emphasis: "solid", tone: "brand" },
      { emphasis: "solid", tone: "warning" },
      { emphasis: "solid", tone: "neutral" },
      { tier: "inverted" },
      { tier: "inverted", emphasis: "outline" },
    ];
    for (const scheme of ["light", "dark"] as const) {
      const { page, contents } = readContexts(scheme, inputs);
      for (const [index, context] of contents.entries()) {
        const label = `${scheme} ${JSON.stringify(inputs[index])}`;
        const { activeTokens } = context;
        assert.notEqual(context, page);
        assert.equal(context.tokens[context.scheme], activeTokens);
        assert.ok(guard.passes(activeTokens.foreground, activeTokens.canvas), label);
        assert.ok(guard.passes(activeTokens.foregroundMuted, activeTokens.canvas), label);
        for (const ramp of Object.values(activeTokens.ramps)) {
          assert.ok(guard.passes(ramp.step11, activeTokens.canvas), label);
          assert.ok(guard.passes(ramp.onSolid, ramp.step9), label);
          assert.ok(
            guard.computeWcagRatio(ramp.step9, activeTokens.canvas) >= 1.5,
            `${label}: a nested solid fill must not blend into the surface`,
          );
        }
      }
    }
  });

  await it("moves only the text colors that a tint makes too faint", () => {
    const guard = new ContrastGuardModel("standard");
    const color = {
      canvas: { dark: "#161B23" },
      surface: { dark: "#2B333E" },
      brand: { dark: "#95B0D9" },
      foregroundMuted: { dark: "#B5ADA2" },
    };
    const inputs: readonly SurfaceContentInput[] = [
      { tier: "overlay", tone: "brand" },
      { tier: "raised", tone: "brand", selected: true, backdrop: "#2B333E" },
    ];
    const { page, contents } = readContexts("dark", inputs, { color });
    for (const [index, context] of contents.entries()) {
      const { canvas, foregroundMuted, foreground, ramps } = page.activeTokens;
      const {
        tier = "base",
        tone = "neutral",
        selected = false,
        backdrop = canvas,
      } = inputs[index] ?? {};
      const { backgroundColor } = SurfaceRecipeController.resolve(page.tokens, {
        tier,
        emphasis: "soft",
        tone,
        state: selected ? "selected" : "rest",
        scheme: "dark",
        backdrop,
      });
      const fill = ColorSpaceController.compositeOver(backgroundColor, backdrop);
      assert.ok(!guard.passes(foregroundMuted, fill), "the color of the page is too faint");
      const { activeTokens } = context;
      assert.ok(guard.passes(activeTokens.foregroundMuted, fill));
      for (const ramp of Object.values(activeTokens.ramps)) {
        assert.ok(guard.passes(ramp.step11, fill) && guard.passes(ramp.step12, fill));
      }
      assert.equal(activeTokens.foreground, foreground);
      assert.equal(activeTokens.canvas, canvas);
      assert.equal(activeTokens.ramps.brand.step9, ramps.brand.step9);
      assert.equal(context.scheme, page.scheme);
    }

    const [plain] = readContexts("dark", [{ tier: "raised" }], { color }).contents;
    assert.equal(plain?.activeTokens.foregroundMuted, page.activeTokens.foregroundMuted);
  });

  await it("keeps all text of a card inside a solid card readable and on the same side of its fill", () => {
    const nested = [
      { tier: "raised", emphasis: "soft", tone: "neutral" },
      { tier: "raised", emphasis: "outline", tone: "neutral" },
      { tier: "base", emphasis: "soft", tone: "danger" },
      { tier: "raised", emphasis: "soft", tone: "brand", selected: true },
    ] as const;
    for (const preset of ["elevated", "liquid-glass", "high-contrast"] as const) {
      for (const scheme of ["light", "dark"] as const) {
        const { page, contents } = readContexts(
          scheme,
          (["neutral", "brand", "success"] as const).map((tone) => ({ emphasis: "solid", tone })),
          { preset },
        );
        const guard = new ContrastGuardModel(page.config.color.contrast);
        for (const solid of contents) {
          const backdrop = solid.activeTokens.canvas;
          for (const input of nested) {
            const { activeTokens } = SurfaceContentController.resolveContext(solid, {
              ...input,
              backdrop,
            });
            const { backgroundColor, foregroundColor } = SurfaceRecipeController.resolve(
              solid.tokens,
              {
                ...input,
                state: "selected" in input ? "selected" : "rest",
                scheme: solid.scheme,
                backdrop,
              },
            );
            const fill = ColorSpaceController.compositeOver(backgroundColor, backdrop);
            const label = `${preset} ${scheme} ${JSON.stringify(input)} on ${backdrop}: ${fill}`;
            const { foreground, foregroundMuted, ramps } = activeTokens;
            for (const ink of [
              foregroundColor,
              foreground,
              foregroundMuted,
              ...Object.values(ramps).flatMap(({ step11, step12 }) => [step11, step12]),
            ]) {
              assert.ok(guard.passes(ink, fill), `${label} with ${ink}`);
              assert.equal(isLighter(ink, fill), isLighter(foreground, fill), `${label}, ${ink}`);
            }
          }
        }
      }
    }
  });

  await it("follows inverted glass, which lets some of the page shine through", () => {
    const inputs = (["soft", "outline", "glass"] as const).map(
      (emphasis) => ({ tier: "inverted", emphasis }) as const,
    );
    const brand = "#2563eb";
    const brandHue = ColorSpaceController.parseToOklch(brand).h;
    for (const preset of ["liquid-glass", "frosted-acrylic"] as const) {
      for (const scheme of ["light", "dark"] as const) {
        const { page, contents } = readContexts(scheme, inputs, { preset, palette: { brand } });
        const guard = new ContrastGuardModel(page.config.color.contrast);
        for (const [index, { activeTokens }] of contents.entries()) {
          const { emphasis = "soft" } = inputs[index] ?? {};
          const { backgroundColor } = SurfaceRecipeController.resolve(page.tokens, {
            tier: "inverted",
            emphasis,
            tone: "neutral",
            state: "rest",
            scheme,
          });
          const label = `${preset} ${scheme} ${emphasis}`;
          const seen = ColorSpaceController.compositeOver(
            backgroundColor,
            page.activeTokens.canvas,
          );
          assert.equal(activeTokens.canvas, seen, label);
          assert.notEqual(seen, page.activeTokens.ramps.neutral.step12, `${label} is translucent`);
          const { foreground, foregroundMuted, ramps } = activeTokens;
          for (const ink of [foreground, foregroundMuted, ramps.brand.step11]) {
            assert.ok(guard.passes(ink, seen), `${label}: ${ink} on ${seen}`);
          }
          const button = ColorSpaceController.parseToOklch(ramps.brand.step9);
          assert.ok(button.c > 0.1 && Math.abs(button.h - brandHue) < 12, `${label}: brand button`);
        }
      }
    }
  });

  await it("keeps the strong borders of prefers-contrast on solid surfaces", () => {
    const { page } = readContexts("light", [{}]);
    const { config, tokens } = ThemeController.resolveTheme(
      JSON.stringify({ preset: "elevated" }),
      null,
      null,
      null,
      true,
    );
    const strong = { ...page, config, tokens, activeTokens: tokens.light };
    for (const input of [{ emphasis: "solid", tone: "brand" }, { tier: "inverted" }] as const) {
      const raised = SurfaceContentController.resolveContext(strong, input).activeTokens;
      assert.equal(raised.borderSubtle, raised.borderStrong);
      const usual = SurfaceContentController.resolveContext(page, input).activeTokens;
      assert.notEqual(usual.borderSubtle, usual.borderStrong);
    }
  });

  await it("forgets the content of a surface that has long changed its color", () => {
    const { page } = readContexts("light", [{}]);
    const context = SurfaceContentController.resolveContext(page, { fill: "#2563eb" });
    assert.equal(SurfaceContentController.resolveContext(page, { fill: "#2563eb" }), context);
    // As with a background that is animated for five seconds.
    for (let frame = 0; frame < 300; frame += 1) {
      const fill = `#${(0x30_40_50 + frame).toString(16)}`;
      SurfaceContentController.resolveContext(page, { fill });
    }
    const later = SurfaceContentController.resolveContext(page, { fill: "#2563eb" });
    assert.notEqual(later, context);
    assert.deepEqual(later.activeTokens, context.activeTokens);
  });

  await it("keeps the placeholder of a recessed field readable while it is hovered", () => {
    const guard = new ContrastGuardModel("standard");
    const color = {
      canvas: { light: "#E2E9F2" },
      surfaceRecessed: { light: "#CCD5DF" },
      foregroundMuted: { light: "#6B6357" },
    };
    const { page, contents } = readContexts("light", [{ tier: "recessed" }], { color });
    const { foregroundMuted } = contents[0]?.activeTokens ?? page.activeTokens;
    for (const state of ["rest", "hover"] as const) {
      const { backgroundColor } = SurfaceRecipeController.resolve(page.tokens, {
        tier: "recessed",
        emphasis: "outline",
        tone: "neutral",
        state,
        scheme: "light",
      });
      const fill = ColorSpaceController.compositeOver(backgroundColor, page.activeTokens.canvas);
      assert.ok(guard.passes(foregroundMuted, fill), `${state}: ${foregroundMuted} on ${fill}`);
    }
  });

  await it("hands derived tokens to SurfaceFrame children but resets them for portals and nested providers", () => {
    const seen: Record<string, VolouxContextValue> = {};

    function useProbe(props: { readonly name: string }): ReactElement {
      seen[props.name] = useVolouxContext();
      return createElement("span", null, props.name);
    }

    const tree = renderInProvider(
      "light",
      createElement(
        "div",
        null,
        createElement(useProbe, { name: "page" }),
        createElement(
          SurfaceFrame,
          { emphasis: "solid", tone: "brand", testID: "solid-frame" },
          createElement(useProbe, { name: "solid" }),
          createElement(PortalPrimitive, null, createElement(useProbe, { name: "portal" })),
          createElement(VolouxProvider, null, createElement(useProbe, { name: "provider" })),
        ),
        createElement(
          SurfaceFrame,
          { emphasis: "solid", tone: "brand", emitContentVars: false, testID: "leaf-frame" },
          createElement(useProbe, { name: "leaf" }),
        ),
      ),
    );

    try {
      const { page, solid, portal, provider, leaf } = seen;
      assert.ok(page && solid && portal && provider && leaf);
      assert.notEqual(solid, page);
      assert.equal(solid, leaf, "the derived context is shared between equal surfaces");
      assert.equal(solid.scheme, "dark", "white ink on the brand fill switches to dark tokens");
      assert.equal(solid.activeTokens.foreground, page.activeTokens.ramps.brand.onSolid);
      assert.equal(portal, page);
      assert.equal(provider.tokens, page.tokens);

      const solidStyle = tree.getByTestId("solid-frame").getAttribute("style") ?? "";
      assert.ok(solidStyle.includes("--vx-fg-muted"));
      const leafStyle = tree.getByTestId("leaf-frame").getAttribute("style") ?? "";
      assert.ok(!leafStyle.includes("--vx-fg-muted"));
    } finally {
      tree.unmount();
    }
  });
});
