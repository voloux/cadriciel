import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController } from "../../../dist/config/index.js";
import {
  MotionCssVarsView,
  OklchColorModel,
  RuntimeCssView,
  TokenCompilerController,
  WebCssView,
} from "../../../dist/tokens/index.js";

import type { PartialVolouxConfig } from "../../../dist/config/index.js";

function renderCss(config: PartialVolouxConfig): string {
  return WebCssView.render(
    TokenCompilerController.compile(ConfigController.resolve({ preset: "elevated", ...config })),
  );
}

/** Returns everything from the first occurrence of `marker` onwards. */
function cssFrom(css: string, marker: string): string {
  assert.ok(css.includes(marker), `expected "${marker}" in the stylesheet`);
  return css.slice(css.indexOf(marker));
}

/** Returns the body of the first rule with exactly this selector inside `css`. */
function ruleBody(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start !== -1, `expected a "${selector}" rule`);
  return css.slice(start, css.indexOf("}", start));
}

/** Returns the steps of a `@keyframes` rule in their order. */
function keyframeSteps(css: string, name: string): readonly string[] {
  const rule = cssFrom(css, `@keyframes ${name} {`);
  return rule.slice(0, rule.indexOf("\n}")).split("\n").slice(1);
}

await describe("WebCssView and RuntimeCssView", async () => {
  await it("follows the operating system only when the scheme is not forced", () => {
    const systemDark = /@media \(prefers-color-scheme: dark\)/u;
    assert.match(renderCss({ color: { scheme: "system" } }), systemDark);
    assert.doesNotMatch(renderCss({ color: { scheme: "light" } }), systemDark);

    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({ preset: "elevated" }),
    );
    const dark = renderCss({ color: { scheme: "dark" } });
    assert.doesNotMatch(dark, systemDark);
    assert.ok(ruleBody(dark, ":root").includes(`--vx-canvas: ${tokens.dark.canvas};`));
  });

  await it("raises focus rings and borders for prefers-contrast without shrinking a wider ring", () => {
    const wide = renderCss({ interaction: { focusRing: { width: 5 } } });
    assert.match(cssFrom(wide, "prefers-contrast: more"), /--vx-focus-ring-width: 5px;/u);

    const thin = cssFrom(
      renderCss({ interaction: { focusRing: { width: 1 } } }),
      "prefers-contrast: more",
    );
    assert.match(thin, /--vx-focus-ring-width: 3px;/u);
    assert.match(thin, /--vx-border-subtle: var\(--vx-border-strong\);/u);

    const optedOut = renderCss({ color: { respectSystemContrast: false } });
    assert.ok(!optedOut.includes("prefers-contrast"));
  });

  await it("strengthens borders for prefers-contrast in the dark scheme of the system, too", () => {
    const css = renderCss({ color: { scheme: "system" } });
    const [, darkSelector] =
      /@media \(prefers-color-scheme: dark\) \{\s*([^{]+?) \{/u.exec(css) ?? [];
    assert.ok(darkSelector !== undefined);
    const [selectors = ""] =
      /[^\n]*(?= \{ --vx-border-subtle)/u.exec(cssFrom(css, "prefers-contrast: more")) ?? [];
    // A weaker selector would lose against the one that sets the dark colors.
    assert.ok(selectors.split(",").some((selector) => selector.trim() === darkSelector));
  });

  await it("gives the radii of components in pixels, whatever unit they are configured in", () => {
    const css = renderCss({
      defaults: { tokens: { buttonRadius: "8", cardRadius: "0.75rem", cardBg: "#fafafa" } },
    });
    assert.ok(css.includes("  --vx-comp-button-radius: 8px;"));
    assert.ok(css.includes("  --vx-comp-card-radius: 12px;"));
    assert.ok(css.includes("  --vx-comp-card-bg: #fafafa;"));
    assert.ok(!css.includes("--vx-comp-input"), "only what is configured");
  });

  await it("only references motion variables that are emitted", () => {
    const emitted = new Set(
      Object.keys(
        MotionCssVarsView.render(
          TokenCompilerController.compile(ConfigController.resolve({ preset: "elevated" })),
        ),
      ),
    );
    const css = `${RuntimeCssView.render()}\n${renderCss({})}`;
    for (const [name] of css.matchAll(/--vx-motion-[\w-]+/gu)) {
      assert.ok(emitted.has(name), `${name} is used in the stylesheet but never emitted`);
    }
  });

  await it("breaks words that are longer than their container", () => {
    assert.match(
      ruleBody(RuntimeCssView.render(), "[data-vx-preset]"),
      /overflow-wrap: break-word;/u,
    );
  });

  await it("keeps Safari on an iPhone from zooming into fields with small text", () => {
    const css = RuntimeCssView.render();
    const ios = cssFrom(css, "@supports (-webkit-touch-callout: none)");
    assert.match(ruleBody(ios, "[data-vx-preset]"), /--vx-field-text-min: 16px;/u);
    assert.equal(css.split("--vx-field-text-min").length, 2, "only there");
  });

  await it("keeps the colors of a field that the browser fills in", () => {
    const rule = ruleBody(
      RuntimeCssView.render(),
      ":where([data-vx-preset] [style*='--vx-field-ink']):autofill",
    );
    assert.match(rule, / {2}background-clip: text;/u);
    assert.match(rule, /-webkit-text-fill-color: var\(--vx-field-ink\);/u);
  });

  await it("does not paint the room beside a scroll bar in forced colors", () => {
    const forced = cssFrom(RuntimeCssView.render(), "@media (forced-colors: active)");
    assert.match(ruleBody(forced, "[data-vx-scroll-inset]"), /border-image: linear-gradient\(/u);
  });

  await it("hides the arrow of the browser on a select that draws its own", () => {
    const css = RuntimeCssView.render();
    assert.match(ruleBody(css, '[data-vx-select-arrow="none"]'), /-webkit-appearance: none;/u);
    const customizable = cssFrom(css, "@supports (appearance: base-select)");
    const icon = '[data-vx-select-arrow="none"]::picker-icon';
    assert.match(ruleBody(customizable, icon), /display: none;/u);
  });

  await it("does not let Safari take the dots of a password from the font of the system", () => {
    const safari = cssFrom(RuntimeCssView.render(), "@supports (font: -apple-system-body)");
    assert.match(
      ruleBody(safari, "[data-vx-preset] input:not(:placeholder-shown)"),
      /--vx-dots-font: sans-serif,;/u,
    );
  });

  await it("makes Safari measure the spaces of a text as it draws them", () => {
    const css = RuntimeCssView.render();
    const safari = cssFrom(css, "@supports (font: -apple-system-body)");
    const spacing =
      /:where\(\[data-vx-preset\], [^{]*button, input[^{]*\{\s*word-spacing: 0\.001em;/u;
    assert.match(safari, spacing);
    assert.equal(css.split("word-spacing").length, 2, "other browsers keep their own spaces");
  });

  await it("restores the full chroma of a wide-gamut brand on P3 screens and keeps sRGB brands exact", () => {
    const vivid = "oklch(0.55 0.3 262)";
    const vividCss = renderCss({ palette: { brand: vivid }, color: { preserveBrandSeed: true } });
    const p3Rule = ruleBody(cssFrom(vividCss, "color-gamut: p3"), ":root");
    const vividP3 = OklchColorModel.oklchToDisplayP3Css(OklchColorModel.parseToOklch(vivid));
    assert.ok(p3Rule.includes(`--vx-brand-9: ${vividP3};`));
    assert.ok(p3Rule.includes(`--vx-brand: ${vividP3};`));

    const srgbCss = renderCss({
      palette: { brand: "#2563EB" },
      color: { preserveBrandSeed: true },
    });
    const srgbP3 = OklchColorModel.oklchToDisplayP3Css(OklchColorModel.parseToOklch("#2563eb"));
    assert.ok(srgbCss.includes(`--vx-brand-9: ${srgbP3};`));

    assert.ok(!renderCss({ color: { wideGamut: false } }).includes("color-gamut"));
  });

  await it("carries the focus ring style into the default pressable outline", () => {
    const solid = renderCss({ interaction: { focusRing: { style: "solid" } } });
    assert.ok(!solid.includes("--vx-focus-ring-line:"));
    const double = renderCss({ interaction: { focusRing: { style: "double", width: 3 } } });
    assert.ok(double.includes("--vx-focus-ring-line: double;"));
    assert.ok(double.includes("--vx-focus-ring-line-width: 8px;"));
    const glow = renderCss({ interaction: { focusRing: { style: "glow", width: 2, offset: 1 } } });
    assert.ok(glow.includes("--vx-focus-ring-glow: 0 0 8px 3px"));
  });

  await it("shows the default focus ring after a click only when visibility is always", () => {
    const keyboardOnly = renderCss({ interaction: { focusRing: { visibility: "keyboard-only" } } });
    assert.ok(!keyboardOnly.includes("--vx-focus-ring-pointer-line:"));
    const always = renderCss({ interaction: { focusRing: { visibility: "always" } } });
    assert.ok(always.includes("--vx-focus-ring-pointer-line: solid;"));
    const alwaysGlow = renderCss({
      interaction: { focusRing: { visibility: "always", style: "glow" } },
    });
    assert.ok(alwaysGlow.includes("--vx-focus-ring-pointer-glow: 0 0"));
  });

  await it("hides the default focus ring when a script moves the focus while the mouse is used", () => {
    const css = renderCss({});
    const guarded = ruleBody(
      css,
      '[data-vx-modality="pointer"] [data-vx-pressable="true"]:focus-visible, [data-vx-modality="pointer"] [data-vx-focus-ring]:focus-visible',
    );
    // The variables have a value with `focusRing.visibility: "always"` only.
    assert.match(guarded, /outline-style: var\(--vx-focus-ring-pointer-line, none\)/u);
    assert.match(guarded, /box-shadow: var\(--vx-focus-ring-pointer-glow, none\)/u);
  });

  await it("extends small press targets to 24px, and to the configured size for touch", () => {
    const css = RuntimeCssView.render();
    const area = "[data-vx-hit-expand]::after";
    assert.ok(ruleBody(css, area).includes("min(24px, var(--vx-touch-target-min, 44px))"));
    const touch = cssFrom(css, "@media (pointer: coarse)");
    assert.ok(ruleBody(touch, area).includes("max(100%, var(--vx-touch-target-min, 44px))"));

    const besideText = ruleBody(css, '[data-vx-hit-expand="end"]::after');
    assert.ok(besideText.includes("inset-inline-start: 0;"), "the text in front stays free");
    assert.ok(css.indexOf('[data-vx-hit-expand="end"]') > css.indexOf(area));
  });

  await it("keeps phones from selecting text where a held finger does something else", () => {
    const held = ':where([data-vx-holds-touch="true"])';
    const touch = cssFrom(RuntimeCssView.render(), `@media (pointer: coarse) {\n  ${held}`);
    assert.match(ruleBody(touch, held), /-webkit-user-select: none;\s+user-select: none;/u);
    // Safari does not let people type where text cannot be selected.
    const fields = ':where([data-vx-holds-touch="true"] :is(input, textarea, [contenteditable]))';
    assert.match(ruleBody(touch, fields), /-webkit-user-select: text;\s+user-select: text;/u);
  });

  await it("keeps the items of a scrolling column at their size unless they say otherwise", () => {
    const css = RuntimeCssView.render();
    const boxless = ':is([style*="display: contents"], [style*="display:contents"])';
    for (const items of ["*", `${boxless} > *`]) {
      const rule = ruleBody(css, `:where([data-vx-scroll-column="true"] > ${items})`);
      assert.ok(rule.includes("flex-shrink: 0;"), items);
    }
  });

  await it("publishes the fills of the page for each scheme", () => {
    const css = renderCss({ preset: "flat" });
    for (const name of ["--vx-fill-subtle", "--vx-fill-strong", "--vx-fill-brand-subtle"]) {
      const values = [...css.matchAll(new RegExp(`${name}: (#[0-9a-f]{6});`, "gu"))].map(
        (match) => match[1],
      );
      assert.ok(new Set(values).size >= 2, `${name}: ${values.join(", ")}`);
    }
  });

  await it("fades the color of a backdrop without making it translucent", () => {
    const css = RuntimeCssView.render();
    assert.deepEqual(keyframeSteps(css, "vx-backdrop-in"), [
      "  from { background-color: transparent; }",
    ]);
    assert.deepEqual(keyframeSteps(css, "vx-backdrop-out"), [
      "  to { background-color: transparent; }",
    ]);
  });

  await it("fades elements in to their own opacity and out from it", () => {
    const css = RuntimeCssView.render();
    for (const name of [
      "vx-draw-x",
      "vx-fade-in",
      "vx-pop",
      "vx-scale-in",
      "vx-slide-down",
      "vx-slide-left",
      "vx-slide-right",
      "vx-slide-up",
    ]) {
      const [first = "", ...others] = keyframeSteps(css, name);
      assert.match(first, /opacity: 0;/u, name);
      assert.doesNotMatch(others.join(""), /opacity/u, name);
    }
    for (const name of [
      "vx-fade-out",
      "vx-scale-out",
      "vx-slide-down-out",
      "vx-slide-left-out",
      "vx-slide-right-out",
      "vx-slide-up-out",
    ]) {
      const steps = keyframeSteps(css, name);
      assert.match(steps.at(-1) ?? "", /opacity: 0;/u, name);
      assert.doesNotMatch(steps.slice(0, -1).join(""), /opacity/u, name);
    }
  });
});
